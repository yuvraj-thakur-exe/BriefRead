import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_ATTACHMENTS,
  MAX_FILE_SIZE_BYTES,
  classifyFile,
  prepareUploadedAttachments,
  validateClientFiles,
} from '@/lib/domain/attachments';
import { GroqProvider } from '@/lib/ai/providers/groq';

function makeFile(name: string, content: Uint8Array | string, type = ''): File {
  const blobPart = typeof content === 'string' ? content : Uint8Array.from(content);
  return new File([blobPart], name, { type });
}

describe('attachment classification and validation', () => {
  it('classifies allowed document, image, and audio types', () => {
    expect(classifyFile('brief.pdf', 'application/pdf')?.category).toBe('pdf');
    expect(classifyFile('notes.docx', '')?.category).toBe('docx');
    expect(classifyFile('email.txt', 'text/plain')?.category).toBe('text');
    expect(classifyFile('mockup.png', 'image/png')?.category).toBe('image');
    expect(classifyFile('voice.m4a', 'audio/mp4')?.category).toBe('audio');
    expect(classifyFile('script.exe', 'application/octet-stream')).toBeNull();
  });

  it('rejects unsupported types, empty files, oversized files, and too many files', () => {
    expect(validateClientFiles([makeFile('bad.exe', 'abc')])?.fileName).toBe('bad.exe');
    expect(validateClientFiles([makeFile('empty.txt', '')])?.message).toContain('empty');
    expect(
      validateClientFiles([
        makeFile('huge.txt', new Uint8Array(MAX_FILE_SIZE_BYTES + 1), 'text/plain'),
      ])?.message
    ).toContain('limit');

    const many = Array.from({ length: MAX_ATTACHMENTS + 1 }, (_, i) =>
      makeFile(`f${i}.txt`, 'hello', 'text/plain')
    );
    expect(validateClientFiles(many)?.message).toContain(`${MAX_ATTACHMENTS}`);
  });
});

describe('prepareUploadedAttachments', () => {
  it('merges pasted text and plain-text attachment with provenance header', async () => {
    const file = makeFile('client-notes.txt', 'Need a 3-page website for our bakery.', 'text/plain');
    const result = await prepareUploadedAttachments('Intro message.', [file]);

    expect(result.combinedRequestText).toContain('Intro message.');
    expect(result.combinedRequestText).toContain('[Attached file: client-notes.txt');
    expect(result.combinedRequestText).toContain('Need a 3-page website for our bakery.');
    expect(result.mediaAttachments).toHaveLength(0);
    expect(result.summaries[0]?.extractionMethod).toBe('plain_text');
  });

  it('extracts text from a real PDF file with page provenance using unpdf', async () => {
    const pdfPath = path.resolve(process.cwd(), 'source/BriefReady_Round_1_Plan_and_Architecture.pdf');
    const pdfBytes = fs.readFileSync(pdfPath);
    const pdfFile = makeFile('BriefReady_Round_1_Plan_and_Architecture.pdf', pdfBytes, 'application/pdf');

    const result = await prepareUploadedAttachments('', [pdfFile]);
    expect(result.summaries[0]?.category).toBe('pdf');
    expect(result.summaries[0]?.extractionMethod).toBe('pdf_text');
    expect(result.summaries[0]?.pageCount).toBeGreaterThanOrEqual(1);
    expect(result.combinedRequestText).toContain('--- Page 1 ---');
    expect(result.combinedRequestText).toContain('BriefReady');
  });

  it('packages image attachments transiently as base64 multimodal payloads', async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const imageFile = makeFile('wireframe.png', pngBytes, 'image/png');
    const result = await prepareUploadedAttachments('See attached wireframe.', [imageFile]);

    expect(result.mediaAttachments).toHaveLength(1);
    expect(result.mediaAttachments[0]?.kind).toBe('image');
    expect(result.mediaAttachments[0]?.mimeType).toBe('image/png');
    expect(result.mediaAttachments[0]?.base64Data).toBe(Buffer.from(pngBytes).toString('base64'));
  });
});

describe('provider multimodal capability check', () => {
  it('rejects image/audio attachments on text-only Groq provider', async () => {
    const groq = new GroqProvider({ apiKey: 'test-key', model: 'test-model' });
    await expect(
      groq.generateStructured({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        timeoutMs: 5000,
        attachments: [
          {
            name: 'shot.png',
            mimeType: 'image/png',
            base64Data: 'AAAA',
            sizeBytes: 3,
            kind: 'image',
          },
        ],
      })
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_REJECTED',
      status: 422,
    });
  });
});
