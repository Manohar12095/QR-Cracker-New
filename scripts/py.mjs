// Cross-platform Python launcher for the browser test suites.
// Windows usually has `python` or the `py` launcher; Linux and macOS usually have `python3`.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];

for (const cmd of candidates) {
  const probe = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
  if (probe.status === 0) {
    const run = spawnSync(cmd, args, { stdio: 'inherit' });
    process.exit(run.status ?? 1);
  }
}

console.error('Python 3 was not found. Install it from https://www.python.org/downloads/ and try again.');
process.exit(1);
