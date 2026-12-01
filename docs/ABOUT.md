## Inspiration

Most QR codes are links, and a link only works while the network behind it does. At a school camp, in an underground museum, or during orientation week with a thousand people on one cell tower, the poster with the QR code is just decoration. And if the website expires, the code is dead for good.

The worst case is an emergency. In floods, storms and earthquakes, cell towers and power are among the first things to fail, at the exact moment people need shelter locations, a go-bag checklist and first-aid steps. A flood poster with a QR code on it becomes a dead link when it matters most.

We kept thinking about floppy disks. A floppy didn't point to the software. It *was* the software. Kiroween's Resurrection category gave us the excuse to bring it back, this time as paper.

## What it does

A **GhostDisk** is an A4 sheet of QR "sectors" that holds an entire interactive app: schedules, checklists, FAQs, contacts, in several languages. Scan the sheet with the GhostDisk reader, a PWA that works in airplane mode after the first visit, and the app is rebuilt on your phone. There's no link and no server.

**Resurrection Mode:** every disk carries Reed-Solomon parity sectors. A disk with \\( k \\) data sectors and \\( m \\) parity sectors can be rebuilt from *any* \\( k \\) of its \\( k+m \\) sectors, scanned in any order. Tear a strip off the sheet, scan what's left, and the missing sectors turn purple as they're rebuilt. Tear off one more than the label allows and the reader refuses. It never guesses.

- **Studio:** build a disk with a form or JSON editor, start from a template (emergency go-sheet, orientation week, museum tour, school camp), pick languages, label colour and redundancy level.
- **Disk Generator:** print the sheet or export it as a PNG. Bigger apps span several A4 sheets.
- **Ghost Scanner:** scan with the camera or from photos.
- **Offline Runtime:** pages, schedules, FAQ, contacts, checklists that stay ticked after a reload, full-text search and a language switch.
- **Read aloud:** any page can be read out with a voice installed on the phone, for people who can't read the screen. It only uses on-device voices, so it works in airplane mode too.
- **Beam:** no printer? One phone shows the disk's sectors on screen one at a time and another phone scans them. Nothing leaves the device but light.
- **Library:** recovered disks are stored on the device, and a torn disk can be reprinted as a perfect copy.

## How we built it

The whole codec is a pure, tested TypeScript core:

```
pack JSON → validate → deflate → k data shards → + m Reed-Solomon parity shards
          → 18-byte header + CRC-32 → Base45 → QR alphanumeric mode → printed sheet
```

### A from-scratch erasure code

QR codes already have error correction, but it only repairs smudges *inside* one code. It can't bring back a code that has been torn off. For that we needed an erasure code *across* codes, so we wrote a systematic Cauchy Reed-Solomon code over \\( \mathrm{GF}(2^8) \\), in about 190 lines of field arithmetic and encoding with no dependencies.

The encoding matrix is the identity stacked on a Cauchy matrix:

$$
G = \begin{bmatrix} I_k \\ C \end{bmatrix}, \qquad C_{rj} = \frac{1}{r \oplus j}, \qquad k \le r < k+m,\; 0 \le j < k
$$

Because \\( r \ge k > j \\), \\( r \oplus j \ne 0 \\). All the row and column labels are distinct field elements, so every square submatrix of \\( C \\) is itself a Cauchy matrix and is invertible. That makes any \\( k \\) rows of \\( G \\) invertible too. If \\( S \\) is the set of sectors that survived, the data comes back with one Gauss-Jordan inversion:

$$
\mathbf{d} = G_S^{-1}\,\mathbf{s}_S
$$

This MDS property is why the "Lose up to N" number printed on the label is a guarantee and not an estimate.

### Fitting bytes into QR codes

QR byte mode behaves inconsistently across readers, so we use **alphanumeric mode**, which stores two characters in 11 bits (5.5 bits per character). **Base45** (RFC 9285) maps 2 bytes onto 3 characters, so the overhead against raw bytes is only

$$
\frac{3 \times 5.5}{16} = \frac{16.5}{16} \approx 1.03,
$$

compared with \\( \tfrac{8}{6} \approx 1.33 \\) for Base64 in byte mode. Shards are about 150 bytes, which keeps each code around QR version 10–12 at ECC level M. That's readable from 15 cm with five codes per row on A4.

Every sector repeats the full header (disk ID, index, \\( k \\), \\( m \\), shard size, payload length and payload CRC) and ends with its own CRC-32. The first code you scan tells the reader the shape of the whole disk, and stray codes from a different disk are kept out.

### The app

React 19, TypeScript, Tailwind CSS 4, Vite and Motion, with a pixel-font "haunted terminal" theme in which every spooky effect stands for a real data state. vite-plugin-pwa precaches everything, and IndexedDB holds the disk library. The scanner uses the native `BarcodeDetector`, which reads many codes per frame on Android Chrome, and falls back to ZXing swept across overlapping crops at several zoom levels.

### Built with Kiro

Paper data has to decode exactly, in any order, survive a stated amount of damage and never be silently wrong. We used Kiro to turn that contract into specs, rules and tests instead of vibe-coding a QR demo:

- **Spec first:** EARS requirements, a design doc that records the alternatives we rejected (fountain codes, Base64, SHA-256), and eight correctness properties, **P1–P8**, each traced to requirement IDs.
- **Property-based tests (fast-check):** each property runs over random packs with unicode text, random redundancy and random shard sizes. Round trip, any scan order, any \\( m \\) missing sectors recovered, \\( m+1 \\) refused, forgeries never produce a different pack, re-scans are idempotent, foreign sectors are isolated, and resurrected disks reprint identically.
- **Steering:** an offline-first rule bans `fetch`, CDNs and anything the service worker wouldn't precache. A data-integrity rule loads the P1–P8 contract whenever the core is touched.
- **Hooks:** the property suite runs on every save in `src/core`, and an offline guard script blocks any network code.
- **Custom agents:** *integrity-warden* owns the codec, *crypt-designer* can only touch the UI and checks layouts through the Playwright MCP, and *poltergeist-tester* may only write tests, never production code.
- **Kiro CLI loop:** the poltergeist tries to make the codec accept bad data, the warden repairs it, and `npm run verify` decides whether the fix stands.

The result: 61 unit and property tests (thousands of generated cases per run) and 20 Playwright tests on Desktop Chrome and a Pixel 7 profile. They cover decoding real QR images with a third of the sectors missing and a full offline reload served by the service worker.

## Challenges we ran into

- **Deciding what "never guess" means.** Integrity became layers: a CRC per sector, a CRC of the payload, a zero-padding check, strict inflate, UTF-8 validation and schema validation. The forgery property, where a shard is altered *and* re-checksummed, forced the decoder to return either the true pack or an error, and nothing else.
- **Reading a whole sheet of codes.** Most decoders read one QR code at a time. Sweeping ZXing across overlapping crops made photos and non-Android cameras usable.
- **Phone cameras need HTTPS.** Browsers only allow the camera on a secure origin, so we added an opt-in self-signed HTTPS mode for testing phones on the local Wi-Fi.
- **Density versus readability.** Bigger shards mean fewer codes, but denser ones that cheap phone cameras struggle with. We settled on about 150 bytes per shard, with at least four data sectors per disk.
- **A black viewfinder.** When the camera effect re-ran, a cancelled camera request could finish after the live one, take over the video element and then switch it off. The camera now takes an abort signal and never touches the video once it has been cancelled.
- **Neighbouring codes confuse ZXing.** On a dense sheet, a wide crop catches the finder patterns of the codes on either side. A square centre crop, tried on every other frame, matches where people actually aim. It took a hand-held sweep of a torn sheet from stalling at 5–8 sectors to reading all 9 survivors in about 7 seconds.
- **Tests that lied.** Property testing caught bugs in our own tests as well as in the code. The fix became a convention in Kiro's testing steering file so it wouldn't happen again.

## Accomplishments that we're proud of

- An MDS erasure code written from first principles, with the "any \\( k \\) of \\( k+m \\)" claim checked by property tests for every \\( k \le 24,\ m \le 16 \\).
- The demo works on a real, torn sheet of paper, on a phone in airplane mode.
- The damage budget printed on every label is a promise the code keeps.

## What we learned

- Finite field arithmetic is far more approachable than it sounds: addition is XOR, and multiplication is two table lookups.
- Writing the property before the code changes the design. The disk ID is derived from the payload instead of being random because P8 says a reprint must match the original exactly.
- Narrow agents are better agents. A tester that *can't* patch production code has to report the bug properly instead of hiding it.
- Offline-first only holds up when tooling enforces it, so it's a hook and a script, not a guideline.

## What's next for GhostDisk

- Optional signatures, so organisers can prove a disk is genuine. CRC protects against damage, not against forgers. For emergency sheets this matters most.
- Working with local emergency planners and neighbourhood groups on go-sheet templates for their own area and languages.
- More on-device voices and right-to-left languages in the runtime.
