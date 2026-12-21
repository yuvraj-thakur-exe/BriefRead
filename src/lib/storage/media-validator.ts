import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';

export const ALLOWED_MEDIA_TYPES = {
  'image/jpeg': { ext: 'jpg', maxBytes: 25 * 1024 * 1024, kind: 'image' },
  'image/png': { ext: 'png', maxBytes: 25 * 1024 * 1024, kind: 'image' },
  'image/webp': { ext: 'webp', maxBytes: 25 * 1024 * 1024, kind: 'image' },
  'image/svg+xml': { ext: 'svg', maxBytes: 5 * 1024 * 1024, kind: 'image' },
  'video/mp4': { ext: 'mp4', maxBytes: 250 * 1024 * 1024, kind: 'video' },
  'video/quicktime': { ext: 'mov', maxBytes: 250 * 1024 * 1024, kind: 'video' },
  'audio/mpeg': { ext: 'mp3', maxBytes: 100 * 1024 * 1024, kind: 'audio' },
  'audio/wav': { ext: 'wav', maxBytes: 100 * 1024 * 1024, kind: 'audio' },
  'audio/x-wav': { ext: 'wav', maxBytes: 100 * 1024 * 1024, kind: 'audio' },
  'application/pdf': { ext: 'pdf', maxBytes: 50 * 1024 * 1024, kind: 'document' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: 'docx',
    maxBytes: 25 * 1024 * 1024,
    kind: 'document',
  },
  'text/plain': { ext: 'txt', maxBytes: 10 * 1024 * 1024, kind: 'document' },
  'text/markdown': { ext: 'md', maxBytes: 10 * 1024 * 1024, kind: 'document' },
  'text/csv': { ext: 'csv', maxBytes: 10 * 1024 * 1024, kind: 'document' },
  'application/json': { ext: 'json', maxBytes: 10 * 1024 * 1024, kind: 'document' },
} as const;

export type SupportedMimeType = keyof typeof ALLOWED_MEDIA_TYPES;

export function resolveMaxUploadBytes(mimeType: SupportedMimeType): number {
  const envOverride = Number(process.env.MAX_ASSET_UPLOAD_BYTES ?? '');
  const base = ALLOWED_MEDIA_TYPES[mimeType].maxBytes;
  if (Number.isFinite(envOverride) && envOverride > 0) {
    return Math.min(base, Math.floor(envOverride));
  }
  return base;
}

export function isSupportedMimeType(mimeType: string): mimeType is SupportedMimeType {
  return Object.prototype.hasOwnProperty.call(ALLOWED_MEDIA_TYPES, mimeType.trim().toLowerCase());
}

export function sanitizeDisplayFilename(filename: string): string {
  const base = path.basename(filename.replace(/\\/g, '/')).trim();
  const cleaned = base.replace(/[\r\n\0<>:"|?*]/g, '_').slice(0, 180);
  return cleaned || 'asset';
}

export function generateSafeObjectKey(projectId: string, mimeType: SupportedMimeType): string {
  const safeProject = projectId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'project';
  const ext = ALLOWED_MEDIA_TYPES[mimeType].ext;
  const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `projects/${safeProject}/${datePrefix}/${randomUUID()}.${ext}`;
}

export function computeBufferSha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function startsWithBytes(buf: Uint8Array, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (buf[i] !== sig[i]) return false;
  }
  return true;
}

/**
 * Validates actual binary content against declared MIME type to reject
 * disguised executables, XSS-bearing SVGs, and mismatched extensions.
 */
export function validateAssetContentBytes(
  bytes: Uint8Array,
  declaredMimeType: SupportedMimeType
): { valid: boolean; reason?: string } {
  if (bytes.byteLength === 0) {
    return { valid: false, reason: 'Uploaded file is empty.' };
  }

  // Block common executable signatures regardless of declared MIME
  if (
    startsWithBytes(bytes, [0x4d, 0x5a]) || // PE / Windows EXE/DLL
    startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46]) || // ELF binary
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xce]) || // Mach-O 32
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf]) || // Mach-O 64
    startsWithBytes(bytes, [0xca, 0xfe, 0xba, 0xbe]) // Mach-O fat / Java class
  ) {
    return { valid: false, reason: 'Executable binaries are strictly disallowed.' };
  }

  switch (declaredMimeType) {
    case 'image/jpeg':
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff])
        ? { valid: true }
        : { valid: false, reason: 'Content does not match JPEG magic bytes.' };
    case 'image/png':
      return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        ? { valid: true }
        : { valid: false, reason: 'Content does not match PNG magic bytes.' };
    case 'image/webp': {
      const riff = startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]);
      const webp =
        bytes.length >= 12 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50;
      return riff && webp
        ? { valid: true }
        : { valid: false, reason: 'Content does not match WebP magic bytes.' };
    }
    case 'image/svg+xml': {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 64_000));
      if (!/<svg\b/i.test(text)) {
        return { valid: false, reason: 'File does not contain valid SVG root element.' };
      }
      if (
        /<script\b|<foreignObject\b|\bon[a-z]+\s*=|javascript:|data:text\/html/i.test(text)
      ) {
        return { valid: false, reason: 'SVG contains disallowed active scripts or event handlers.' };
      }
      return { valid: true };
    }
    case 'application/pdf':
      return startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])
        ? { valid: true }
        : { valid: false, reason: 'Content does not match PDF signature (%PDF-).' };
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])
        ? { valid: true }
        : { valid: false, reason: 'Content does not match DOCX (ZIP) signature.' };
    case 'video/mp4':
    case 'video/quicktime': {
      const hasFtyp =
        bytes.length >= 8 &&
        bytes[4] === 0x66 &&
        bytes[5] === 0x74 &&
        bytes[6] === 0x79 &&
        bytes[7] === 0x70;
      return hasFtyp
        ? { valid: true }
        : { valid: false, reason: 'Content does not match MP4/MOV ISO BMFF (ftyp) header.' };
    }
    case 'audio/mpeg': {
      const id3 = startsWithBytes(bytes, [0x49, 0x44, 0x33]);
      const frameSync = bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0;
      return id3 || frameSync
        ? { valid: true }
        : { valid: false, reason: 'Content does not match MP3 header.' };
    }
    case 'audio/wav':
    case 'audio/x-wav': {
      const riff = startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]);
      const wave =
        bytes.length >= 12 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x41 &&
        bytes[10] === 0x56 &&
        bytes[11] === 0x45;
      return riff && wave
        ? { valid: true }
        : { valid: false, reason: 'Content does not match WAV/RIFF header.' };
    }
    case 'text/plain':
    case 'text/markdown':
    case 'text/csv':
    case 'application/json': {
      // Reject binary/null bytes inside text documents
      for (let i = 0; i < Math.min(bytes.length, 4096); i += 1) {
        if (bytes[i] === 0) {
          return { valid: false, reason: 'Text file appears to contain binary content.' };
        }
      }
      return { valid: true };
    }
  }
}
