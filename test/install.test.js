import { test } from 'node:test';
import assert from 'node:assert/strict';
import { install, uninstall } from '../src/install.js';
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

// Redirect the config file location by monkey-patching is not trivial in ESM,
// so test the block logic through the real functions against a temp HOME copy
// is also invasive. Instead, test idempotency invariants on a scratch string
// via the exported install/uninstall against a temporary .kimi-code dir.

const CONFIG_DIR = join(homedir(), '.kimi-code');
const CONFIG_FILE = join(CONFIG_DIR, 'config.toml');

function backup() {
  return existsSync(CONFIG_FILE) ? readFileSync(CONFIG_FILE, 'utf8') : null;
}

function restore(content) {
  if (content === null) {
    rmSync(CONFIG_FILE, { force: true });
  } else {
    mkdirSync(CONFIG_DIR, { recursive: true });
    writeFileSync(CONFIG_FILE, content);
  }
}

test('install then uninstall restores the original config', () => {
  const original = backup();
  try {
    install();
    const withHooks = readFileSync(CONFIG_FILE, 'utf8');
    assert.match(withHooks, /kimi-wakatime --hook/);
    assert.match(withHooks, /event = "PostToolUse"/);
    assert.match(withHooks, /event = "Stop"/);
    assert.match(withHooks, /event = "UserPromptSubmit"/);

    assert.equal(uninstall(), true);
    const after = readFileSync(CONFIG_FILE, 'utf8');
    assert.equal(after.trimEnd(), (original ?? '').trimEnd());
    assert.equal(uninstall(), false); // nothing left to remove
  } finally {
    restore(original);
  }
});

test('install is idempotent (replaces its own block)', () => {
  const original = backup();
  try {
    install();
    install();
    const content = readFileSync(CONFIG_FILE, 'utf8');
    const matches = content.match(/kimi-wakatime --hook/g) ?? [];
    assert.equal(matches.length, 3); // exactly one block with three hooks
  } finally {
    restore(original);
  }
});
