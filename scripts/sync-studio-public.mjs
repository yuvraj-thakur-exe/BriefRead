import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const studioDir = path.join(rootDir, 'studio-frontend');
const publicDir = path.join(rootDir, 'public');

function readPublicEnvFromLocalFile() {
  const envLocalPath = path.join(rootDir, '.env.local');
  const publicVars = {};
  if (!fs.existsSync(envLocalPath)) return publicVars;

  const lines = fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    if (!key.startsWith('NEXT_PUBLIC_')) continue;
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value.length > 0) publicVars[key] = value;
  }
  return publicVars;
}

if (!fs.existsSync(studioDir)) {
  console.warn('studio-frontend/ directory not found; skipping public sync.');
  process.exit(0);
}

const mergedPublicEnv = { ...readPublicEnvFromLocalFile() };
for (const [k, v] of Object.entries(process.env)) {
  if (k.startsWith('NEXT_PUBLIC_') && typeof v === 'string' && v.trim().length > 0) {
    mergedPublicEnv[k] = v.trim();
  }
}

fs.mkdirSync(publicDir, { recursive: true });
fs.cpSync(studioDir, publicDir, { recursive: true, force: true });

// Keep root / resolved through next.config.ts rewrites to /studio-landing.html
const copiedIndex = path.join(publicDir, 'index.html');
const landingTarget = path.join(publicDir, 'studio-landing.html');
if (fs.existsSync(copiedIndex)) {
  let html = fs.readFileSync(copiedIndex, 'utf8');
  const cssMatches = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"?]+)(?:\?[^"]*)?">/g)];
  if (cssMatches.length > 1) {
    const parts = [];
    for (const m of cssMatches) {
      const cssFile = path.join(publicDir, m[1]);
      if (fs.existsSync(cssFile)) {
        const raw = fs.readFileSync(cssFile, 'utf8');
        parts.push(raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim());
      }
    }
    const bundleBody = parts.join('\n');
    const bundleHash = crypto.createHash('sha256').update(bundleBody).digest('hex').slice(0, 8);
    fs.writeFileSync(path.join(publicDir, 'studio-bundle.min.css'), bundleBody, 'utf8');
    html = html.replace(/<link\s+rel="stylesheet"\s+href="[^"]+">\s*/g, '');
    html = html.replace('</head>', `  <link rel="stylesheet" href="studio-bundle.min.css?v=${bundleHash}">\n</head>`);
  }
  fs.writeFileSync(landingTarget, html, 'utf8');
  fs.unlinkSync(copiedIndex);
}

const firebasePublicConfig = {
  apiKey: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  appId: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
};
fs.writeFileSync(
  path.join(publicDir, 'firebase-public-config.js'),
  `window.__BRIEFREAD_FIREBASE_CONFIG__ = ${JSON.stringify(firebasePublicConfig)};\n`,
  'utf8'
);

console.log('Synced studio-frontend/ -> public/ (studio-landing.html + studio-bundle.min.css + firebase-public-config.js).');
