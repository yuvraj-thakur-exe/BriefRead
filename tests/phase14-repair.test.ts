import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildSafeZipFromManifest,
  detectSecretMatch,
  readZipManifest,
  sanitizeArchivePath,
  stripSecretsFromContent,
} from '@/lib/domain/zip-manifest';
import {
  CreateReportRequestSchema,
  CreateShareRequestSchema,
  SyncEditRequestSchema,
} from '@/lib/schemas/share-report';
import { POST as createShare } from '@/app/api/share/route';
import { GET as getShare, DELETE as deleteShare } from '@/app/api/share/[token]/route';
import { POST as createReport } from '@/app/api/reports/route';
import { POST as syncEdit } from '@/app/api/ai/sync-edit/route';

describe('ZIP manifest single source of truth & secret/path safety', () => {
  it('sanitizes valid nested paths and rejects traversal / absolute paths', () => {
    expect(sanitizeArchivePath('docs/PRD.md')).toBe('docs/PRD.md');
    expect(sanitizeArchivePath('data\\brief.json')).toBe('data/brief.json');
    expect(() => sanitizeArchivePath('../secret.env')).toThrow();
    expect(() => sanitizeArchivePath('docs/../../etc/passwd')).toThrow();
    expect(() => sanitizeArchivePath('/etc/passwd')).toThrow();
    expect(() => sanitizeArchivePath('C:/Windows/System32/cmd.exe')).toThrow();
  });

  it('strips accidental API keys and credentials from archived files', () => {
    const fakeGemini = ['AIza', 'A'.repeat(35)].join('');
    const fakeOr = ['sk-or-v1-', 'b'.repeat(28)].join('');
    const leaked = `key1=${fakeGemini}\nkey2=${fakeOr}\nAuthorization: Bearer ${'x'.repeat(26)}`;
    expect(detectSecretMatch(leaked)).toBe(true);
    const cleaned = stripSecretsFromContent(leaked);
    expect(detectSecretMatch(cleaned)).toBe(false);
    expect(cleaned).toContain('[REDACTED_API_KEY]');
    expect(cleaned).toContain('[REDACTED_TOKEN]');
  });

  it('produces a ZIP whose extracted filenames and contents match the manifest exactly', () => {
    const fakeGemini = ['AIza', 'Z'.repeat(35)].join('');
    const manifest = [
      { path: 'README.md', content: '# Project README\nApproved scope only.' },
      { path: 'PROMPT.md', content: '# Master Prompt\nZero assumptions.' },
      { path: 'docs/PRD.md', content: '# PRD\n- Deliverable A' },
      { path: 'data/brief.json', content: JSON.stringify({ id: 'B1', leaked: fakeGemini }, null, 2) },
    ];

    const zipBytes = buildSafeZipFromManifest(manifest);
    const extracted = readZipManifest(zipBytes);

    expect(extracted.map((e) => e.path)).toEqual([
      'data/brief.json',
      'docs/PRD.md',
      'PROMPT.md',
      'README.md',
    ]);
    expect(extracted.find((e) => e.path === 'README.md')?.content).toBe(manifest[0]!.content);
    expect(extracted.find((e) => e.path === 'docs/PRD.md')?.content).toBe(manifest[2]!.content);
    const jsonEntry = extracted.find((e) => e.path === 'data/brief.json')?.content ?? '';
    expect(jsonEntry).toContain('[REDACTED_API_KEY]');
    expect(jsonEntry).not.toContain(fakeGemini);
  });
});

describe('Real Share & Report API fail-closed behavior', () => {
  it('validates CreateShareRequestSchema and rejects private share without auth', async () => {
    const parsed = CreateShareRequestSchema.safeParse({
      brief_id: 'B-1',
      title: 'Test Brief',
      visibility: 'private',
      snapshot: { project_type: 'website', summary: 'Summary' },
    });
    expect(parsed.success).toBe(true);

    const res = await createShare(
      new Request('http://localhost/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief_id: 'B-1',
          title: 'Test Brief',
          visibility: 'private',
          snapshot: { project_type: 'website', summary: 'Summary' },
        }),
      })
    );
    expect(res.status).toBe(401);
  });

  it('returns honest 503 when database storage is unconfigured for unlisted share & reports', async () => {
    const prevMongo = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    try {
      const shareRes = await createShare(
        new Request('http://localhost/api/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief_id: 'B-2',
            title: 'Unlisted Snapshot',
            visibility: 'unlisted',
            snapshot: { project_type: 'website', summary: 'Summary' },
          }),
        })
      );
      expect(shareRes.status).toBe(503);
      const shareJson = await shareRes.json();
      expect(shareJson.error?.code).toBe('PERSISTENCE_UNAVAILABLE');

      const getBadRes = await getShare(new Request('http://localhost/api/share/short'), {
        params: Promise.resolve({ token: 'short' }),
      });
      expect(getBadRes.status).toBe(400);

      const getRes = await getShare(new Request('http://localhost/api/share/' + 'a'.repeat(24)), {
        params: Promise.resolve({ token: 'a'.repeat(24) }),
      });
      expect(getRes.status).toBe(503);

      const delRes = await deleteShare(
        new Request('http://localhost/api/share/' + 'a'.repeat(24), { method: 'DELETE' }),
        { params: Promise.resolve({ token: 'a'.repeat(24) }) }
      );
      expect(delRes.status).toBe(503);

      const badReport = CreateReportRequestSchema.safeParse({
        category: 'bug',
        description: 'too short',
      });
      expect(badReport.success).toBe(false);

      const reportRes = await createReport(
        new Request('http://localhost/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: 'bug',
            severity: 'medium',
            description: 'Preview toolbar overflows slightly on narrow mobile screen.',
          }),
        })
      );
      expect(reportRes.status).toBe(503);
      const reportJson = await reportRes.json();
      expect(reportJson.error?.code).toBe('PERSISTENCE_UNAVAILABLE');
    } finally {
      if (prevMongo !== undefined) process.env.MONGODB_URI = prevMongo;
    }
  });
});

describe('Structured AI Sync-Edit contract', () => {
  it('validates structured edit requests and rejects invalid payloads with 400', async () => {
    const valid = SyncEditRequestSchema.safeParse({
      project_id: 'SAMPLE-001',
      artifact_version: 2,
      edited_element_id: 'customTitle',
      previous_content: 'Old Title',
      new_content: 'New Title',
      element_type: 'heading',
      dependent_artifacts: ['prompt', 'readme'],
    });
    expect(valid.success).toBe(true);

    const res = await syncEdit(
      new Request('http://localhost/api/ai/sync-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: '' }),
      })
    );
    expect(res.status).toBe(400);
  });
});

describe('Remix removal & Questionnaire all-question integrity', () => {
  it('removes Remix remnants from both React and studio-frontend sources', () => {
    const filesToCheck = [
      'src/components/AnalyzingStudioView.tsx',
      'src/components/Workspace.tsx',
      'studio-frontend/experience.js',
      'studio-frontend/studio-preview.js',
      'studio-frontend/studio.js',
      'studio-frontend/reference-ui.js',
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.resolve(rel), 'utf8');
      expect(content, `${rel} still contains onRemix`).not.toMatch(/\bonRemix\b/);
      expect(content, `${rel} still contains Remix button label`).not.toMatch(/>\s*Remix\s*</);
    }
  });

  it('guarantees Copy All Questionnaire uses buildAllQuestionnaireText instead of truncating to 5', () => {
    const previewJs = fs.readFileSync(path.resolve('studio-frontend/studio-preview.js'), 'utf8');
    expect(previewJs).toContain('getQuestionnaireContent(b, true)');
    const storeJs = fs.readFileSync(path.resolve('studio-frontend/artifact-store.js'), 'utf8');
    expect(storeJs).toContain('buildAllQuestionnaireText');
    expect(storeJs).not.toMatch(/buildAllQuestionnaireText[\s\S]{0,400}\.slice\(0,\s*5\)/);
  });
});
