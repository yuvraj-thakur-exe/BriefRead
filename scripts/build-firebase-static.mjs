import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const apiDir = path.join(rootDir, 'src', 'app', 'api');
const stashedApiDir = path.join(rootDir, '.api-stash-tmp');
const nextDir = path.join(rootDir, '.next');

if (!fs.existsSync(apiDir)) {
  throw new Error('Expected src/app/api directory to exist.');
}

if (fs.existsSync(stashedApiDir)) {
  throw new Error('Found leftover .api-stash-tmp directory; clean it up first.');
}

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').trim();
if (!apiBaseUrl) {
  console.warn('Warning: NEXT_PUBLIC_API_BASE_URL is empty; static Firebase Hosting site will call relative /api/* routes.');
}

// Clear stale .next/types so Next typegen does not reference stashed API routes
if (fs.existsSync(nextDir)) {
  fs.rmSync(nextDir, { recursive: true, force: true });
}

fs.renameSync(apiDir, stashedApiDir);

try {
  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_OUTPUT_MODE: 'export',
      NEXT_PUBLIC_API_BASE_URL: apiBaseUrl,
    },
  });
} finally {
  if (fs.existsSync(stashedApiDir)) {
    fs.renameSync(stashedApiDir, apiDir);
  }
}
