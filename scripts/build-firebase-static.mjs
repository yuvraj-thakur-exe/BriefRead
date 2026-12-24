import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const tmpDir = path.join(rootDir, '.firebase-export-tmp');
const outDir = path.join(rootDir, 'out');
const apiPrefix = path.join(rootDir, 'src', 'app', 'api');
const wellKnownPrefix = path.join(rootDir, 'src', 'app', '.well-known');
const dynamicBriefsPrefix = path.join(rootDir, 'src', 'app', 'briefs');

/**
 * Loads ONLY browser-safe NEXT_PUBLIC_* entries from .env.local so the isolated
 * .firebase-export-tmp static build embeds Firebase/Supabase/CMS public config
 * without ever copying server secrets into the temporary build folder.
 */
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
    if (value.length > 0) {
      publicVars[key] = value;
    }
  }
  return publicVars;
}

const localPublicEnv = readPublicEnvFromLocalFile();
const mergedPublicEnv = { ...localPublicEnv };
for (const [k, v] of Object.entries(process.env)) {
  if (k.startsWith('NEXT_PUBLIC_') && typeof v === 'string' && v.trim().length > 0) {
    mergedPublicEnv[k] = v.trim();
  }
}

const apiBaseUrl = (mergedPublicEnv.NEXT_PUBLIC_API_BASE_URL ?? '').trim();
if (!apiBaseUrl) {
  console.warn(
    'Warning: NEXT_PUBLIC_API_BASE_URL is empty; static Firebase Hosting site will call relative /api/* routes.'
  );
}

const requiredFirebasePublicKeys = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
];
const missingFirebaseKeys = requiredFirebasePublicKeys.filter((k) => !mergedPublicEnv[k]);
if (missingFirebaseKeys.length > 0) {
  console.warn(
    `Warning: Missing Firebase browser config (${missingFirebaseKeys.join(', ')}); Google Sign-In will show unconfigured in static export.`
  );
} else {
  console.log('Loaded public Firebase browser config for static export (NEXT_PUBLIC_FIREBASE_*).');
}

function cleanupTmpDir() {
  if (!fs.existsSync(tmpDir)) return;
  const linkedNodeModules = path.join(tmpDir, 'node_modules');
  if (fs.existsSync(linkedNodeModules)) {
    try {
      const stats = fs.lstatSync(linkedNodeModules);
      if (stats.isSymbolicLink()) {
        fs.unlinkSync(linkedNodeModules);
      }
    } catch {
      // Fall through to rmSync
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

cleanupTmpDir();
fs.mkdirSync(tmpDir, { recursive: true });

try {
  const rootFiles = [
    'package.json',
    'next.config.ts',
    'tsconfig.json',
    'postcss.config.mjs',
    'eslint.config.mjs',
    'next-env.d.ts',
  ];

  for (const fileName of rootFiles) {
    const srcFile = path.join(rootDir, fileName);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(tmpDir, fileName));
    }
  }

  const publicMediaDir = path.join(rootDir, 'public', 'media');
  if (fs.existsSync(publicMediaDir)) {
    fs.cpSync(publicMediaDir, path.join(tmpDir, 'public', 'media'), { recursive: true });
  }

  fs.cpSync(path.join(rootDir, 'src'), path.join(tmpDir, 'src'), {
    recursive: true,
    filter: (srcPath) => {
      const normalized = path.resolve(srcPath);
      if (
        normalized === apiPrefix ||
        normalized.startsWith(`${apiPrefix}${path.sep}`) ||
        normalized === wellKnownPrefix ||
        normalized.startsWith(`${wellKnownPrefix}${path.sep}`)
      ) {
        return false;
      }
      // Exclude dynamic SSR brief routes during static Firebase Spark export;
      // they run natively on Next.js server / Vercel deployments.
      if (
        normalized === dynamicBriefsPrefix ||
        normalized.startsWith(`${dynamicBriefsPrefix}${path.sep}`)
      ) {
        return false;
      }
      return true;
    },
  });

  const nodeModulesSrc = path.join(rootDir, 'node_modules');
  const nodeModulesDest = path.join(tmpDir, 'node_modules');
  fs.symlinkSync(nodeModulesSrc, nodeModulesDest, process.platform === 'win32' ? 'junction' : 'dir');

  const buildEnv = {
    ...process.env,
    ...mergedPublicEnv,
    NEXT_OUTPUT_MODE: 'export',
    NEXT_PUBLIC_API_BASE_URL: apiBaseUrl,
  };
  try {
    execSync('npx next build', {
      cwd: tmpDir,
      stdio: 'inherit',
      env: buildEnv,
    });
  } catch {
    console.warn('Turbopack static build failed (likely low RAM on Windows); retrying with --webpack...');
    execSync('npx next build --webpack', {
      cwd: tmpDir,
      stdio: 'inherit',
      env: buildEnv,
    });
  }

  const builtOutDir = path.join(tmpDir, 'out');
  if (!fs.existsSync(builtOutDir)) {
    throw new Error('Expected static export output folder out/ in temporary build directory.');
  }

  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.cpSync(builtOutDir, outDir, { recursive: true });

  // Serve the exact handoff BriefRead Studio frontend as the live root site (/)
  // while preserving Next.js static utility routes (/cms, /freelancer, /signin, /policies).
  const studioFrontendDir = path.join(rootDir, 'studio-frontend');
  if (fs.existsSync(studioFrontendDir)) {
    fs.cpSync(studioFrontendDir, outDir, { recursive: true, force: true });
    // Emit ONLY browser-safe NEXT_PUBLIC_FIREBASE_* values for real Google Sign-In
    const firebasePublicConfig = {
      apiKey: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
      authDomain: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
      projectId: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
      appId: mergedPublicEnv.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
    };
    fs.writeFileSync(
      path.join(outDir, 'firebase-public-config.js'),
      `window.__BRIEFREAD_FIREBASE_CONFIG__ = ${JSON.stringify(firebasePublicConfig)};\n`,
      'utf8'
    );
    // Bundle all studio-frontend CSS into one fast stylesheet (14 requests -> 1 request!)
    const indexHtmlPath = path.join(outDir, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      let html = fs.readFileSync(indexHtmlPath, 'utf8');
      const cssMatches = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"?]+)(?:\?[^"]*)?">/g)];
      if (cssMatches.length > 1) {
        const bundledCssParts = [];
        for (const m of cssMatches) {
          const cssFile = path.join(outDir, m[1]);
          if (fs.existsSync(cssFile)) {
            const raw = fs.readFileSync(cssFile, 'utf8');
            const minified = raw
              .replace(/\/\*[\s\S]*?\*\//g, '')
              .replace(/\s*\n\s*/g, ' ')
              .replace(/\s{2,}/g, ' ')
              .trim();
            bundledCssParts.push(minified);
          }
        }
        const bundleBody = bundledCssParts.join('\n');
        const bundleHash = crypto.createHash('sha256').update(bundleBody).digest('hex').slice(0, 8);
        fs.writeFileSync(
          path.join(outDir, 'studio-bundle.min.css'),
          bundleBody,
          'utf8'
        );
        html = html.replace(
          /<link\s+rel="stylesheet"\s+href="[^"]+">\s*/g,
          ''
        );
        html = html.replace(
          '</head>',
          `  <link rel="stylesheet" href="studio-bundle.min.css?v=${bundleHash}">\n</head>`
        );
        fs.writeFileSync(indexHtmlPath, html, 'utf8');
        console.log(`Bundled ${cssMatches.length} CSS files into single out/studio-bundle.min.css.`);
      }
    }
    console.log('Copied exact studio-frontend/ bundle + public Firebase config into out/.');
  }
} finally {
  cleanupTmpDir();
}
