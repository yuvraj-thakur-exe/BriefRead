import type { MediaAttachment } from '@/lib/ai/types';
import { MAX_REQUEST_CHARS } from '@/lib/schemas/brief';

export const MAX_ATTACHMENTS = 5;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_TOTAL_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB total

export type AttachmentCategory = 'text' | 'pdf' | 'docx' | 'image' | 'audio';

export const ACCEPTED_FILE_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.txt',
  '.md',
  '.csv',
  '.json',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.webm',
] as const;

export const ACCEPT_ATTRIBUTE = ACCEPTED_FILE_EXTENSIONS.join(',');

const EXT_TO_CATEGORY: Record<string, { category: AttachmentCategory; defaultMime: string }> = {
  '.pdf': { category: 'pdf', defaultMime: 'application/pdf' },
  '.docx': {
    category: 'docx',
    defaultMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  '.txt': { category: 'text', defaultMime: 'text/plain' },
  '.md': { category: 'text', defaultMime: 'text/markdown' },
  '.csv': { category: 'text', defaultMime: 'text/csv' },
  '.json': { category: 'text', defaultMime: 'application/json' },
  '.png': { category: 'image', defaultMime: 'image/png' },
  '.jpg': { category: 'image', defaultMime: 'image/jpeg' },
  '.jpeg': { category: 'image', defaultMime: 'image/jpeg' },
  '.webp': { category: 'image', defaultMime: 'image/webp' },
  '.mp3': { category: 'audio', defaultMime: 'audio/mpeg' },
  '.wav': { category: 'audio', defaultMime: 'audio/wav' },
  '.m4a': { category: 'audio', defaultMime: 'audio/mp4' },
  '.ogg': { category: 'audio', defaultMime: 'audio/ogg' },
  '.webm': { category: 'audio', defaultMime: 'audio/webm' },
};

const MIME_TO_CATEGORY: Record<string, AttachmentCategory> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'text',
  'text/markdown': 'text',
  'text/csv': 'text',
  'application/json': 'text',
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/webp': 'image',
  'audio/mpeg': 'audio',
  'audio/mp3': 'audio',
  'audio/wav': 'audio',
  'audio/x-wav': 'audio',
  'audio/mp4': 'audio',
  'audio/m4a': 'audio',
  'audio/x-m4a': 'audio',
  'audio/ogg': 'audio',
  'audio/webm': 'audio',
};

export interface AttachmentValidationError {
  fileName: string;
  message: string;
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

export function sanitizeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._\- ]/g, '_').trim().slice(0, 120) || 'attachment';
}

export function classifyFile(
  fileName: string,
  mimeType: string
): { category: AttachmentCategory; mimeType: string } | null {
  const ext = getFileExtension(fileName);
  const byExt = EXT_TO_CATEGORY[ext];
  if (byExt) {
    const normalizedMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
    return {
      category: byExt.category,
      mimeType:
        normalizedMime && MIME_TO_CATEGORY[normalizedMime] === byExt.category
          ? normalizedMime
          : byExt.defaultMime,
    };
  }
  const normalizedMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  const byMime = MIME_TO_CATEGORY[normalizedMime];
  if (byMime) {
    return { category: byMime, mimeType: normalizedMime };
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateClientFiles(files: File[]): AttachmentValidationError | null {
  if (files.length > MAX_ATTACHMENTS) {
    return {
      fileName: 'Multiple files',
      message: `You can attach up to ${MAX_ATTACHMENTS} files per analysis.`,
    };
  }

  let totalBytes = 0;
  for (const file of files) {
    const classified = classifyFile(file.name, file.type);
    if (!classified) {
      return {
        fileName: file.name,
        message: `Unsupported file type. Allowed: PDF, DOCX, TXT, MD, CSV, JSON, PNG, JPG, WEBP, MP3, WAV, M4A, OGG, WEBM.`,
      };
    }
    if (file.size === 0) {
      return {
        fileName: file.name,
        message: 'Attached file is empty.',
      };
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        fileName: file.name,
        message: `File exceeds the ${formatFileSize(MAX_FILE_SIZE_BYTES)} per-file limit.`,
      };
    }
    totalBytes += file.size;
  }

  if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
    return {
      fileName: 'Total size',
      message: `Combined attachments exceed the ${formatFileSize(MAX_TOTAL_UPLOAD_BYTES)} total limit.`,
    };
  }

  return null;
}

export interface PreparedAttachmentSummary {
  name: string;
  category: AttachmentCategory;
  mimeType: string;
  sizeBytes: number;
  extractionMethod: 'plain_text' | 'pdf_text' | 'pdf_multimodal' | 'docx_text' | 'multimodal';
  pageCount?: number;
}

function hasExecutableMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  return (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // Windows PE EXE/DLL
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) || // ELF
    (buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa && (buffer[3] === 0xce || buffer[3] === 0xcf)) // Mach-O
  );
}

function matchesBinarySignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    const head = buffer.subarray(0, Math.min(16, buffer.length)).toString('latin1');
    return head.includes('%PDF-');
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06)
    );
  }
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WAVE'
    );
  }
  if (mimeType === 'audio/ogg') {
    return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (mimeType === 'audio/webm') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  return true;
}

export interface PreparedRequestContent {
  combinedRequestText: string;
  mediaAttachments: MediaAttachment[];
  summaries: PreparedAttachmentSummary[];
  truncated?: boolean;
}

/**
 * Extracts text from uploaded PDF/DOCX/text files in memory and prepares
 * transient multimodal payloads for images, audio, and scanned PDFs.
 * Zero files are written to disk and zero file contents are logged.
 */
export async function prepareUploadedAttachments(
  pastedText: string,
  files: File[]
): Promise<PreparedRequestContent> {
  const sections: string[] = [];
  if (pastedText.trim().length > 0) {
    sections.push(pastedText.trim());
  }

  const mediaAttachments: MediaAttachment[] = [];
  const summaries: PreparedAttachmentSummary[] = [];

  for (const file of files) {
    const safeName = sanitizeFileName(file.name);
    const classified = classifyFile(safeName, file.type);
    if (!classified) {
      throw new Error(`Unsupported file type: ${safeName}`);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (hasExecutableMagicBytes(buffer)) {
      throw new Error(`Executable binary disguised as ${safeName} is not allowed.`);
    }
    if (!matchesBinarySignature(buffer, classified.mimeType)) {
      throw new Error(`File contents do not match expected ${classified.mimeType} signature: ${safeName}`);
    }

    if (classified.category === 'text') {
      const text = buffer.toString('utf8').trim();
      if (text.length > 0) {
        sections.push(`[Attached file: ${safeName} | source: plain text]\n${text}`);
      }
      summaries.push({
        name: safeName,
        category: 'text',
        mimeType: classified.mimeType,
        sizeBytes: file.size,
        extractionMethod: 'plain_text',
      });
      continue;
    }

    if (classified.category === 'docx') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value.trim();
      if (text.length > 0) {
        sections.push(`[Attached file: ${safeName} | source: docx text]\n${text}`);
      }
      summaries.push({
        name: safeName,
        category: 'docx',
        mimeType: classified.mimeType,
        sizeBytes: file.size,
        extractionMethod: 'docx_text',
      });
      continue;
    }

    if (classified.category === 'pdf') {
      let extractedText = '';
      let pageCount = 0;
      try {
        const { extractText, getDocumentProxy } = await import('unpdf');
        const pdf = await getDocumentProxy(new Uint8Array(buffer));
        pageCount = pdf.numPages;
        const parsed = await extractText(pdf, { mergePages: false });
        const pages = Array.isArray(parsed.text) ? parsed.text : [String(parsed.text ?? '')];
        extractedText = pages
          .map((pageText, idx) => {
            const clean = pageText.trim();
            return clean ? `--- Page ${idx + 1} ---\n${clean}` : '';
          })
          .filter(Boolean)
          .join('\n\n');
      } catch {
        // Fall through to multimodal PDF attachment if text layer fails
        extractedText = '';
      }

      if (extractedText.length >= 20) {
        sections.push(
          `[Attached PDF: ${safeName} | pages: ${pageCount} | source: pdf text layer]\n${extractedText}`
        );
        summaries.push({
          name: safeName,
          category: 'pdf',
          mimeType: classified.mimeType,
          sizeBytes: file.size,
          extractionMethod: 'pdf_text',
          pageCount,
        });
      } else {
        // Scanned or image-heavy PDF: pass raw PDF transiently to multimodal provider
        sections.push(
          `[Attached PDF: ${safeName} | pages: ${pageCount || 'unknown'} | source: multimodal PDF — verify quotes carefully against visual document]`
        );
        mediaAttachments.push({
          name: safeName,
          mimeType: 'application/pdf',
          base64Data: buffer.toString('base64'),
          sizeBytes: file.size,
          kind: 'pdf',
        });
        summaries.push({
          name: safeName,
          category: 'pdf',
          mimeType: classified.mimeType,
          sizeBytes: file.size,
          extractionMethod: 'pdf_multimodal',
          pageCount: pageCount || undefined,
        });
      }
      continue;
    }

    // Image or audio: pass transiently as inline multimodal attachment
    const kind = classified.category === 'image' ? 'image' : 'audio';
    sections.push(
      `[Attached ${kind}: ${safeName} | mime: ${classified.mimeType} | source: multimodal ${kind} attachment]`
    );
    mediaAttachments.push({
      name: safeName,
      mimeType: classified.mimeType,
      base64Data: buffer.toString('base64'),
      sizeBytes: file.size,
      kind,
    });
    summaries.push({
      name: safeName,
      category: kind,
      mimeType: classified.mimeType,
      sizeBytes: file.size,
      extractionMethod: 'multimodal',
    });
  }

  let combinedRequestText = sections.join('\n\n').trim();
  let truncated = false;
  if (combinedRequestText.length > MAX_REQUEST_CHARS) {
    truncated = true;
    const notice = '\n\n[Notice: Attached text exceeded 20,000 characters and was truncated. Split large files to review omitted pages.]';
    combinedRequestText = `${combinedRequestText.slice(0, MAX_REQUEST_CHARS - notice.length)}${notice}`;
  }

  return {
    combinedRequestText,
    mediaAttachments,
    summaries,
    truncated,
  };
}
