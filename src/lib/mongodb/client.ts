import { createHash } from 'node:crypto';
import { MongoClient, type Db } from 'mongodb';
import { BriefReadyError } from '@/lib/ai/types';

const globalForMongo = globalThis as unknown as {
  __briefreadyMongoClientPromise?: Promise<MongoClient>;
  __briefreadyMongoUriHash?: string;
};

function resolveMongoUri(): string | null {
  const uri = (process.env.MONGODB_URI ?? '').trim();
  return uri.length > 0 ? uri : null;
}

export function computeCacheKeyHash(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}

export function isMongoConfigured(): boolean {
  return resolveMongoUri() !== null;
}

export function resolveMongoDbName(): string {
  const dbName = (process.env.MONGODB_DB_NAME ?? 'briefready').trim();
  return dbName.length > 0 ? dbName : 'briefready';
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = resolveMongoUri();
  if (!uri) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Brief storage is not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  // Full SHA-256 hash avoids truncated-prefix collisions across connection strings.
  const uriKey = computeCacheKeyHash(uri);
  if (
    globalForMongo.__briefreadyMongoClientPromise &&
    globalForMongo.__briefreadyMongoUriHash === uriKey
  ) {
    return globalForMongo.__briefreadyMongoClientPromise;
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 3000,
    connectTimeoutMS: 3000,
    socketTimeoutMS: 10_000,
    maxPoolSize: 10,
    minPoolSize: 0,
    retryWrites: true,
    retryReads: true,
  });

  const promise = client.connect().catch((error: unknown) => {
    if (globalForMongo.__briefreadyMongoClientPromise === promise) {
      globalForMongo.__briefreadyMongoClientPromise = undefined;
      globalForMongo.__briefreadyMongoUriHash = undefined;
    }
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message:
        error instanceof Error
          ? 'Could not connect to brief storage. Please try again shortly.'
          : 'Brief storage is temporarily unavailable.',
      status: 503,
      retryable: true,
    });
  });

  globalForMongo.__briefreadyMongoClientPromise = promise;
  globalForMongo.__briefreadyMongoUriHash = uriKey;
  return promise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(resolveMongoDbName());
}

/**
 * Lightweight readiness ping for diagnostics. Never returns URIs or upstream messages.
 */
export async function pingMongo(timeoutMs = 2_000): Promise<{ ok: boolean; latency_ms: number }> {
  if (!isMongoConfigured()) return { ok: false, latency_ms: 0 };
  const started = Date.now();
  try {
    const db = await Promise.race([
      getMongoDb(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('MONGO_PING_TIMEOUT')), timeoutMs)
      ),
    ]);
    await Promise.race([
      db.command({ ping: 1 }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('MONGO_PING_TIMEOUT')), timeoutMs)
      ),
    ]);
    return { ok: true, latency_ms: Math.max(0, Date.now() - started) };
  } catch {
    return { ok: false, latency_ms: Math.max(0, Date.now() - started) };
  }
}

export function isMongoDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  return (error as { code?: unknown }).code === 11000;
}
