import type { IntelligenceProjectType } from './types';

interface ProjectTypeRule {
  type: IntelligenceProjectType;
  weight: number;
  patterns: RegExp[];
}

const PROJECT_TYPE_RULES: ProjectTypeRule[] = [
  {
    type: 'ecommerce',
    weight: 3,
    patterns: [
      /\b(?:e-?commerce|online\s+store|online\s+shop|shopping\s+cart|checkout|shopify|woocommerce|product\s+catalog(?:ue)?|add\s+to\s+cart)\b/iu,
      /\b(?:website|shop|store)\b.*\b(?:payment|orders?|cart|checkout|catalogue|catalog|buy)\b/iu,
    ],
  },
  {
    type: 'mobile_app',
    weight: 3,
    patterns: [
      /\b(?:mobile\s+app|ios\s+app|android\s+app|react\s+native|flutter|swift|kotlin|app\s+store|play\s+store)\b/iu,
      /(?:मोबाइल\s*ऐप|ऐप|एप्प|application\s+mobile|aplicación\s+móvil)/iu,
    ],
  },
  {
    type: 'saas',
    weight: 3,
    patterns: [
      /\b(?:saas|subscription|multi-?tenant|b2b\s+platform|billing\s+tiers|stripe\s+subscriptions|tenant|workspace\s+roles)\b/iu,
    ],
  },
  {
    type: 'dashboard',
    weight: 3,
    patterns: [
      /\b(?:dashboard|analytics\s+panel|admin\s+panel|reporting\s+tool|kpi\s+tracker|data\s+visualization|bi\s+portal)\b/iu,
    ],
  },
  {
    type: 'branding',
    weight: 3,
    patterns: [
      /\b(?:logo|brand\s+identity|branding|brand\s+guidelines?|style\s+guide|color\s+palette|rebrand|typography\s+system)\b/iu,
      /(?:लोगो|ब्रांड|identidad|logotipo)/iu,
    ],
  },
  {
    type: 'marketing',
    weight: 2.5,
    patterns: [
      /\b(?:marketing\s+campaign|ad\s+campaign|seo|social\s+media\s+strategy|lead\s+generation|paid\s+ads|funnel|email\s+campaign)\b/iu,
    ],
  },
  {
    type: 'content_creation',
    weight: 2.5,
    patterns: [
      /\b(?:video|youtube|reels?|shorts?|podcast|voiceover|blog\s+posts?|copywriting|thumbnail|content\s+creation|promo\s+video|script)\b/iu,
      /(?:वीडियो|रील|रील्स|थंबनेल|vidéo|video\s+promocional)/iu,
    ],
  },
  {
    type: 'website',
    weight: 2,
    patterns: [
      /\b(?:website|web\s*site|landing\s+page|home\s*page|menu\s+page|contact\s+page|portfolio\s+site|clinic\s+site|web\s+redesign|wordpress|nextjs)\b/iu,
      /(?:वेबसाइट|sitio\s+web|página\s+web|site\s+web)/iu,
    ],
  },
  {
    type: 'software',
    weight: 2,
    patterns: [
      /\b(?:software|api|backend|automation|cli|desktop\s+app|script|bot|microservice|integration|crm|erp)\b/iu,
    ],
  },
];

export interface ProjectTypeDetection {
  projectType: IntelligenceProjectType;
  confidence: number;
}

export function detectIntelligenceProjectType(text: string): ProjectTypeDetection {
  const input = text.trim();
  if (!input) return { projectType: 'software', confidence: 0.2 };

  const scores = new Map<IntelligenceProjectType, number>();
  for (const rule of PROJECT_TYPE_RULES) {
    let hit = 0;
    for (const pat of rule.patterns) {
      if (pat.test(input)) hit += rule.weight;
    }
    if (hit > 0) {
      scores.set(rule.type, (scores.get(rule.type) ?? 0) + hit);
    }
  }

  if (scores.size === 0) {
    return { projectType: 'software', confidence: 0.35 };
  }

  const ranked = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
  const [topType, topScore] = ranked[0]!;
  const total = ranked.reduce((sum, [, s]) => sum + s, 0);
  const confidence = Math.min(0.98, Math.max(0.45, Math.round((topScore / Math.max(total, 1)) * 100) / 100));

  return { projectType: topType, confidence };
}
