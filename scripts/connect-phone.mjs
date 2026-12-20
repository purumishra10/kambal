import { spawnSync } from 'node:child_process';
import console from 'node:console';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export function parsePhoneArgs(argv) {
  const opts = {
    mode: 'connect',
    webPort: 5173,
    apiPort: 3001,
    openBrowser: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--status') {
      opts.mode = 'status';
    } else if (arg === '--disconnect' || arg === '--remove') {
      opts.mode = 'disconnect';
    } else if (arg === '--open') {
      opts.openBrowser = true;
    } else if (arg === '--serial' || arg === '-s') {
      opts.serial = argv[++i];
    } else if (arg === '--web-port') {
      opts.webPort = Number(argv[++i] || '5173');
    } else if (arg === '--api-port') {
      opts.apiPort = Number(argv[++i] || '3001');
    } else if (arg === '--connect') {
      opts.connectAddr = argv[++i];
    } else if (arg === '--pair') {
      opts.pairAddr = argv[++i];
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        opts.pairCode = argv[++i];
      }
    }
  }

  if (!Number.isInteger(opts.webPort) || opts.webPort < 1 || opts.webPort > 65535) {
    throw new Error(`Invalid --web-port: ${opts.webPort}`);
  }
  if (!Number.isInteger(opts.apiPort) || opts.apiPort < 1 || opts.apiPort > 65535) {
    throw new Error(`Invalid --api-port: ${opts.apiPort}`);
  }
  return opts;
}

export function parseAdbDevices(stdout) {
  const entries = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('List of devices attached') || line.startsWith('*')) {
      continue;
    }
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const [serial, state, ...rest] = parts;
    const modelPart = rest.find((p) => p.startsWith('model:'));
    entries.push({
      serial,
      state,
      ...(modelPart ? { model: modelPart.slice('model:'.length) } : {}),
    });
  }
  return entries;
}

export function buildReverseCommands(opts, serial) {
  const prefix = serial ? ['-s', serial] : [];
  if (opts.mode === 'status') {
    return [[...prefix, 'reverse', '--list']];
  }
  if (opts.mode === 'disconnect') {
    return [
      [...prefix, 'reverse', '--remove', `tcp:${opts.webPort}`],
      [...prefix, 'reverse', '--remove', `tcp:${opts.apiPort}`],
    ];
  }
  const cmds = [
    [...prefix, 'reverse', `tcp:${opts.webPort}`, `tcp:${opts.webPort}`],
    [...prefix, 'reverse', `tcp:${opts.apiPort}`, `tcp:${opts.apiPort}`],
    [...prefix, 'reverse', '--list'],
  ];
  if (opts.openBrowser) {
    cmds.push([
      ...prefix,
      'shell',
      'am',
      'start',
      '-a',
      'android.intent.action.VIEW',
      '-d',
      `http://localhost:${opts.webPort}`,
    ]);
  }
  return cmds;
}

export function resolveAdbBinary() {
  if (process.env.ADB_PATH && existsSync(process.env.ADB_PATH)) {
    return process.env.ADB_PATH;
  }

  const probe = spawnSync('adb', ['version'], { encoding: 'utf8' });
  if (!probe.error && probe.status === 0) {
    return 'adb';
  }

  const home = homedir();
  const localAppData = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local');
  const candidates = [
    join(localAppData, 'Android', 'Sdk', 'platform-tools', 'adb.exe'),
    join(home, 'Library', 'Android', 'sdk', 'platform-tools', 'adb'),
    join(home, 'Android', 'Sdk', 'platform-tools', 'adb'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function runAdb(adbBin, args) {
  const res = spawnSync(adbBin, args, { encoding: 'utf8' });
  return {
    status: res.status ?? 1,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

export function runPhoneTunnelCli(argv = process.argv.slice(2)) {
  const opts = parsePhoneArgs(argv);
  const adbBin = resolveAdbBinary();

  if (!adbBin) {
    console.error(
      'ADB not found. Install Android Platform Tools or set ADB_PATH to your adb executable.',
    );
    console.error('Expected Windows SDK path: %LOCALAPPDATA%\\Android\\Sdk\\platform-tools\\adb.exe');
    return 1;
  }

  if (opts.pairAddr) {
    const pairArgs = opts.pairCode ? ['pair', opts.pairAddr, opts.pairCode] : ['pair', opts.pairAddr];
    const pairRes = runAdb(adbBin, pairArgs);
    console.log(pairRes.stdout || pairRes.stderr);
    if (pairRes.status !== 0) return pairRes.status;
  }

  if (opts.connectAddr) {
    const connRes = runAdb(adbBin, ['connect', opts.connectAddr]);
    console.log(connRes.stdout || connRes.stderr);
    if (connRes.status !== 0) return connRes.status;
  }

  const devRes = runAdb(adbBin, ['devices', '-l']);
  if (devRes.status !== 0) {
    console.error('Failed to query adb devices:', devRes.stderr || devRes.stdout);
    return devRes.status;
  }

  const devices = parseAdbDevices(devRes.stdout);
  if (devices.length === 0) {
    console.error('No Android devices detected over USB or Wireless Debugging.');
    console.error(
      'Tip: Plug in over USB with USB Debugging enabled, or use: npm run phone:connect -- --connect <phone-ip:port>',
    );
    return 1;
  }

  const ready = devices.filter((d) => d.state === 'device');
  if (ready.length === 0) {
    console.error(
      'Detected Android device(s), but none are authorized yet:',
      devices.map((d) => `${d.serial} (${d.state})`).join(', '),
    );
    console.error('Unlock the phone screen and tap "Allow USB debugging".');
    return 1;
  }

  const target = opts.serial
    ? ready.find((d) => d.serial === opts.serial)
    : ready[0];

  if (!target) {
    console.error(
      `Requested serial "${opts.serial}" not found among ready devices: ${ready
        .map((d) => d.serial)
        .join(', ')}`,
    );
    return 1;
  }

  console.log(
    `Using Android device: ${target.serial}${target.model ? ` (${target.model})` : ''}`,
  );

  const commands = buildReverseCommands(opts, target.serial);
  for (const cmd of commands) {
    const res = runAdb(adbBin, cmd);
    if (res.status !== 0 && opts.mode !== 'disconnect') {
      console.error(`adb ${cmd.join(' ')} failed:`, res.stderr || res.stdout);
      return res.status;
    }
    if (res.stdout) {
      console.log(res.stdout);
    }
  }

  if (opts.mode === 'connect') {
    console.log('');
    console.log('Kambal adb reverse tunnel active:');
    console.log(`  Frontend (secure localhost origin): http://localhost:${opts.webPort}`);
    console.log(`  API server tunnel:                  http://localhost:${opts.apiPort}`);
    console.log(
      '  Unlocks Android Chrome rear camera (Snap & Sort), Web Speech mic (Voice Copilot), and GPS with zero HTTPS/LAN firewall setup.',
    );
  } else if (opts.mode === 'disconnect') {
    console.log(`Removed adb reverse tunnels for tcp:${opts.webPort} and tcp:${opts.apiPort}.`);
  }

  return 0;
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  resolve(fileURLToPath(import.meta.url)).toLowerCase() === resolve(process.argv[1]).toLowerCase();

if (isEntrypoint) {
  process.exitCode = runPhoneTunnelCli();
}
