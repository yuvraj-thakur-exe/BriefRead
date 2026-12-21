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

  const uriKey = `${uri.length}:${uri.slice(0, 18)}`;
  if (
    globalForMongo.__briefreadyMongoClientPromise &&
    globalForMongo.__briefreadyMongoUriHash === uriKey
  ) {
    return globalForMongo.__briefreadyMongoClientPromise;
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 3000,
    connectTimeoutMS: 3000,
    maxPoolSize: 10,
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
