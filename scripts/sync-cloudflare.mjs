import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const cfDir = path.join(rootDir, 'cloudflare');
const cfPublicDir = path.join(cfDir, 'public');

function syncCloudflarePublic() {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html not found — run `vite build` first.');
  }

  // Clean cloudflare/public and populate from the freshly built Vite dist/
  fs.rmSync(cfPublicDir, { recursive: true, force: true });
  fs.mkdirSync(cfPublicDir, { recursive: true });

  fs.copyFileSync(path.join(distDir, 'index.html'), path.join(cfPublicDir, 'index.html'));
  if (fs.existsSync(path.join(distDir, 'tutorial.html'))) {
    fs.copyFileSync(path.join(distDir, 'tutorial.html'), path.join(cfPublicDir, 'tutorial.html'));
  }

  // Copy all other top-level static files from dist/ (e.g. fonts, Home Screen sprites, favicon, manifest)
  let rootStaticCount = 0;
  for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (entry.name === 'index.html' || entry.name === 'tutorial.html') continue;
    fs.copyFileSync(path.join(distDir, entry.name), path.join(cfPublicDir, entry.name));
    rootStaticCount += 1;
  }

  const distAssetsDir = path.join(distDir, 'assets');
  const cfAssetsDir = path.join(cfPublicDir, 'assets');
  fs.mkdirSync(cfAssetsDir, { recursive: true });

  const referencedAistudioFiles = new Set([
    'AB_BP_logo_6c673b7e.png',
    'Blank_Silver_Shiny_Coin_4152c5b3.png',
  ]);

  const scanTextForAssets = (text) => {
    const matches = text.matchAll(/\/assets\/aistudio\/([A-Za-z0-9._-]+)/g);
    for (const m of matches) referencedAistudioFiles.add(m[1]);
  };

  scanTextForAssets(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8'));

  if (fs.existsSync(distAssetsDir)) {
    for (const entry of fs.readdirSync(distAssetsDir, { withFileTypes: true })) {
      if (entry.name === 'aistudio') continue;
      const srcPath = path.join(distAssetsDir, entry.name);
      const dstPath = path.join(cfAssetsDir, entry.name);
      fs.cpSync(srcPath, dstPath, { recursive: true, force: true });
      if (entry.isFile() && /\.(js|css)$/i.test(entry.name)) {
        scanTextForAssets(fs.readFileSync(srcPath, 'utf8'));
      }
    }
  }

  const distAiDir = path.join(distAssetsDir, 'aistudio');
  const cfAiDir = path.join(cfAssetsDir, 'aistudio');
  fs.mkdirSync(cfAiDir, { recursive: true });
  for (const fileName of referencedAistudioFiles) {
    const srcFile = path.join(distAiDir, fileName);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(cfAiDir, fileName));
    }
  }

  // Keep tutorial.html logo path working (assets/ab-bp-logo.png)
  const logoSrc = path.join(distAiDir, 'AB_BP_logo_6c673b7e.png');
  if (fs.existsSync(logoSrc)) {
    fs.copyFileSync(logoSrc, path.join(cfAssetsDir, 'ab-bp-logo.png'));
  }

  // Sync isolated removable official-audio folder if present (deleting public/official-audio cleanly strips it)
  const distOfficialAudio = path.join(distDir, 'official-audio');
  const cfOfficialAudio = path.join(cfPublicDir, 'official-audio');
  let audioSynced = false;
  if (fs.existsSync(distOfficialAudio)) {
    fs.cpSync(distOfficialAudio, cfOfficialAudio, { recursive: true, force: true });
    audioSynced = true;
  }

  console.log(
    `[sync-cloudflare] Synced fresh dist/ -> cloudflare/public/ (${rootStaticCount} root static files, ${referencedAistudioFiles.size} media assets${audioSynced ? ', official-audio synced' : ', no official-audio'})`
  );
}

syncCloudflarePublic();
