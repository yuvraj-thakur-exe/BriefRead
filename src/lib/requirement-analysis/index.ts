import crypto from 'node:crypto';
import { reconcileAnalysisItems } from './analysis-reconciler';
import { detectMissingDecisions } from './decision-engine';
import { verifyRequirementEvidence } from './evidence-verifier';
import { detectIntelligenceProjectType } from './project-type-detector';
import { generateClarificationQuestions } from './question-generator';
import { extractRequirementsDeterministically } from './requirement-extractor';
import {
  buildDeliverablesChecklist,
  buildProjectBriefMarkdown,
  buildScopeBreakdown,
  computeIntelligenceReadiness,
  computeRequirementCounts,
} from './sync-outputs';
import type {
  AnalysisWarning,
  IntelligenceProjectType,
  MissingRequirement,
  QuestionnaireTone,
  RequirementAnalysisSnapshot,
  RequirementItem,
} from './types';

export * from './types';
export * from './source-mapper';
export * from './project-type-detector';
export * from './evidence-verifier';
export * from './decision-engine';
export * from './requirement-extractor';
export * from './analysis-reconciler';
export * from './question-generator';
export * from './sync-outputs';

export interface AnalyzeRequirementOptions {
  requestId?: string;
  tone?: QuestionnaireTone;
  projectTypeOverride?: IntelligenceProjectType;
  aiItems?: RequirementItem[];
  aiFallbackUsed?: boolean;
  existingHumanItems?: RequirementItem[];
  existingHumanMissing?: MissingRequirement[];
}

/**
 * Rebuilds every synchronized document (Brief, Checklist, Questions, Scope, Counts, Readiness)
 * from one authoritative reviewed requirement state.
 */
export function rebuildSnapshotOutputs(
  snapshot: Pick<
    RequirementAnalysisSnapshot,
    | 'requestId'
    | 'originalRequest'
    | 'projectType'
    | 'projectTypeConfidence'
    | 'analysisMode'
    | 'analyzedAt'
    | 'requirements'
    | 'missingItems'
    | 'vagueTerms'
    | 'warnings'
  >,
  tone: QuestionnaireTone = 'professional'
): RequirementAnalysisSnapshot {
  const verified = verifyRequirementEvidence(
    snapshot.originalRequest,
    snapshot.requirements,
    snapshot.missingItems
  );
  const counts = computeRequirementCounts(
    verified.requirements,
    verified.missingItems,
    snapshot.vagueTerms
  );
  const readinessScore = computeIntelligenceReadiness(
    verified.requirements,
    verified.missingItems
  );
  const checklist = buildDeliverablesChecklist(verified.requirements);
  const questions = generateClarificationQuestions(
    verified.requirements,
    verified.missingItems,
    tone
  );
  const scope = buildScopeBreakdown(verified.requirements, verified.missingItems);
  const projectBriefMarkdown = buildProjectBriefMarkdown({
    requirements: verified.requirements,
    missingItems: verified.missingItems,
    checklist,
    questions,
  });

  return {
    schemaVersion: '2.0',
    requestId: snapshot.requestId,
    originalRequest: snapshot.originalRequest,
    projectType: snapshot.projectType,
    projectTypeConfidence: snapshot.projectTypeConfidence,
    analysisMode: snapshot.analysisMode,
    analyzedAt: snapshot.analyzedAt,
    requirements: verified.requirements,
    missingItems: verified.missingItems,
    vagueTerms: snapshot.vagueTerms,
    warnings: [...snapshot.warnings, ...verified.warnings],
    counts,
    readinessScore,
    projectBriefMarkdown,
    checklist,
    questions,
    scope,
  };
}

/**
 * Runs Evidence-Based Requirement Intelligence:
 * Detect project type -> Deterministic clause extraction -> Optional AI reconciliation ->
 * Deterministic evidence verification -> Project-type-aware Missing detection ->
 * Deduplicated questions -> Synchronized outputs.
 */
export function analyzeRequirementIntelligence(
  originalRequest: string,
  options: AnalyzeRequirementOptions = {}
): RequirementAnalysisSnapshot {
  const requestId = options.requestId ?? `ri_${crypto.randomBytes(5).toString('hex')}`;
  const detection = options.projectTypeOverride
    ? { projectType: options.projectTypeOverride, confidence: 1 }
    : detectIntelligenceProjectType(originalRequest);

  const ruleDraft = extractRequirementsDeterministically(originalRequest);

  // Verify both rule & optional AI items deterministically BEFORE reconciliation
  const verifiedRules = verifyRequirementEvidence(originalRequest, ruleDraft.items, []);
  const verifiedAi = options.aiItems?.length
    ? verifyRequirementEvidence(originalRequest, options.aiItems, [])
    : { requirements: [], missingItems: [], warnings: [] };

  const missingDetected = detectMissingDecisions(
    originalRequest,
    detection.projectType,
    [...verifiedRules.requirements, ...verifiedAi.requirements]
  );

  const reconciled = reconcileAnalysisItems({
    ruleItems: verifiedRules.requirements,
    aiItems: verifiedAi.requirements,
    humanItems: options.existingHumanItems,
    missingItems: missingDetected,
    humanMissing: options.existingHumanMissing,
  });

  const extraWarnings: AnalysisWarning[] = [];
  if (options.aiFallbackUsed) {
    extraWarnings.push({
      itemId: 'system',
      code: 'AI_FALLBACK_USED',
      message: 'AI provider unavailable or timed out — used deterministic rule-based analysis.',
    });
  }

  return rebuildSnapshotOutputs(
    {
      requestId,
      originalRequest,
      projectType: detection.projectType,
      projectTypeConfidence: detection.confidence,
      analysisMode: options.aiFallbackUsed
        ? 'rule_fallback'
        : options.aiItems?.length
          ? 'hybrid_ai'
          : 'deterministic',
      analyzedAt: new Date().toISOString(),
      requirements: reconciled.requirements,
      missingItems: reconciled.missingItems,
      vagueTerms: ruleDraft.vagueTerms,
      warnings: [
        ...verifiedRules.warnings,
        ...verifiedAi.warnings,
        ...reconciled.warnings,
        ...extraWarnings,
      ],
    },
    options.tone ?? 'professional'
  );
}
