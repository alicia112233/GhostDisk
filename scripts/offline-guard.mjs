// Fails (exit 2) if app source contains runtime network calls or remote assets.
// Used by the .kiro/hooks/offline-guard.json hook and by `npm run lint:offline`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RULES = [
  [/\bfetch\s*\(/, 'fetch() call'],
  [/\bnew\s+XMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bnew\s+WebSocket\b/, 'WebSocket'],
  [/\bnavigator\.sendBeacon\b/, 'sendBeacon'],
  [/(src|href)\s*=\s*["']https?:\/\//, 'remote src/href'],
  [/@import\s+(url\()?["']?https?:\/\//, 'remote CSS import'],
  [/url\(\s*["']?https?:\/\//, 'remote CSS url()'],
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== '__tests__') walk(p, out);
    } else if (/\.(ts|tsx|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const problems = [];
for (const file of [...walk('src'), 'index.html']) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const [re, what] of RULES) if (re.test(line)) problems.push(`${file}:${i + 1}  ${what}: ${line.trim()}`);
    });
}

if (problems.length) {
  console.error('Offline guard: GhostDisk must not touch the network at runtime.\n' + problems.join('\n'));
  process.exit(2);
}
console.log('Offline guard: OK, no network calls or remote assets in src/.');
