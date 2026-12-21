import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const tmpDir = path.join(rootDir, '.firebase-export-tmp');
const outDir = path.join(rootDir, 'out');
const apiPrefix = path.join(rootDir, 'src', 'app', 'api');
const dynamicBriefsPrefix = path.join(rootDir, 'src', 'app', 'briefs');

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').trim();
if (!apiBaseUrl) {
  console.warn(
    'Warning: NEXT_PUBLIC_API_BASE_URL is empty; static Firebase Hosting site will call relative /api/* routes.'
  );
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

  const publicDir = path.join(rootDir, 'public');
  if (fs.existsSync(publicDir)) {
    fs.cpSync(publicDir, path.join(tmpDir, 'public'), { recursive: true });
  }

  fs.cpSync(path.join(rootDir, 'src'), path.join(tmpDir, 'src'), {
    recursive: true,
    filter: (srcPath) => {
      const normalized = path.resolve(srcPath);
      if (normalized === apiPrefix || normalized.startsWith(`${apiPrefix}${path.sep}`)) {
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

  execSync('npx next build', {
    cwd: tmpDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_OUTPUT_MODE: 'export',
      NEXT_PUBLIC_API_BASE_URL: apiBaseUrl,
    },
  });

  const builtOutDir = path.join(tmpDir, 'out');
  if (!fs.existsSync(builtOutDir)) {
    throw new Error('Expected static export output folder out/ in temporary build directory.');
  }

  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.cpSync(builtOutDir, outDir, { recursive: true });
} finally {
  cleanupTmpDir();
}
