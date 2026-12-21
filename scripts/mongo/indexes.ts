import { pathToFileURL } from 'node:url';
import { MongoClient, type Db, type Document } from 'mongodb';

interface CollectionSpec {
  name: string;
  validator: Document;
}

const COLLECTION_SPECS: readonly CollectionSpec[] = [
  {
    name: 'briefs',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['workspace_id', 'brief_id', 'created_by_supabase_user_id', 'created_at', 'updated_at'],
        properties: {
          workspace_id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          creation_request_id: { bsonType: ['string', 'null'] },
          created_by_supabase_user_id: { bsonType: 'string', minLength: 1 },
          title: { bsonType: 'string' },
          status: { bsonType: 'string' },
          last_applied_change_order_id: { bsonType: ['string', 'null'] },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
  },
  {
    name: 'baseline_snapshots',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['workspace_id', 'brief_id', 'snapshot_id', 'version', 'created_at'],
        properties: {
          workspace_id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          snapshot_id: { bsonType: 'string', minLength: 1 },
          version: { bsonType: 'int', minimum: 1 },
          created_at: { bsonType: 'date' },
        },
      },
    },
  },
  {
    name: 'change_orders',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: [
          'change_order_id',
          'workspace_id',
          'brief_id',
          'baseline_version',
          'status',
          'created_by',
          'created_at',
          'updated_at',
        ],
        properties: {
          change_order_id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          baseline_version: { bsonType: 'int', minimum: 1 },
          creation_request_id: { bsonType: ['string', 'null'] },
          baseline_snapshot_id: { bsonType: ['string', 'null'] },
          sequence: { bsonType: ['int', 'null'] },
          store_raw_request: { bsonType: 'bool' },
          followup_input_raw: { bsonType: ['string', 'null'] },
          followup_input_sha256: { bsonType: 'string' },
          status: { bsonType: 'string', enum: ['draft', 'applied', 'rejected'] },
          applied_brief_version: { bsonType: ['int', 'null'] },
          diff_summary: { bsonType: 'object' },
          changes: { bsonType: 'array' },
          created_by: { bsonType: 'string', minLength: 1 },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
  },
  {
    name: 'decision_gate_events',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: [
          'event_id',
          'workspace_id',
          'stage',
          'decision',
          'input_sha256',
          'actor_user_id',
          'created_at',
        ],
        properties: {
          event_id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: ['string', 'null'] },
          change_order_id: { bsonType: ['string', 'null'] },
          stage: {
            bsonType: 'string',
            enum: ['intake_gate', 'extraction_verify', 'change_order_gate', 'baseline_lock'],
          },
          decision: {
            bsonType: 'string',
            enum: ['allow', 'clarify', 'block', 'quarantine'],
          },
          reason_codes: { bsonType: 'array' },
          model_id: { bsonType: 'string' },
          input_sha256: { bsonType: 'string' },
          metrics: { bsonType: 'object' },
          actor_user_id: { bsonType: 'string', minLength: 1 },
          created_at: { bsonType: 'date' },
          raw_request: { not: {} },
          original_request: { not: {} },
          followup_input_raw: { not: {} },
          source_text: { not: {} },
        },
      },
    },
  },
];

async function ensureCollectionValidator(db: Db, spec: CollectionSpec): Promise<void> {
  const existing = await db.listCollections({ name: spec.name }, { nameOnly: true }).toArray();

  if (existing.length === 0) {
    await db.createCollection(spec.name, {
      validator: spec.validator,
      validationLevel: 'moderate',
      validationAction: 'error',
    });
    return;
  }

  await db.command({
    collMod: spec.name,
    validator: spec.validator,
    validationLevel: 'moderate',
    validationAction: 'error',
  });
}

export async function ensureMongoIndexesAndValidators(db: Db): Promise<void> {
  for (const spec of COLLECTION_SPECS) {
    await ensureCollectionValidator(db, spec);
  }

  await db.collection('briefs').createIndexes([
    { key: { workspace_id: 1, updated_at: -1 }, name: 'briefs_workspace_updated_at_idx' },
    { key: { workspace_id: 1, brief_id: 1 }, name: 'briefs_workspace_brief_id_uniq', unique: true },
    {
      key: { workspace_id: 1, creation_request_id: 1 },
      name: 'briefs_workspace_creation_request_id_uniq',
      unique: true,
      partialFilterExpression: { creation_request_id: { $type: 'string' } },
    },
    {
      key: { created_by_supabase_user_id: 1, created_at: -1 },
      name: 'briefs_creator_created_at_idx',
    },
  ]);

  await db.collection('baseline_snapshots').createIndexes([
    {
      key: { workspace_id: 1, brief_id: 1, version: 1 },
      name: 'baseline_snapshots_brief_version_uniq',
      unique: true,
    },
    {
      key: { workspace_id: 1, snapshot_id: 1 },
      name: 'baseline_snapshots_workspace_snapshot_id_uniq',
      unique: true,
    },
  ]);

  await db.collection('change_orders').createIndexes([
    {
      key: { workspace_id: 1, brief_id: 1, created_at: -1 },
      name: 'change_orders_brief_created_at_idx',
    },
    {
      key: { workspace_id: 1, brief_id: 1, baseline_version: 1, created_at: -1 },
      name: 'change_orders_baseline_version_idx',
    },
    {
      key: { workspace_id: 1, brief_id: 1, creation_request_id: 1 },
      name: 'change_orders_brief_creation_request_id_uniq',
      unique: true,
      partialFilterExpression: { creation_request_id: { $type: 'string' } },
    },
    {
      key: { workspace_id: 1, change_order_id: 1 },
      name: 'change_orders_workspace_change_order_id_uniq',
      unique: true,
    },
  ]);

  await db.collection('decision_gate_events').createIndexes([
    { key: { workspace_id: 1, event_id: 1 }, name: 'decision_gate_events_event_id_uniq', unique: true },
    { key: { workspace_id: 1, brief_id: 1, created_at: -1 }, name: 'decision_gate_events_brief_created_at_idx' },
    { key: { workspace_id: 1, stage: 1, created_at: -1 }, name: 'decision_gate_events_stage_created_at_idx' },
  ]);
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME ?? 'briefready';

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    await ensureMongoIndexesAndValidators(client.db(dbName));
    console.log(`Ensured MongoDB indexes and validators on database "${dbName}".`);
  } finally {
    await client.close();
  }
}

const isDirectRun =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main().catch((error: unknown) => {
    console.error('Failed to ensure MongoDB indexes and validators:', error);
    process.exitCode = 1;
  });
}
