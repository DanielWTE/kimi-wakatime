// wakatime-cli discovery, installation and invocation.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, chmodSync, createWriteStream, unlinkSync } from 'node:fs';
import { homedir, platform, arch } from 'node:os';
import { join } from 'node:path';
import { log } from './logger.js';

const WAKATIME_DIR = join(homedir(), '.wakatime');
const RELEASE_API = 'https://api.github.com/repos/wakatime/wakatime-cli/releases/latest';

function isWindows() {
  return platform() === 'win32';
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'ignore', timeout: 10_000 });
  return r.status === 0;
}

/** Locate a usable wakatime-cli binary, or null. */
export function findCli() {
  // 1. PATH
  if (run('wakatime-cli', ['--version'])) return 'wakatime-cli';

  // 2. ~/.wakatime/wakatime-cli* (layout used by all official plugins)
  try {
    const entries = readdirSync(WAKATIME_DIR);
    const candidate = entries.find((e) => {
      if (!e.startsWith('wakatime-cli')) return false;
      if (isWindows()) return e.endsWith('.exe');
      return !e.includes('.') || e.startsWith(`wakatime-cli-${platform()}`);
    });
    if (candidate) {
      const full = join(WAKATIME_DIR, candidate);
      if (run(full, ['--version'])) return full;
    }
  } catch {
    // dir does not exist yet
  }
  return null;
}

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const w = createWriteStream(dest);
  w.write(buf);
  await new Promise((resolveP, reject) => {
    w.end(resolveP);
    w.on('error', reject);
  });
}

/** Download the latest wakatime-cli release into ~/.wakatime and return its path. */
export async function installCli() {
  const osName = { darwin: 'darwin', linux: 'linux', win32: 'windows' }[platform()];
  if (!osName) throw new Error(`unsupported platform: ${platform()}`);
  const archName = { x64: 'amd64', arm64: 'arm64' }[arch()] ?? 'amd64';

  const res = await fetch(RELEASE_API, {
    headers: { 'User-Agent': 'kimi-wakatime' },
  });
  if (!res.ok) throw new Error(`GitHub API failed: HTTP ${res.status}`);
  const release = await res.json();
  const tag = release.tag_name; // e.g. v1.115.0
  const name = `wakatime-cli-${osName}-${archName}`;
  const url = `https://github.com/wakatime/wakatime-cli/releases/download/${tag}/${name}.zip`;

  mkdirSync(WAKATIME_DIR, { recursive: true });
  const zipPath = join(WAKATIME_DIR, `${name}.zip`);
  log('downloading', url);
  await download(url, zipPath);

  // bsdtar (ships with macOS, Linux and Windows 10+) extracts zips fine
  const r = spawnSync('tar', ['-xf', zipPath, '-C', WAKATIME_DIR], { stdio: 'ignore' });
  unlinkSync(zipPath);
  if (r.status !== 0) throw new Error('failed to extract wakatime-cli zip');

  const binName = isWindows() ? `${name}.exe` : name;
  const binPath = join(WAKATIME_DIR, binName);
  if (!existsSync(binPath)) throw new Error(`expected binary missing after extract: ${binPath}`);
  if (!isWindows()) chmodSync(binPath, 0o755);
  return binPath;
}

/** Resolve a usable wakatime-cli, downloading it if necessary. */
export async function ensureCli() {
  const existing = findCli();
  if (existing) return existing;
  log('wakatime-cli not found, installing');
  return installCli();
}

/**
 * Send a heartbeat. Spawns wakatime-cli detached so the hook returns
 * immediately and never blocks the Kimi Code session.
 */
export function sendHeartbeat({ cli, entity, cwd, isWrite, plugin }) {
  const args = [
    '--entity', entity,
    '--plugin', plugin,
    '--category', 'ai coding',
    '--alternate-project', cwd.split(/[\\/]/).filter(Boolean).pop() || 'unknown',
  ];
  if (isWrite) args.push('--write');
  log('heartbeat:', cli, args.join(' '));
  const child = spawn(cli, args, {
    cwd,
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
