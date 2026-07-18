// Install/uninstall hooks in ~/.kimi-code/config.toml
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';

const CONFIG_FILE = join(homedir(), '.kimi-code', 'config.toml');
const START_MARK = '# >>> kimi-wakatime >>>';
const END_MARK = '# <<< kimi-wakatime <<<';

const HOOKS_BLOCK = `
${START_MARK}
[[hooks]]
event = "PostToolUse"
matcher = "^(Edit|Write)$"
command = "kimi-wakatime --hook"
timeout = 15

[[hooks]]
event = "Stop"
command = "kimi-wakatime --hook"
timeout = 15

[[hooks]]
event = "UserPromptSubmit"
command = "kimi-wakatime --hook"
timeout = 15
${END_MARK}
`;

function readConfig() {
  return existsSync(CONFIG_FILE) ? readFileSync(CONFIG_FILE, 'utf8') : '';
}

export function install() {
  let config = readConfig();
  if (config.includes(START_MARK)) {
    // already installed: replace old block with current version
    config = removeBlock(config);
  }
  mkdirSync(dirname(CONFIG_FILE), { recursive: true });
  const separator = config.length > 0 && !config.endsWith('\n') ? '\n' : '';
  writeFileSync(CONFIG_FILE, config + separator + HOOKS_BLOCK);
  return CONFIG_FILE;
}

function removeBlock(config) {
  const start = config.indexOf(START_MARK);
  const end = config.indexOf(END_MARK);
  if (start === -1 || end === -1 || end < start) return config;
  return (config.slice(0, start) + config.slice(end + END_MARK.length)).replace(/\n{3,}/g, '\n\n');
}

export function uninstall() {
  const config = readConfig();
  const cleaned = removeBlock(config);
  if (cleaned === config) return false;
  writeFileSync(CONFIG_FILE, cleaned);
  return true;
}
