# How GhostDisk was built with Kiro

GhostDisk has a hard correctness contract: paper data must decode exactly, in any order, survive a stated amount of
damage and never be silently wrong. We used Kiro to turn that contract into specs, rules, automation and tests,
rather than vibe-coding a QR demo.

## 1. Spec-driven development: `.kiro/specs/ghostdisk-codec/`
- **requirements.md** has five EARS requirement groups: encode, scan in any order, resurrection, integrity, offline runtime.
- **design.md** records the decisions and the alternatives we rejected: Cauchy RS versus fountain codes or QR ECC alone,
  Base45 versus Base64, CRC versus SHA-256. It documents the sector byte layout and defines correctness properties **P1-P8**,
  each traced to requirement ids.
- **tasks.md** is the implementation plan. Each task links back to requirements, and stretch tasks are marked optional.

The spec came first. Each core task was done by writing the property, watching it fail, then implementing.

## 2. Property-based testing (fast-check)
`src/core/__tests__/` turns every design property into a test over random packs (all block types, unicode text),
random redundancy and random shard sizes:
- **P1-P8** in `codec.test.ts`, including forgery resistance: a shard is altered *and* re-checksummed, and the
  decoder must either return the true pack or throw.
- GF(256) field laws and matrix inversion, the MDS property of the erasure code (any k of k+m, k ≤ 24, m ≤ 16),
  RFC 9285 vectors and bit-flip detection.
- Validator idempotence and JSON round trip, plus Studio line-format round trips.

Property testing found real bugs during development. One example: fast-check treated expression-bodied callbacks
returning `expect(...)` as false predicates. We fixed the tests and wrote the convention into the `testing` steering file.

## 3. Steering: `.kiro/steering/`
| File | Inclusion | Purpose |
|---|---|---|
| product.md | always | Product rules and vocabulary (disk, sector, resurrect, burn). Every spooky effect must represent a data state. |
| tech.md | always | Stack, commands, "no runtime network" rule |
| structure.md | always | Layering `views → components → lib → core`; `core` is pure and tested |
| offline-first.md | fileMatch `src/**` | Bans fetch, CDN assets and anything the service worker would not precache |
| data-integrity.md | fileMatch `src/core/**` | Non-negotiables P1-P8, trust boundaries; links the design doc with `#[[file:]]` |
| ui-accessibility.md | fileMatch views/components | Colour semantics, pixel font usage, WCAG 2.2 AA, print rules |
| testing.md | auto | Test map and conventions, loaded when the task is about testing |

## 4. Agent hooks: `.kiro/hooks/`
| Hook | Trigger | Action |
|---|---|---|
| core-roundtrip.json: Codec round-trip guard | PostFileSave `src/core/*.ts` | Runs the property suite (P1-P8) on every save |
| core-roundtrip.json: Sector format change review | PostFileSave `frame.ts` | Agent checks that the layout comment, FRAME_VERSION, design table and tests agree |
| offline-guard.json | PostFileSave `src/**`, `index.html` | `scripts/offline-guard.mjs` exits 2 if code adds fetch, WebSocket or remote assets |
| ui-check.json | PostFileSave views/components | Agent reviews the file against the accessibility and theme steering |
| task-verify.json | PostTaskExec | Typecheck and full unit suite after every spec task |

## 5. Custom agents: `.kiro/agents/`
- **integrity-warden** owns `src/core`. Its write and shell permissions are scoped, and it loads the data-integrity
  steering and spec as resources. It writes the property before the code.
- **crypt-designer** is the UI specialist. It can write only views, components and CSS, and uses the Playwright MCP
  for viewport checks.
- **poltergeist-tester** is an adversarial tester. It may only write tests, never production code, and hands fixes
  to the other two agents.

## 6. MCP
The Playwright MCP server, configured in [`.kiro/settings/mcp.json`](../.kiro/settings/mcp.json), lets agents open the
app, resize to phone and desktop viewports, take snapshots and read console errors. The same checks run in CI-style
form in `e2e/offline.spec.ts`, which asserts no horizontal overflow on Desktop Chrome and Pixel 7.

## 7. Kiro CLI
`scripts/kiro-haunt.sh` / `.cmd` runs a headless loop:
```bash
kiro-cli chat --v3 --no-interactive --agent poltergeist-tester --trust-all-tools "Find one new way to make the codec accept bad data..."
kiro-cli chat --v3 --no-interactive --agent integrity-warden  --trust-all-tools "Run npm run test:core. If any test fails, fix src/core..."
npm run verify
```
The poltergeist attacks, the warden repairs, and the full suite gates the result.

## 8. The spec stays the record after launch
Work found after the first release goes back into the spec instead of living only in commits. Recording the demo
video exposed two camera problems: a race that could leave the viewfinder black when the camera effect re-ran, and a
ZXing crop that let neighbouring codes' finder patterns confuse the decoder on a dense sheet. They are logged as
task 11 in `tasks.md`, next to the features added at the same time (an emergency go-sheet template and Read aloud),
each traced to requirement ids. Read aloud added requirement 5.6. The steering shaped it before any code was written:
`offline-first.md` bans anything that needs the network, so the voice picker accepts only `localService` voices, and
`speech.test.ts` checks that it never returns a cloud voice. The same gate as every other task closed it: offline
guard, typecheck, unit tests, then all 20 Playwright tests.

## Results
- 61 unit and property tests (thousands of generated cases per run) and 20 Playwright tests on two device profiles.
- E2E covers tearing, going offline, resurrecting, opening the app, keeping checklist ticks across a reload, search,
  real QR PNGs decoded by ZXing with a third of the sectors missing, beaming a disk between two browser contexts,
  multi-sheet disks that survive losing a whole page, and a full offline reload served by the service worker.
