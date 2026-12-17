import { spawn } from 'node:child_process';
import process from 'node:process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  spawn(npmCmd, ['--workspace', '@blanket-run/api', 'run', 'dev'], {
    stdio: 'inherit',
    shell: isWin,
  }),
  spawn(npmCmd, ['--workspace', '@blanket-run/web', 'run', 'dev'], {
    stdio: 'inherit',
    shell: isWin,
  }),
];

const shutdown = () => {
  for (const proc of procs) {
    if (!proc.killed) {
      proc.kill();
    }
  }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
