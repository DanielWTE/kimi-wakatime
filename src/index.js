#!/usr/bin/env node
// kimi-wakatime: WakaTime integration for Kimi Code CLI
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { install, uninstall } from './install.js';
import { extractFilePath } from './extractor.js';
import { shouldSend, markSent } from './state.js';
import { ensureCli, sendHeartbeat } from './wakatime.js';
import { log } from './logger.js';

const pkg = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8'),
);
const PLUGIN_ID = `kimi-wakatime/${pkg.version}`;

const HELP = `kimi-wakatime v${pkg.version} - WakaTime integration for Kimi Code CLI

Usage:
  kimi-wakatime --install     Add WakaTime hooks to ~/.kimi-code/config.toml
  kimi-wakatime --uninstall   Remove the hooks from ~/.kimi-code/config.toml
  kimi-wakatime --hook        Process a Kimi Code hook payload from stdin
  kimi-wakatime --version     Print version
  kimi-wakatime --help        Show this help

Prerequisites: a WakaTime API key in ~/.wakatime.cfg
  [settings]
  api_key = your-api-key-here
`;

function readStdin() {
  return new Promise((resolveP) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => resolveP(data));
    // no stdin (e.g. run manually without a pipe): bail out quickly
    if (process.stdin.isTTY) resolveP('');
  });
}

async function handleHook() {
  const raw = await readStdin();
  let payload = {};
  try {
    payload = JSON.parse(raw);
  } catch {
    log('hook invoked with unparseable payload, ignoring');
    return;
  }

  const event = payload.hook_event_name ?? '';
  const cwd = payload.cwd || process.cwd();
  log('hook event:', event, 'cwd:', cwd);

  let entity;
  let isWrite = false;

  if (event === 'PostToolUse') {
    // Edit/Write tools: file-level write heartbeat
    const file = extractFilePath(payload.tool_input, cwd);
    if (!file) {
      log('no file path in tool_input, skipping');
      return;
    }
    entity = file;
    isWrite = true;
  } else {
    // Stop / UserPromptSubmit / anything else: project-level heartbeat
    entity = cwd;
  }

  if (!shouldSend(entity, { isWrite })) {
    log('rate limited, skipping:', entity);
    return;
  }
  markSent(entity);

  const cli = await ensureCli();
  sendHeartbeat({ cli, entity, cwd, isWrite, plugin: PLUGIN_ID });
}

async function main() {
  const arg = process.argv[2];
  try {
    switch (arg) {
      case '--install': {
        const file = install();
        console.log(`WakaTime hooks installed into ${file}`);
        console.log('Start a new Kimi Code session to activate them.');
        break;
      }
      case '--uninstall': {
        const removed = uninstall();
        console.log(removed ? 'WakaTime hooks removed from ~/.kimi-code/config.toml' : 'No kimi-wakatime hooks found.');
        break;
      }
      case '--hook':
        await handleHook();
        break;
      case '--version':
        console.log(pkg.version);
        break;
      case '--help':
      case undefined:
        console.log(HELP);
        break;
      default:
        console.error(`Unknown argument: ${arg}\n`);
        console.log(HELP);
        process.exitCode = 1;
    }
  } catch (err) {
    // Hooks must fail open: never break a Kimi Code session.
    log('error:', err?.stack ?? err);
    if (arg !== '--hook') {
      console.error(`Error: ${err?.message ?? err}`);
      process.exitCode = 1;
    }
  }
}

main();
