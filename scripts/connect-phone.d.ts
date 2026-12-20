export interface PhoneTunnelOptions {
  mode: 'connect' | 'status' | 'disconnect';
  webPort: number;
  apiPort: number;
  serial?: string;
  connectAddr?: string;
  pairAddr?: string;
  pairCode?: string;
  openBrowser: boolean;
}

export interface AdbDeviceEntry {
  serial: string;
  state: string;
  model?: string;
}

export function parsePhoneArgs(argv: string[]): PhoneTunnelOptions;
export function parseAdbDevices(stdout: string): AdbDeviceEntry[];
export function buildReverseCommands(opts: PhoneTunnelOptions, serial?: string): string[][];
export function resolveAdbBinary(): string | null;
export function runPhoneTunnelCli(argv?: string[]): number;
