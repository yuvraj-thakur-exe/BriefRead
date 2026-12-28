import { describe, expect, it } from 'vitest';
import { prepareUploadedAttachments } from '@/lib/domain/attachments';

describe('Attachment Binary Signature & Fake-MIME Regression', () => {
  it('rejects plain ASCII disguised as image/png before calling upstream AI', async () => {
    const fakePng = new File(['Not actually a PNG image'], 'fake.png', { type: 'image/png' });
    await expect(prepareUploadedAttachments('Analyze', [fakePng])).rejects.toThrow(/signature/i);
  });

  it('rejects plain ASCII disguised as application/pdf before calling PDF parser or AI', async () => {
    const fakePdf = new File(['Just plain text pretending to be PDF'], 'fake.pdf', {
      type: 'application/pdf',
    });
    await expect(prepareUploadedAttachments('Analyze', [fakePdf])).rejects.toThrow(/signature/i);
  });

  it('rejects executable MZ header disguised as .png', async () => {
    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const exePng = new File([exeBytes], 'payload.png', { type: 'image/png' });
    await expect(prepareUploadedAttachments('Analyze', [exePng])).rejects.toThrow(/Executable binary/i);
  });

  it('accepts a valid minimal PNG magic header and plain text attachment', async () => {
    const validPngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const validPng = new File([validPngHeader], 'wireframe.png', { type: 'image/png' });
    const txtFile = new File(['Build Home and Contact pages.'], 'notes.txt', { type: 'text/plain' });
    const res = await prepareUploadedAttachments('Scope this', [validPng, txtFile]);
    expect(res.mediaAttachments).toHaveLength(1);
    expect(res.combinedRequestText).toContain('Build Home and Contact pages.');
  });
});
