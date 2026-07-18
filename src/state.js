// Rate limiting state: at most one heartbeat per entity per 60 seconds.
// State lives in ~/.wakatime/kimi.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const STATE_FILE = join(homedir(), '.wakatime', 'kimi.json');
export const RATE_LIMIT_SECONDS = 60;

function loadState() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveState(state) {
  try {
    mkdirSync(join(homedir(), '.wakatime'), { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch {
    // ignore: rate limiting is best-effort
  }
}

/**
 * Decide whether a heartbeat for `entity` should be sent now.
 * Write events always pass. Otherwise skip if the same entity was
 * sent less than RATE_LIMIT_SECONDS ago.
 */
export function shouldSend(entity, { isWrite = false, now = Date.now() } = {}) {
  if (isWrite) return true;
  const state = loadState();
  const last = state[entity];
  return !last || now - last >= RATE_LIMIT_SECONDS * 1000;
}

export function markSent(entity, now = Date.now()) {
  const state = loadState();
  state[entity] = now;
  // keep the file small
  const keys = Object.keys(state);
  if (keys.length > 500) {
    for (const k of keys.sort((a, b) => state[a] - state[b]).slice(0, keys.length - 500)) {
      delete state[k];
    }
  }
  saveState(state);
}
