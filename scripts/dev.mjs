import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nodeBin = process.execPath;

const procs = [
  spawn(nodeBin, [resolve(root, 'node_modules/tsx/dist/cli.mjs'), 'watch', 'src/dev-server.ts'], {
    cwd: resolve(root, 'backend'),
    stdio: 'inherit',
  }),
  spawn(nodeBin, [resolve(root, 'node_modules/vite/bin/vite.js')], {
    cwd: resolve(root, 'frontend'),
    stdio: 'inherit',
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
