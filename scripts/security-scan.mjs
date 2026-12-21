import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SECRET_PATTERNS = [
  { name: 'Google AI / Gemini API key', regex: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: 'OpenRouter API key', regex: /\bsk-or-v1-[0-9a-zA-Z]{20,}\b/ },
  { name: 'Groq API key', regex: /\bgsk_[0-9A-Za-z]{20,}\b/ },
  { name: 'PEM private key block', regex: /-----BEGIN\s+[A-Z ]*PRIVATE KEY-----/ },
  { name: 'Hardcoded AQ token', regex: /\bAQ\.Ab8[0-9A-Za-z_-]{16,}\b/ },
];

const ALLOWLIST_PATHS = new Set([
  'src/lib/logger.ts',
  'tests/phase5-infra-auth-blueprint.test.ts',
  'scripts/security-scan.mjs',
]);

function readPublicFirebaseBrowserKey() {
  if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim()) {
    return process.env.NEXT_PUBLIC_FIREBASE_API_KEY.trim();
  }
  const envLocal = path.resolve('.env.local');
  if (fs.existsSync(envLocal)) {
    const match = fs
      .readFileSync(envLocal, 'utf8')
      .match(/^NEXT_PUBLIC_FIREBASE_API_KEY=(.+)$/m);
    if (match?.[1]?.trim()) return match[1].trim();
  }
  return null;
}

const PUBLIC_FIREBASE_BROWSER_KEY = readPublicFirebaseBrowserKey();

function scanText(relPath, content, findings) {
  if (ALLOWLIST_PATHS.has(relPath)) return;
  const isStaticBundle = relPath.startsWith('out/') || relPath.startsWith('out\\');
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? '';
    const line =
      isStaticBundle && PUBLIC_FIREBASE_BROWSER_KEY
        ? rawLine.split(PUBLIC_FIREBASE_BROWSER_KEY).join('[PUBLIC_FIREBASE_CONFIG]')
        : rawLine;
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(line)) {
        findings.push(`${relPath}:${i + 1} [${pattern.name}]`);
      }
    }
  }
}

const findings = [];
const trackedRaw = execSync('git ls-files', { encoding: 'utf8' });
const trackedFiles = trackedRaw
  .split(/\r?\n/)
  .map((f) => f.trim())
  .filter(Boolean);

for (const rel of trackedFiles) {
  if (rel.startsWith('source/') || /\.(png|jpe?g|webp|pdf|pptx|zip|ico|woff2?|mp4|mp3)$/i.test(rel)) {
    continue;
  }
  const abs = path.resolve(rel);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
  const content = fs.readFileSync(abs, 'utf8');
  scanText(rel, content, findings);
}

// Also verify static Firebase export bundle (out/) if present
const outDir = path.resolve('out');
if (fs.existsSync(outDir)) {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(js|html|css|json|txt|mjs)$/i.test(entry.name)) {
        const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
        scanText(rel, fs.readFileSync(full, 'utf8'), findings);
      }
    }
  };
  walk(outDir);
}

if (findings.length > 0) {
  console.error('SECURITY SCAN FAILED — potential secret exposure detected:');
  for (const f of findings) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(`Security scan passed (${trackedFiles.length} tracked files checked${fs.existsSync(outDir) ? ' + out/ bundle' : ''}).`);
