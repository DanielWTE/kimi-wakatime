// Debug logging to ~/.wakatime/kimi.log, enabled via `debug = true` in ~/.wakatime.cfg
import { appendFileSync, readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const WAKATIME_DIR = join(homedir(), '.wakatime');
const LOG_FILE = join(WAKATIME_DIR, 'kimi.log');
const CONFIG_FILE = join(homedir(), '.wakatime.cfg');

let debugEnabled = null;

function isDebug() {
  if (debugEnabled === null) {
    try {
      const cfg = readFileSync(CONFIG_FILE, 'utf8');
      debugEnabled = /^\s*debug\s*=\s*true\s*$/im.test(cfg);
    } catch {
      debugEnabled = false;
    }
  }
  return debugEnabled;
}

export function log(...args) {
  if (!isDebug()) return;
  try {
    mkdirSync(WAKATIME_DIR, { recursive: true });
    const line = `${new Date().toISOString()} ${args.map(String).join(' ')}\n`;
    appendFileSync(LOG_FILE, line);
  } catch {
    // never break the hook because of logging
  }
}
