import { createHash, createHmac, createSign } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';

export type StorageProviderId = 'r2' | 's3' | 'firebase';

export interface SignedUploadIntent {
  provider: StorageProviderId;
  objectKey: string;
  uploadUrl: string;
  method: 'PUT';
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export interface HeadObjectResult {
  exists: boolean;
  contentType?: string;
  contentLength?: number;
  etag?: string;
}

export interface StorageAdapter {
  readonly providerId: StorageProviderId;
  isConfigured(): boolean;
  createSignedUploadIntent(input: {
    objectKey: string;
    contentType: string;
    maxBytes: number;
    expiresInSeconds?: number;
  }): Promise<SignedUploadIntent>;
  createSignedDownloadUrl(input: {
    objectKey: string;
    expiresInSeconds?: number;
  }): Promise<{ url: string; expiresAt: string }>;
  headObject(objectKey: string): Promise<HeadObjectResult>;
  deleteObject(objectKey: string): Promise<void>;
}

function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectPath(key: string): string {
  return key.split('/').map(encodeRfc3986).join('/');
}

interface S3Config {
  provider: 'r2' | 's3';
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

function resolveS3Config(): S3Config | null {
  const preferred = (process.env.STORAGE_PROVIDER ?? '').trim().toLowerCase();

  if (preferred === 'r2' || (!preferred && process.env.R2_ACCOUNT_ID && process.env.R2_BUCKET)) {
    const accountId = (process.env.R2_ACCOUNT_ID ?? '').trim();
    const bucket = (process.env.R2_BUCKET ?? '').trim();
    const accessKeyId = (process.env.R2_ACCESS_KEY_ID ?? '').trim();
    const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY ?? '').trim();
    if (accountId && bucket && accessKeyId && secretAccessKey) {
      return {
        provider: 'r2',
        endpoint: (process.env.R2_ENDPOINT ?? `https://${accountId}.r2.cloudflarestorage.com`).replace(/\/+$/, ''),
        region: 'auto',
        bucket,
        accessKeyId,
        secretAccessKey,
      };
    }
  }

  const bucket = (process.env.S3_BUCKET ?? '').trim();
  const region = (process.env.S3_REGION ?? 'us-east-1').trim();
  const accessKeyId = (process.env.S3_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY ?? '').trim();
  const endpoint = (process.env.S3_ENDPOINT ?? `https://s3.${region}.amazonaws.com`).replace(/\/+$/, '');
  if (bucket && accessKeyId && secretAccessKey) {
    return { provider: 's3', endpoint, region, bucket, accessKeyId, secretAccessKey };
  }

  return null;
}

function presignS3Url(
  config: S3Config,
  method: 'PUT' | 'GET' | 'HEAD' | 'DELETE',
  objectKey: string,
  expiresInSeconds: number,
  extraSignedHeaders: Record<string, string> = {}
): string {
  const baseUrl = new URL(config.endpoint);
  const host = baseUrl.host;
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodeObjectPath(objectKey)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;

  const headersToSign: Record<string, string> = { host };
  for (const [k, v] of Object.entries(extraSignedHeaders)) {
    headersToSign[k.toLowerCase()] = v.trim();
  }
  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${config.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(Math.max(60, Math.min(3600, expiresInSeconds))),
    'X-Amz-SignedHeaders': signedHeaders,
  });

  const sortedQuery = Array.from(queryParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    sortedQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  return `${baseUrl.protocol}//${host}${canonicalUri}?${sortedQuery}&X-Amz-Signature=${signature}`;
}

export class S3CompatibleStorageAdapter implements StorageAdapter {
  public readonly providerId: StorageProviderId;

  constructor(private readonly config: S3Config) {
    this.providerId = config.provider;
  }

  public isConfigured(): boolean {
    return true;
  }

  public async createSignedUploadIntent(input: {
    objectKey: string;
    contentType: string;
    maxBytes: number;
    expiresInSeconds?: number;
  }): Promise<SignedUploadIntent> {
    const expires = input.expiresInSeconds ?? 600;
    const uploadUrl = presignS3Url(this.config, 'PUT', input.objectKey, expires, {
      'content-type': input.contentType,
    });
    return {
      provider: this.providerId,
      objectKey: input.objectKey,
      uploadUrl,
      method: 'PUT',
      requiredHeaders: { 'Content-Type': input.contentType },
      expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
    };
  }

  public async createSignedDownloadUrl(input: {
    objectKey: string;
    expiresInSeconds?: number;
  }): Promise<{ url: string; expiresAt: string }> {
    const expires = input.expiresInSeconds ?? 300;
    const url = presignS3Url(this.config, 'GET', input.objectKey, expires);
    return { url, expiresAt: new Date(Date.now() + expires * 1000).toISOString() };
  }

  public async headObject(objectKey: string): Promise<HeadObjectResult> {
    const url = presignS3Url(this.config, 'HEAD', objectKey, 120);
    const res = await fetch(url, { method: 'HEAD' });
    if (res.status === 404) return { exists: false };
    if (!res.ok) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Failed to verify uploaded asset in object storage.',
        status: 503,
        retryable: true,
      });
    }
    const len = Number(res.headers.get('content-length') ?? '');
    return {
      exists: true,
      contentType: res.headers.get('content-type') ?? undefined,
      contentLength: Number.isFinite(len) ? len : undefined,
      etag: res.headers.get('etag')?.replace(/"/g, '') ?? undefined,
    };
  }

  public async deleteObject(objectKey: string): Promise<void> {
    const url = presignS3Url(this.config, 'DELETE', objectKey, 120);
    const res = await fetch(url, { method: 'DELETE' });
    if (res.ok || res.status === 404) return;
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to delete asset object from storage.',
      status: 503,
      retryable: true,
    });
  }
}

interface FirebaseStorageConfig {
  bucket: string;
  clientEmail: string;
  privateKey: string;
}

function resolveFirebaseStorageConfig(): FirebaseStorageConfig | null {
  const bucket = (process.env.FIREBASE_STORAGE_BUCKET ?? '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL ?? '').trim();
  const rawKey = (process.env.FIREBASE_PRIVATE_KEY ?? '').trim();
  if (!bucket || !clientEmail || !rawKey) return null;
  return { bucket, clientEmail, privateKey: rawKey.replace(/\\n/g, '\n') };
}

function gcsV4SignUrl(
  config: FirebaseStorageConfig,
  method: 'PUT' | 'GET' | 'HEAD' | 'DELETE',
  objectKey: string,
  expiresInSeconds: number,
  extraHeaders: Record<string, string> = {}
): string {
  const host = 'storage.googleapis.com';
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodeObjectPath(objectKey)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/auto/storage/goog4_request`;

  const headersToSign: Record<string, string> = { host };
  for (const [k, v] of Object.entries(extraHeaders)) {
    headersToSign[k.toLowerCase()] = v.trim();
  }
  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const queryParams = new URLSearchParams({
    'X-Goog-Algorithm': 'GOOG4-RSA-SHA256',
    'X-Goog-Credential': `${config.clientEmail}/${credentialScope}`,
    'X-Goog-Date': amzDate,
    'X-Goog-Expires': String(Math.max(60, Math.min(3600, expiresInSeconds))),
    'X-Goog-SignedHeaders': signedHeaders,
  });
  const sortedQuery = Array.from(queryParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    sortedQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'GOOG4-RSA-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signer = createSign('RSA-SHA256');
  signer.update(stringToSign);
  signer.end();
  const signature = signer.sign(config.privateKey, 'hex');

  return `https://${host}${canonicalUri}?${sortedQuery}&X-Goog-Signature=${signature}`;
}

export class FirebaseStorageAdapter implements StorageAdapter {
  public readonly providerId: StorageProviderId = 'firebase';

  constructor(private readonly config: FirebaseStorageConfig) {}

  public isConfigured(): boolean {
    return true;
  }

  public async createSignedUploadIntent(input: {
    objectKey: string;
    contentType: string;
    maxBytes: number;
    expiresInSeconds?: number;
  }): Promise<SignedUploadIntent> {
    const expires = input.expiresInSeconds ?? 600;
    return {
      provider: 'firebase',
      objectKey: input.objectKey,
      uploadUrl: gcsV4SignUrl(this.config, 'PUT', input.objectKey, expires, {
        'content-type': input.contentType,
      }),
      method: 'PUT',
      requiredHeaders: { 'Content-Type': input.contentType },
      expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
    };
  }

  public async createSignedDownloadUrl(input: {
    objectKey: string;
    expiresInSeconds?: number;
  }): Promise<{ url: string; expiresAt: string }> {
    const expires = input.expiresInSeconds ?? 300;
    return {
      url: gcsV4SignUrl(this.config, 'GET', input.objectKey, expires),
      expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
    };
  }

  public async headObject(objectKey: string): Promise<HeadObjectResult> {
    const url = gcsV4SignUrl(this.config, 'HEAD', objectKey, 120);
    const res = await fetch(url, { method: 'HEAD' });
    if (res.status === 404) return { exists: false };
    if (!res.ok) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Failed to verify uploaded asset in Firebase Storage.',
        status: 503,
        retryable: true,
      });
    }
    const len = Number(res.headers.get('content-length') ?? '');
    return {
      exists: true,
      contentType: res.headers.get('content-type') ?? undefined,
      contentLength: Number.isFinite(len) ? len : undefined,
      etag: res.headers.get('etag')?.replace(/"/g, '') ?? undefined,
    };
  }

  public async deleteObject(objectKey: string): Promise<void> {
    const url = gcsV4SignUrl(this.config, 'DELETE', objectKey, 120);
    const res = await fetch(url, { method: 'DELETE' });
    if (res.ok || res.status === 404) return;
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to delete asset object from Firebase Storage.',
      status: 503,
      retryable: true,
    });
  }
}

export function resolveConfiguredStorageAdapter(): StorageAdapter | null {
  const s3Config = resolveS3Config();
  if (s3Config) return new S3CompatibleStorageAdapter(s3Config);

  const fbConfig = resolveFirebaseStorageConfig();
  if (fbConfig) return new FirebaseStorageAdapter(fbConfig);

  return null;
}

export function getStorageConfigurationStatus(): {
  configured: boolean;
  provider: StorageProviderId | null;
} {
  const adapter = resolveConfiguredStorageAdapter();
  return {
    configured: adapter !== null,
    provider: adapter?.providerId ?? null,
  };
}
