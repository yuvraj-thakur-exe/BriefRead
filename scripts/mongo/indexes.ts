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
            enum: [
              'intake_gate',
              'extraction_verify',
              'claim_entailment_audit',
              'change_order_gate',
              'prompt_boundary_audit',
              'universal_analysis_gate',
              'baseline_lock',
            ],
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
  {
    name: 'requirement_decisions',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'related_requirement_id', 'kind', 'status', 'source_sha256'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: ['string', 'null'] },
          related_requirement_id: { bsonType: 'string', minLength: 1 },
          kind: { bsonType: 'string', enum: ['conflict', 'missing_decision', 'unclear_requirement'] },
          status: {
            bsonType: 'string',
            enum: ['pending', 'answered', 'approved', 'rejected', 'deferred', 'needs_clarification'],
          },
          source_sha256: { bsonType: 'string', minLength: 64 },
        },
      },
    },
  },
  {
    name: 'requirement_approvals',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'requirement_id', 'origin', 'status'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          requirement_id: { bsonType: 'string', minLength: 1 },
          origin: { bsonType: 'string', enum: ['extracted', 'user_added'] },
          status: { bsonType: 'string', enum: ['approved', 'unresolved', 'rejected', 'deferred'] },
        },
      },
    },
  },
  {
    name: 'user_added_requirements',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'description', 'origin'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          description: { bsonType: 'string', minLength: 1 },
          origin: { bsonType: 'string', enum: ['user_added'] },
        },
      },
    },
  },
  {
    name: 'prompt_generations',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'mode', 'provider', 'model', 'status'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          mode: { bsonType: 'string', minLength: 1 },
          provider: { bsonType: 'string', minLength: 1 },
          model: { bsonType: 'string', minLength: 1 },
          status: { bsonType: 'string', enum: ['completed', 'failed'] },
        },
      },
    },
  },
  {
    name: 'prompt_versions',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'generation_id', 'version_number', 'source_sha256', 'full_markdown'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          generation_id: { bsonType: 'string', minLength: 1 },
          version_number: { bsonType: 'int', minimum: 1 },
          source_sha256: { bsonType: 'string', minLength: 64 },
          full_markdown: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'prompt_validation_results',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'prompt_version_id', 'status', 'score_pct'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          prompt_version_id: { bsonType: 'string', minLength: 1 },
          status: { bsonType: 'string', enum: ['passed', 'warning', 'failed'] },
          score_pct: { bsonType: 'int', minimum: 0, maximum: 100 },
        },
      },
    },
  },
  {
    name: 'decision_audit_events',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'brief_id', 'event_type', 'target_id', 'timestamp'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          brief_id: { bsonType: 'string', minLength: 1 },
          event_type: { bsonType: 'string', minLength: 1 },
          target_id: { bsonType: 'string', minLength: 1 },
          timestamp: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'project_assets',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'project_id', 'object_key', 'storage_provider', 'upload_status', 'analysis_status'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          project_id: { bsonType: 'string', minLength: 1 },
          object_key: { bsonType: 'string', minLength: 1 },
          storage_provider: { bsonType: 'string', enum: ['r2', 's3', 'firebase'] },
          upload_status: { bsonType: 'string', enum: ['pending', 'uploaded', 'failed', 'deleted'] },
          analysis_status: {
            bsonType: 'string',
            enum: ['uploaded', 'pending_analysis', 'analyzing', 'analyzed', 'failed', 'skipped'],
          },
        },
      },
    },
  },
  {
    name: 'universal_analyses',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'project_id', 'source_sha256', 'analysis_mode', 'status'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          project_id: { bsonType: 'string', minLength: 1 },
          source_sha256: { bsonType: 'string', minLength: 64 },
          analysis_mode: { bsonType: 'string', enum: ['llm', 'heuristic_fallback'] },
          status: { bsonType: 'string', enum: ['completed', 'heuristic_fallback', 'failed'] },
          decision_signals: { bsonType: ['object', 'null'] },
          entailment_summary: { bsonType: ['object', 'null'] },
        },
      },
    },
  },
  {
    name: 'decision_evaluations',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'stage', 'model', 'input_sha256', 'verdict', 'created_at'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: ['string', 'null'] },
          brief_id: { bsonType: ['string', 'null'] },
          stage: {
            bsonType: 'string',
            enum: [
              'intake_gate',
              'extraction_verify',
              'claim_entailment_audit',
              'change_order_gate',
              'prompt_boundary_audit',
              'universal_analysis_gate',
              'baseline_lock',
            ],
          },
          model: { bsonType: 'string', minLength: 1 },
          input_sha256: { bsonType: 'string', minLength: 64 },
          verdict: { bsonType: 'string', enum: ['allow', 'clarify', 'block', 'quarantine'] },
          created_at: { bsonType: 'date' },
          raw_request: { not: {} },
          original_request: { not: {} },
          followup_input_raw: { not: {} },
          source_text: { not: {} },
        },
      },
    },
  },
  {
    name: 'decision_workflow_meta',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['brief_id', 'project_name', 'source_sha256', 'input_revision', 'decision_revision', 'updated_at'],
        properties: {
          brief_id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: ['string', 'null'] },
          project_name: { bsonType: 'string', minLength: 1 },
          source_sha256: { bsonType: 'string', minLength: 64 },
          input_revision: { bsonType: 'int', minimum: 1 },
          decision_revision: { bsonType: 'int', minimum: 1 },
          updated_at: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'idempotency_records',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['scope', 'idempotency_key', 'request_sha256', 'status_code', 'expires_at'],
        properties: {
          scope: { bsonType: 'string', minLength: 1 },
          idempotency_key: { bsonType: 'string', minLength: 1 },
          request_sha256: { bsonType: 'string', minLength: 64 },
          status_code: { bsonType: 'int' },
          expires_at: { bsonType: 'date' },
        },
      },
    },
  },
  {
    name: 'api_key_pool_entries',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'pool', 'slot', 'ciphertext', 'iv', 'auth_tag', 'masked_suffix'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          pool: { bsonType: 'string', enum: ['decision', 'extraction', 'prompt_gen', 'openrouter', 'groq'] },
          slot: { bsonType: 'int', minimum: 1, maximum: 20 },
          ciphertext: { bsonType: 'string', minLength: 1 },
          iv: { bsonType: 'string', minLength: 1 },
          auth_tag: { bsonType: 'string', minLength: 1 },
          key_dedup_hash: { bsonType: ['string', 'null'] },
          masked_suffix: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'api_key_pool_policies',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['pool', 'target_slots', 'strategy'],
        properties: {
          pool: { bsonType: 'string', enum: ['decision', 'extraction', 'prompt_gen', 'openrouter', 'groq'] },
          target_slots: { bsonType: 'int', minimum: 1, maximum: 20 },
          strategy: { bsonType: 'string', enum: ['round_robin', 'lru', 'least_errors'] },
        },
      },
    },
  },
  {
    name: 'api_key_rotation_events',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['id', 'ts', 'pool', 'fingerprint', 'event_type'],
        properties: {
          id: { bsonType: 'string', minLength: 1 },
          ts: { bsonType: 'string', minLength: 1 },
          pool: { bsonType: 'string', enum: ['decision', 'extraction', 'prompt_gen', 'openrouter', 'groq'] },
          fingerprint: { bsonType: 'string', minLength: 1 },
          event_type: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'mcp_tokens',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['jti', 'token_hash', 'sub', 'workspace_id', 'scope', 'status', 'created_at', 'expires_at'],
        properties: {
          jti: { bsonType: 'string', minLength: 1 },
          token_hash: { bsonType: 'string', minLength: 64 },
          sub: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: 'string', minLength: 1 },
          scope: { bsonType: 'string', minLength: 1 },
          status: { bsonType: 'string', enum: ['active', 'revoked', 'rotated'] },
          created_at: { bsonType: 'string', minLength: 1 },
          expires_at: { bsonType: 'string', minLength: 1 },
        },
      },
    },
  },
  {
    name: 'mcp_audit_events',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['request_id', 'workspace_id', 'method', 'status', 'created_at'],
        properties: {
          request_id: { bsonType: 'string', minLength: 1 },
          workspace_id: { bsonType: 'string', minLength: 1 },
          method: { bsonType: 'string', minLength: 1 },
          status: { bsonType: 'string', enum: ['ok', 'error', 'denied'] },
          created_at: { bsonType: 'string', minLength: 1 },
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

  await db.collection('requirement_decisions').createIndexes([
    { key: { id: 1 }, name: 'requirement_decisions_id_uniq', unique: true },
    { key: { brief_id: 1, status: 1 }, name: 'requirement_decisions_brief_status_idx' },
    { key: { workspace_id: 1, brief_id: 1 }, name: 'requirement_decisions_workspace_brief_idx' },
  ]);

  await db.collection('requirement_approvals').createIndexes([
    { key: { brief_id: 1, requirement_id: 1 }, name: 'requirement_approvals_brief_req_uniq', unique: true },
    { key: { workspace_id: 1, brief_id: 1, status: 1 }, name: 'requirement_approvals_workspace_status_idx' },
  ]);

  await db.collection('user_added_requirements').createIndexes([
    { key: { id: 1 }, name: 'user_added_requirements_id_uniq', unique: true },
    { key: { brief_id: 1, created_at: -1 }, name: 'user_added_requirements_brief_created_idx' },
  ]);

  await db.collection('prompt_generations').createIndexes([
    { key: { id: 1 }, name: 'prompt_generations_id_uniq', unique: true },
    { key: { brief_id: 1, created_at: -1 }, name: 'prompt_generations_brief_created_idx' },
  ]);

  await db.collection('prompt_versions').createIndexes([
    { key: { brief_id: 1, version_number: 1 }, name: 'prompt_versions_brief_version_uniq', unique: true },
    { key: { id: 1 }, name: 'prompt_versions_id_uniq', unique: true },
    { key: { workspace_id: 1, brief_id: 1, version_number: -1 }, name: 'prompt_versions_workspace_ver_idx' },
  ]);

  await db.collection('prompt_validation_results').createIndexes([
    { key: { prompt_version_id: 1 }, name: 'prompt_validation_results_version_uniq', unique: true },
    { key: { brief_id: 1, validated_at: -1 }, name: 'prompt_validation_results_brief_validated_idx' },
  ]);

  await db.collection('decision_audit_events').createIndexes([
    { key: { id: 1 }, name: 'decision_audit_events_id_uniq', unique: true },
    { key: { brief_id: 1, timestamp: -1 }, name: 'decision_audit_events_brief_timestamp_idx' },
  ]);

  await db.collection('project_assets').createIndexes([
    { key: { id: 1 }, name: 'project_assets_id_uniq', unique: true },
    { key: { object_key: 1 }, name: 'project_assets_object_key_uniq', unique: true },
    { key: { project_id: 1, deleted_at: 1, created_at: -1 }, name: 'project_assets_project_active_idx' },
    { key: { project_id: 1, checksum_sha256: 1 }, name: 'project_assets_checksum_idx' },
  ]);

  await db.collection('universal_analyses').createIndexes([
    { key: { id: 1 }, name: 'universal_analyses_id_uniq', unique: true },
    { key: { project_id: 1, analysis_revision: 1 }, name: 'universal_analyses_project_rev_uniq', unique: true },
    { key: { project_id: 1, source_sha256: 1, status: 1 }, name: 'universal_analyses_source_sha_idx' },
  ]);

  await db.collection('decision_evaluations').createIndexes([
    { key: { id: 1 }, name: 'decision_evaluations_id_uniq', unique: true },
    { key: { workspace_id: 1, created_at: -1 }, name: 'decision_evaluations_workspace_created_idx' },
    { key: { brief_id: 1, created_at: -1 }, name: 'decision_evaluations_brief_created_idx' },
    { key: { input_sha256: 1 }, name: 'decision_evaluations_input_sha_idx' },
  ]);

  await db.collection('decision_workflow_meta').createIndexes([
    { key: { brief_id: 1 }, name: 'decision_workflow_meta_brief_uniq', unique: true },
    { key: { workspace_id: 1, brief_id: 1 }, name: 'decision_workflow_meta_workspace_brief_idx' },
  ]);

  await db.collection('idempotency_records').createIndexes([
    { key: { scope: 1, idempotency_key: 1 }, name: 'idempotency_records_scope_key_uniq', unique: true },
    { key: { expires_at: 1 }, name: 'idempotency_records_expires_ttl', expireAfterSeconds: 0 },
  ]);

  await db.collection('api_key_pool_entries').createIndexes([
    { key: { id: 1 }, name: 'api_key_pool_entries_id_uniq', unique: true },
    { key: { pool: 1, slot: 1 }, name: 'api_key_pool_entries_pool_slot_uniq', unique: true },
    {
      key: { pool: 1, key_dedup_hash: 1 },
      name: 'api_key_pool_entries_pool_dedup_uniq',
      unique: true,
      partialFilterExpression: { key_dedup_hash: { $type: 'string' } },
    },
  ]);

  await db.collection('api_key_pool_policies').createIndexes([
    { key: { pool: 1 }, name: 'api_key_pool_policies_pool_uniq', unique: true },
  ]);

  await db.collection('api_key_rotation_events').createIndexes([
    { key: { id: 1 }, name: 'api_key_rotation_events_id_uniq', unique: true },
    { key: { ts: -1 }, name: 'api_key_rotation_events_ts_idx' },
  ]);

  await db.collection('shared_snapshots').createIndexes([
    { key: { token_hash: 1 }, name: 'shared_snapshots_token_hash_uniq', unique: true },
    { key: { brief_id: 1, created_at: -1 }, name: 'shared_snapshots_brief_created_idx' },
    { key: { expires_at: 1 }, name: 'shared_snapshots_expires_ttl', expireAfterSeconds: 0 },
  ]);

  await db.collection('user_reports').createIndexes([
    { key: { reference_id: 1 }, name: 'user_reports_reference_id_uniq', unique: true },
    { key: { category: 1, created_at: -1 }, name: 'user_reports_category_created_idx' },
  ]);

  await db.collection('ops_clients').createIndexes([
    { key: { id: 1 }, name: 'ops_clients_id_uniq', unique: true },
    { key: { workspace_id: 1, created_at: -1 }, name: 'ops_clients_workspace_idx' },
  ]);

  await db.collection('ops_projects').createIndexes([
    { key: { id: 1 }, name: 'ops_projects_id_uniq', unique: true },
    { key: { workspace_id: 1, stage: 1, created_at: -1 }, name: 'ops_projects_workspace_stage_idx' },
  ]);

  await db.collection('ops_tasks').createIndexes([
    { key: { id: 1 }, name: 'ops_tasks_id_uniq', unique: true },
    { key: { workspace_id: 1, status: 1, priority: 1 }, name: 'ops_tasks_workspace_status_idx' },
  ]);

  await db.collection('ops_time_entries').createIndexes([
    { key: { id: 1 }, name: 'ops_time_entries_id_uniq', unique: true },
    { key: { workspace_id: 1, started_at: -1 }, name: 'ops_time_entries_workspace_started_idx' },
  ]);

  await db.collection('ops_documents').createIndexes([
    { key: { id: 1 }, name: 'ops_documents_id_uniq', unique: true },
    { key: { workspace_id: 1, doc_type: 1, created_at: -1 }, name: 'ops_documents_workspace_type_idx' },
  ]);

  await db.collection('ops_recordings').createIndexes([
    { key: { id: 1 }, name: 'ops_recordings_id_uniq', unique: true },
    { key: { workspace_id: 1, created_at: -1 }, name: 'ops_recordings_workspace_idx' },
  ]);

  await db.collection('mcp_tokens').createIndexes([
    { key: { jti: 1 }, name: 'mcp_tokens_jti_uniq', unique: true },
    { key: { token_hash: 1 }, name: 'mcp_tokens_hash_uniq', unique: true },
    { key: { sub: 1, workspace_id: 1, created_at: -1 }, name: 'mcp_tokens_owner_workspace_idx' },
  ]);

  await db.collection('mcp_audit_events').createIndexes([
    { key: { request_id: 1 }, name: 'mcp_audit_events_request_id_idx' },
    { key: { workspace_id: 1, created_at: -1 }, name: 'mcp_audit_events_workspace_created_idx' },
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
