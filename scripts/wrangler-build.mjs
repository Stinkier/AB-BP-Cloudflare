import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const nodeModulesDir = path.join(rootDir, 'node_modules');
const viteBin = path.join(nodeModulesDir, 'vite', 'bin', 'vite.js');
const syncScript = path.join(__dirname, 'sync-cloudflare.mjs');

function hasMissingDeps() {
  if (!fs.existsSync(viteBin)) return true;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const deps = Object.keys(pkg.dependencies || {});
    for (const dep of deps) {
      const depDir = path.join(nodeModulesDir, ...dep.split('/'));
      if (!fs.existsSync(depDir)) return true;
    }
  } catch {
    return true;
  }
  return false;
}

function runNpmInstall() {
  const npmExecPath = process.env.npm_execpath;
  if (
    npmExecPath &&
    path.basename(npmExecPath).toLowerCase() === 'npm-cli.js' &&
    fs.existsSync(npmExecPath)
  ) {
    execFileSync(
      process.execPath,
      [npmExecPath, 'install', '--no-audit', '--no-fund', '--legacy-peer-deps'],
      { cwd: rootDir, stdio: 'inherit' },
    );
    return;
  }
  execSync('npm install --no-audit --no-fund --legacy-peer-deps', {
    cwd: rootDir,
    stdio: 'inherit',
  });
}

if (hasMissingDeps()) {
  console.log('[wrangler-build] Installing root app dependencies...');
  runNpmInstall();
}

if (!fs.existsSync(viteBin)) {
  throw new Error(`Vite CLI not found at ${viteBin} after dependency installation.`);
}

console.log('[wrangler-build] Building latest React frontend for Cloudflare deployment...');
// Invoke Vite and sync-cloudflare directly via Node (bypassing cmd.exe and node_modules/.bin/*.cmd shims)
// so Windows folder paths containing '&' or spaces (e.g. "angry-birds-&-bad-piggies (1)") work reliably.
execFileSync(process.execPath, [viteBin, 'build'], { cwd: rootDir, stdio: 'inherit' });
execFileSync(process.execPath, [syncScript], { cwd: rootDir, stdio: 'inherit' });
