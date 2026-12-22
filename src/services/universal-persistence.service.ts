import { randomUUID } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import {
  resolveConfiguredStorageAdapter,
  type StorageAdapter,
} from '@/lib/storage/adapter';
import {
  generateSafeObjectKey,
  isSupportedMimeType,
  resolveMaxUploadBytes,
  sanitizeDisplayFilename,
  validateAssetContentBytes,
} from '@/lib/storage/media-validator';
import type {
  PersistentProjectAsset,
  UniversalAnalysisRecord,
} from '@/lib/schemas/universal-v21';

export interface UniversalPersistenceRepo {
  upsertAsset(asset: PersistentProjectAsset): Promise<void>;
  findAssetById(assetId: string): Promise<PersistentProjectAsset | null>;
  listAssetsByProject(projectId: string, workspaceId?: string | null): Promise<PersistentProjectAsset[]>;
  findAssetByChecksum(
    projectId: string,
    checksum: string
  ): Promise<PersistentProjectAsset | null>;
  saveAnalysis(record: UniversalAnalysisRecord): Promise<void>;
  findLatestAnalysis(projectId: string): Promise<UniversalAnalysisRecord | null>;
  findAnalysisBySourceHash(
    projectId: string,
    sourceSha256: string,
    promptVersion?: string
  ): Promise<UniversalAnalysisRecord | null>;
}

export class MongoUniversalRepo implements UniversalPersistenceRepo {
  public async upsertAsset(asset: PersistentProjectAsset): Promise<void> {
    const db = await getMongoDb();
    await db
      .collection<PersistentProjectAsset>('project_assets')
      .replaceOne({ id: asset.id }, asset, { upsert: true });
  }

  public async findAssetById(assetId: string): Promise<PersistentProjectAsset | null> {
    const db = await getMongoDb();
    const doc = await db
      .collection<PersistentProjectAsset>('project_assets')
      .findOne({ id: assetId }, { projection: { _id: 0 } });
    return doc ?? null;
  }

  public async listAssetsByProject(
    projectId: string,
    workspaceId?: string | null
  ): Promise<PersistentProjectAsset[]> {
    const db = await getMongoDb();
    return db
      .collection<PersistentProjectAsset>('project_assets')
      .find(
        {
          project_id: projectId,
          deleted_at: null,
          ...(workspaceId ? { workspace_id: workspaceId } : {}),
        },
        { projection: { _id: 0 } }
      )
      .sort({ created_at: -1 })
      .toArray();
  }

  public async findAssetByChecksum(
    projectId: string,
    checksum: string
  ): Promise<PersistentProjectAsset | null> {
    const db = await getMongoDb();
    const doc = await db
      .collection<PersistentProjectAsset>('project_assets')
      .findOne(
        { project_id: projectId, checksum_sha256: checksum, deleted_at: null, upload_status: 'uploaded' },
        { projection: { _id: 0 } }
      );
    return doc ?? null;
  }

  public async saveAnalysis(record: UniversalAnalysisRecord): Promise<void> {
    const db = await getMongoDb();
    await db
      .collection<UniversalAnalysisRecord>('universal_analyses')
      .replaceOne({ id: record.id }, record, { upsert: true });
  }

  public async findLatestAnalysis(projectId: string): Promise<UniversalAnalysisRecord | null> {
    const db = await getMongoDb();
    const doc = await db
      .collection<UniversalAnalysisRecord>('universal_analyses')
      .find({ project_id: projectId }, { projection: { _id: 0 } })
      .sort({ analysis_revision: -1 })
      .limit(1)
      .next();
    return doc ?? null;
  }

  public async findAnalysisBySourceHash(
    projectId: string,
    sourceSha256: string,
    promptVersion?: string
  ): Promise<UniversalAnalysisRecord | null> {
    const db = await getMongoDb();
    const filter: Record<string, unknown> = {
      project_id: projectId,
      source_sha256: sourceSha256,
      status: 'completed',
      analysis_mode: 'llm',
    };
    if (promptVersion) {
      filter.prompt_version = promptVersion;
    }
    const doc = await db
      .collection<UniversalAnalysisRecord>('universal_analyses')
      .find(filter, { projection: { _id: 0 } })
      .sort({ analysis_revision: -1 })
      .limit(1)
      .next();
    return doc ?? null;
  }
}

const globalForUniversal = globalThis as unknown as {
  __briefreadyUniversalAssetsV21?: Map<string, PersistentProjectAsset>;
  __briefreadyUniversalAnalysesV21?: Map<string, UniversalAnalysisRecord>;
};

export class InMemoryUniversalRepo implements UniversalPersistenceRepo {
  private readonly assets: Map<string, PersistentProjectAsset>;
  private readonly analyses: Map<string, UniversalAnalysisRecord>;

  constructor(isolated = false) {
    if (isolated) {
      this.assets = new Map();
      this.analyses = new Map();
    } else {
      if (!globalForUniversal.__briefreadyUniversalAssetsV21) {
        globalForUniversal.__briefreadyUniversalAssetsV21 = new Map();
      }
      if (!globalForUniversal.__briefreadyUniversalAnalysesV21) {
        globalForUniversal.__briefreadyUniversalAnalysesV21 = new Map();
      }
      this.assets = globalForUniversal.__briefreadyUniversalAssetsV21;
      this.analyses = globalForUniversal.__briefreadyUniversalAnalysesV21;
    }
  }

  public async upsertAsset(asset: PersistentProjectAsset): Promise<void> {
    this.assets.set(asset.id, structuredClone(asset));
  }

  public async findAssetById(assetId: string): Promise<PersistentProjectAsset | null> {
    const found = this.assets.get(assetId);
    return found ? structuredClone(found) : null;
  }

  public async listAssetsByProject(
    projectId: string,
    workspaceId?: string | null
  ): Promise<PersistentProjectAsset[]> {
    return Array.from(this.assets.values())
      .filter(
        (a) =>
          a.project_id === projectId &&
          !a.deleted_at &&
          (!workspaceId || a.workspace_id === workspaceId)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((a) => structuredClone(a));
  }

  public async findAssetByChecksum(
    projectId: string,
    checksum: string
  ): Promise<PersistentProjectAsset | null> {
    for (const a of this.assets.values()) {
      if (
        a.project_id === projectId &&
        a.checksum_sha256 === checksum &&
        !a.deleted_at &&
        a.upload_status === 'uploaded'
      ) {
        return structuredClone(a);
      }
    }
    return null;
  }

  public async saveAnalysis(record: UniversalAnalysisRecord): Promise<void> {
    this.analyses.set(record.id, structuredClone(record));
  }

  public async findLatestAnalysis(projectId: string): Promise<UniversalAnalysisRecord | null> {
    const list = Array.from(this.analyses.values())
      .filter((r) => r.project_id === projectId)
      .sort((a, b) => b.analysis_revision - a.analysis_revision);
    return list[0] ? structuredClone(list[0]) : null;
  }

  public async findAnalysisBySourceHash(
    projectId: string,
    sourceSha256: string,
    promptVersion?: string
  ): Promise<UniversalAnalysisRecord | null> {
    const list = Array.from(this.analyses.values())
      .filter(
        (r) =>
          r.project_id === projectId &&
          r.source_sha256 === sourceSha256 &&
          r.status === 'completed' &&
          r.analysis_mode === 'llm' &&
          (!promptVersion || r.prompt_version === promptVersion)
      )
      .sort((a, b) => b.analysis_revision - a.analysis_revision);
    return list[0] ? structuredClone(list[0]) : null;
  }
}

export class UniversalAssetService {
  constructor(
    private readonly repo: UniversalPersistenceRepo,
    private readonly storage: StorageAdapter | null
  ) {}

  private requireStorage(): StorageAdapter {
    if (!this.storage || !this.storage.isConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message:
          'Object storage is not configured on this server. Configure R2_*, S3_*, or FIREBASE_STORAGE_BUCKET env vars for permanent binary uploads.',
        status: 503,
        retryable: false,
      });
    }
    return this.storage;
  }

  public async createUploadIntent(input: {
    projectId: string;
    workspaceId?: string | null;
    ownerId?: string | null;
    filename: string;
    contentType: string;
    fileSize: number;
    checksumSha256?: string;
    assetCategory?: string;
    workstreamId?: string | null;
    deliverableId?: string | null;
    description?: string;
    origin?: 'client_provided' | 'freelancer_created';
    expiresInSeconds?: number;
  }) {
    const storage = this.requireStorage();
    const mime = input.contentType.trim().toLowerCase();
    if (!isSupportedMimeType(mime)) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: `Unsupported or unsafe file type "${input.contentType}".`,
        status: 400,
        retryable: false,
      });
    }

    const maxBytes = resolveMaxUploadBytes(mime);
    if (input.fileSize <= 0 || input.fileSize > maxBytes) {
      throw new BriefReadyError({
        code: 'REQUEST_TOO_LARGE',
        message: `File size ${input.fileSize} exceeds allowed limit of ${maxBytes} bytes for ${mime}.`,
        status: 413,
        retryable: false,
      });
    }

    const duplicate = input.checksumSha256
      ? await this.repo.findAssetByChecksum(input.projectId, input.checksumSha256)
      : null;

    const existingList = await this.repo.listAssetsByProject(input.projectId, input.workspaceId);
    const safeName = sanitizeDisplayFilename(input.filename);
    const sameNameCount = existingList.filter((a) => a.original_filename === safeName).length;
    const objectKey = generateSafeObjectKey(input.projectId, mime);

    const intent = await storage.createSignedUploadIntent({
      objectKey,
      contentType: mime,
      maxBytes,
      expiresInSeconds: input.expiresInSeconds ?? 600,
    });

    const now = new Date().toISOString();
    const asset: PersistentProjectAsset = {
      id: `asset_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      project_id: input.projectId,
      workspace_id: input.workspaceId ?? null,
      owner_id: input.ownerId ?? null,
      original_filename: safeName,
      object_key: objectKey,
      storage_provider: storage.providerId,
      content_type: mime,
      file_size: input.fileSize,
      checksum_sha256: input.checksumSha256 ?? null,
      asset_category: input.assetCategory ?? 'reference',
      workstream_id: input.workstreamId ?? null,
      deliverable_id: input.deliverableId ?? null,
      description: input.description ?? '',
      version: sameNameCount + 1,
      origin: input.origin ?? 'client_provided',
      upload_status: 'pending',
      analysis_status: 'uploaded',
      analysis_error: null,
      intent_expires_at: intent.expiresAt,
      duplicate_of_asset_id: duplicate?.id ?? null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };

    await this.repo.upsertAsset(asset);
    return { asset, upload: intent, duplicate_detected: Boolean(duplicate) };
  }

  public async completeUpload(input: {
    assetId: string;
    projectId: string;
    workspaceId?: string | null;
    ownerId?: string | null;
    checksumSha256?: string;
    headerSampleBase64?: string;
    nowMs?: number;
  }): Promise<PersistentProjectAsset> {
    const storage = this.requireStorage();
    const asset = await this.repo.findAssetById(input.assetId);
    if (!asset || asset.deleted_at) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Upload intent not found.',
        status: 404,
        retryable: false,
      });
    }
    if (asset.project_id !== input.projectId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Cross-project upload completion is forbidden.',
        status: 403,
        retryable: false,
      });
    }
    if (asset.owner_id && input.ownerId && asset.owner_id !== input.ownerId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Only the asset owner can finalize this upload.',
        status: 403,
        retryable: false,
      });
    }

    const nowMs = input.nowMs ?? Date.now();
    if (asset.intent_expires_at && nowMs > Date.parse(asset.intent_expires_at)) {
      const expired: PersistentProjectAsset = {
        ...asset,
        upload_status: 'failed',
        analysis_status: 'skipped',
        analysis_error: 'Signed upload intent expired before completion.',
        updated_at: new Date(nowMs).toISOString(),
      };
      await this.repo.upsertAsset(expired);
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Signed upload URL has expired. Request a new upload intent.',
        status: 410,
        retryable: false,
      });
    }

    const head = await storage.headObject(asset.object_key);
    if (!head.exists) {
      const failed: PersistentProjectAsset = {
        ...asset,
        upload_status: 'failed',
        analysis_status: 'skipped',
        analysis_error: 'Uploaded object was not found in storage.',
        updated_at: new Date(nowMs).toISOString(),
      };
      await this.repo.upsertAsset(failed);
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Uploaded object not found in storage. Upload may have failed.',
        status: 400,
        retryable: false,
      });
    }

    if (input.headerSampleBase64 && isSupportedMimeType(asset.content_type)) {
      const sample = Buffer.from(input.headerSampleBase64, 'base64');
      const check = validateAssetContentBytes(sample, asset.content_type);
      if (!check.valid) {
        await storage.deleteObject(asset.object_key).catch(() => {});
        const rejected: PersistentProjectAsset = {
          ...asset,
          upload_status: 'failed',
          analysis_status: 'skipped',
          analysis_error: check.reason ?? 'Content signature validation failed.',
          deleted_at: new Date(nowMs).toISOString(),
          updated_at: new Date(nowMs).toISOString(),
        };
        await this.repo.upsertAsset(rejected);
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: check.reason ?? 'Uploaded file content does not match declared type.',
          status: 400,
          retryable: false,
        });
      }
    }

    const checksum = input.checksumSha256 ?? asset.checksum_sha256 ?? null;
    const duplicate = checksum
      ? await this.repo.findAssetByChecksum(asset.project_id, checksum)
      : null;

    const completed: PersistentProjectAsset = {
      ...asset,
      file_size: head.contentLength ?? asset.file_size,
      checksum_sha256: checksum,
      duplicate_of_asset_id:
        duplicate && duplicate.id !== asset.id ? duplicate.id : asset.duplicate_of_asset_id ?? null,
      upload_status: 'uploaded',
      // Honest state: uploaded binary has NOT yet been content-analyzed!
      analysis_status: 'pending_analysis',
      analysis_error: null,
      updated_at: new Date(nowMs).toISOString(),
    };
    await this.repo.upsertAsset(completed);
    return completed;
  }

  public async findAssetOwnerWorkspaceId(assetId: string): Promise<string | null> {
    const asset = await this.repo.findAssetById(assetId);
    return asset?.workspace_id ?? null;
  }

  public async listProjectAssets(
    projectId: string,
    workspaceId?: string | null
  ): Promise<PersistentProjectAsset[]> {
    return this.repo.listAssetsByProject(projectId, workspaceId);
  }

  public async getAssetWithSignedUrl(input: {
    assetId: string;
    projectId?: string | null;
    ownerId?: string | null;
    workspaceId?: string | null;
  }): Promise<{ asset: PersistentProjectAsset; download_url: string; expires_at: string }> {
    const asset = await this.repo.findAssetById(input.assetId);
    if (!asset || asset.deleted_at) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Asset not found.',
        status: 404,
        retryable: false,
      });
    }
    if (input.projectId && asset.project_id !== input.projectId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Cross-project asset access is forbidden.',
        status: 403,
        retryable: false,
      });
    }
    if (input.workspaceId && asset.workspace_id && asset.workspace_id !== input.workspaceId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Cross-workspace asset access is forbidden.',
        status: 403,
        retryable: false,
      });
    }
    if (asset.owner_id && input.ownerId && asset.owner_id !== input.ownerId && !input.workspaceId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Unauthorized asset access.',
        status: 403,
        retryable: false,
      });
    }

    const storage = this.requireStorage();
    const signed = await storage.createSignedDownloadUrl({
      objectKey: asset.object_key,
      expiresInSeconds: 300,
    });
    return { asset, download_url: signed.url, expires_at: signed.expiresAt };
  }

  public async deleteAsset(input: {
    assetId: string;
    projectId?: string | null;
    ownerId?: string | null;
  }): Promise<PersistentProjectAsset> {
    const asset = await this.repo.findAssetById(input.assetId);
    if (!asset || asset.deleted_at) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Asset not found.',
        status: 404,
        retryable: false,
      });
    }
    if (input.projectId && asset.project_id !== input.projectId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Cross-project asset deletion is forbidden.',
        status: 403,
        retryable: false,
      });
    }
    if (asset.owner_id && input.ownerId && asset.owner_id !== input.ownerId) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Unauthorized asset deletion.',
        status: 403,
        retryable: false,
      });
    }

    const storage = this.requireStorage();
    await storage.deleteObject(asset.object_key);
    const now = new Date().toISOString();
    const deleted: PersistentProjectAsset = {
      ...asset,
      upload_status: 'deleted',
      deleted_at: now,
      updated_at: now,
    };
    await this.repo.upsertAsset(deleted);
    return deleted;
  }

  public async markAssetAnalysisState(
    assetId: string,
    status: PersistentProjectAsset['analysis_status'],
    error?: string | null
  ): Promise<PersistentProjectAsset> {
    const asset = await this.repo.findAssetById(assetId);
    if (!asset || asset.deleted_at) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Asset not found.',
        status: 404,
        retryable: false,
      });
    }
    const updated: PersistentProjectAsset = {
      ...asset,
      analysis_status: status,
      analysis_error: error ?? null,
      updated_at: new Date().toISOString(),
    };
    await this.repo.upsertAsset(updated);
    return updated;
  }
}

export function getUniversalPersistenceRepo(): UniversalPersistenceRepo {
  return isMongoConfigured() ? new MongoUniversalRepo() : new InMemoryUniversalRepo(false);
}

export function getUniversalAssetService(): UniversalAssetService {
  return new UniversalAssetService(
    getUniversalPersistenceRepo(),
    resolveConfiguredStorageAdapter()
  );
}
