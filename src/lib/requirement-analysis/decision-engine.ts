import type {
  ImpactArea,
  IntelligenceProjectType,
  MissingRequirement,
  RequirementCategory,
  RequirementItem,
  RequirementPriority,
} from './types';

interface DecisionCheckSpec {
  key: string;
  title: string;
  statement: string;
  category: RequirementCategory;
  priority: RequirementPriority;
  impact: ImpactArea[];
  explanation: string;
  question: string;
  /** If any regex matches the original request (or an existing confirmed/unclear item), skip asking. */
  answeredBy: RegExp[];
  relevantTo: IntelligenceProjectType[] | 'all';
}

const DECISION_SPECS: DecisionCheckSpec[] = [
  {
    key: 'content_owner',
    title: 'Who writes the page copy?',
    statement: 'Content and page copy ownership is not stated in the original request.',
    category: 'Content',
    priority: 'high',
    impact: ['timeline', 'scope', 'cost'],
    explanation: 'Missing from the original request: nobody is assigned to write or supply the final text copy.',
    question: 'Who will write and provide the page copy and final text?',
    answeredBy: [
      /\b(?:we\s+(?:will\s+)?(?:provide|supply|write|have)\s+(?:the\s+)?(?:copy|content|text)|copywriting|client\s+provides\s+copy|i\s+will\s+write)\b/iu,
    ],
    relevantTo: ['website', 'ecommerce', 'saas', 'branding', 'marketing', 'content_creation'],
  },
  {
    key: 'revision_rounds',
    title: 'How many revision rounds are included?',
    statement: 'Number of included revision rounds is not specified in the original request.',
    category: 'Acceptance Criteria',
    priority: 'high',
    impact: ['cost', 'timeline', 'acceptance'],
    explanation: 'Missing from the original request: without a revision cap, scope and delivery timelines stay open-ended.',
    question: 'How many revision rounds should be included before final sign-off?',
    answeredBy: [/\b(?:\d+\s*(?:revisions?|rounds?|iterations?)|revision\s+rounds?|unlimited\s+revisions?)\b/iu],
    relevantTo: 'all',
  },
  {
    key: 'deadline',
    title: 'Exact target deadline',
    statement: 'No firm calendar delivery date was provided in the original request.',
    category: 'Timeline',
    priority: 'high',
    impact: ['timeline', 'cost'],
    explanation: 'Missing from the original request: a concrete launch or handover date is needed to plan milestones.',
    question: 'What exact target date or launch deadline are you aiming for?',
    answeredBy: [
      /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}|within\s+\d+\s+(?:days?|weeks?|months?)|asap|urgent|soon|jaldi|lo\s+antes\s+posible|rapide)\b/iu,
    ],
    relevantTo: 'all',
  },
  {
    key: 'budget',
    title: 'Budget range & currency',
    statement: 'No budget figure or currency was mentioned in the original request.',
    category: 'Budget',
    priority: 'high',
    impact: ['cost', 'scope', 'feasibility'],
    explanation: 'Missing from the original request: knowing budget limits prevents over- or under-scoping the solution.',
    question: 'What is your target budget range and preferred currency for this project?',
    answeredBy: [
      /[$₹€£¥]\s*\d/u,
      /\b(?:budget|presupuesto|prix)\b/iu,
      /\b\d+\s*(?:k|usd|inr|eur|gbp|dollars|rupees)\b/iu,
    ],
    relevantTo: 'all',
  },
  {
    key: 'branding_assets',
    title: 'Images, logo & brand assets',
    statement: 'No owner is specified for supplying images, logos, or brand files.',
    category: 'Content',
    priority: 'medium',
    impact: ['timeline', 'scope'],
    explanation: 'Missing from the original request: visual assets directly affect layout quality and delivery timing.',
    question: 'Will you supply logos, photos, and brand guidelines, or should those be sourced/created?',
    answeredBy: [
      /\b(?:logo|product\s+photos?|brand\s+assets?|brand\s+guidelines?|we\s+will\s+provide\s+photos|style\s+guide|raw\s+footage|phone\s+clips)\b/iu,
    ],
    relevantTo: ['website', 'ecommerce', 'mobile_app', 'saas', 'dashboard', 'branding', 'content_creation'],
  },
  {
    key: 'domain_hosting',
    title: 'Domain, hosting & deployment access',
    statement: 'Domain registration and hosting setup responsibilities are not mentioned.',
    category: 'Technical Constraints',
    priority: 'medium',
    impact: ['feasibility', 'cost'],
    explanation: 'Missing from the original request: deployment ownership affects ongoing fees and launch readiness.',
    question: 'Do you already have a domain and hosting account, or should we recommend and set them up?',
    answeredBy: [/\b(?:domain|hosting|vercel|netlify|aws|firebase|cloudflare|godaddy|cpanel|wordpress\.com)\b/iu],
    relevantTo: ['website', 'ecommerce', 'saas', 'dashboard', 'software'],
  },
  {
    key: 'responsive_support',
    title: 'Responsive & browser/device requirements',
    statement: 'Target screen sizes, devices, or browser support are not stated.',
    category: 'Technical Constraints',
    priority: 'medium',
    impact: ['scope', 'acceptance'],
    explanation: 'Missing from the original request: confirms whether mobile, tablet, and desktop layouts are all required.',
    question: 'Which devices and screen sizes must be supported at launch (mobile, tablet, desktop)?',
    answeredBy: [/\b(?:mobile|responsive|desktop|tablet|ios|android|cross-?platform)\b/iu],
    relevantTo: ['website', 'ecommerce', 'saas', 'dashboard', 'mobile_app'],
  },
  {
    key: 'payment_gateway',
    title: 'Payment provider & checkout rules',
    statement: 'Payment processor, tax rules, and refund/shipping flow are not stated.',
    category: 'Features',
    priority: 'high',
    impact: ['cost', 'feasibility', 'scope'],
    explanation: 'Missing from the original request: checkout, shipping, and gateway choice significantly affect effort.',
    question: 'Which payment gateway (e.g., Stripe, Razorpay) and currency/tax rules should checkout support?',
    answeredBy: [/\b(?:stripe|razorpay|paypal|upi|cash\s+on\s+delivery|cod)\b/iu],
    relevantTo: ['ecommerce', 'saas'],
  },
  {
    key: 'maintenance',
    title: 'Post-launch maintenance & support',
    statement: 'Ongoing updates, bug-fix window, or maintenance expectations are not mentioned.',
    category: 'Acceptance Criteria',
    priority: 'low',
    impact: ['cost', 'acceptance'],
    explanation: 'Missing from the original request: clarifies when handover ends and whether support is billed separately.',
    question: 'Do you need post-launch maintenance or a fixed bug-fix support window after handover?',
    answeredBy: [/\b(?:maintenance|ongoing\s+support|retainer|sla|post-?launch\s+support)\b/iu],
    relevantTo: ['website', 'ecommerce', 'mobile_app', 'saas', 'dashboard', 'software'],
  },
  {
    key: 'design_references',
    title: 'Visual style & reference examples',
    statement: 'No reference designs, inspiration links, or brand direction were provided.',
    category: 'Design / Style',
    priority: 'medium',
    impact: ['acceptance', 'timeline'],
    explanation: 'Missing from the original request: 2–3 examples prevent subjective redesign loops.',
    question: 'Could you share 2–3 visual references that match the look and feel you expect?',
    answeredBy: [/\b(?:reference|inspiration|example\s+sites?|modern|minimal|clean|cinematic|luxury|premium)\b/iu],
    relevantTo: ['website', 'ecommerce', 'mobile_app', 'saas', 'dashboard', 'branding', 'content_creation'],
  },
  {
    key: 'target_audience',
    title: 'Target audience & user roles',
    statement: 'The intended end-user or target customer group is not explicitly described.',
    category: 'Other',
    priority: 'medium',
    impact: ['scope', 'acceptance'],
    explanation: 'Missing from the original request: shapes tone, UX flows, and marketing messaging.',
    question: 'Who is the primary target audience or customer group for this project?',
    answeredBy: [
      /\b(?:customers?|users?|students?|patients?|clients?|buyers?|visitors?|b2b|b2c|audience|subscribers?|members?|teams?|admins?)\b/iu,
    ],
    relevantTo: ['mobile_app', 'saas', 'dashboard', 'marketing', 'branding', 'content_creation'],
  },
  {
    key: 'acceptance_criteria',
    title: 'Final approval & sign-off criteria',
    statement: 'How the project will be reviewed and approved as complete is not specified.',
    category: 'Acceptance Criteria',
    priority: 'medium',
    impact: ['acceptance', 'timeline'],
    explanation: 'Missing from the original request: defines objective completion criteria before starting work.',
    question: 'What acceptance checks or stakeholder sign-off will confirm the project is complete?',
    answeredBy: [/\b(?:acceptance\s+criteria|sign[- ]?off|kpi|metrics?|definition\s+of\s+done)\b/iu],
    relevantTo: ['saas', 'dashboard', 'software', 'mobile_app', 'marketing'],
  },
  {
    key: 'auth_roles',
    title: 'Authentication & user permissions',
    statement: 'Login methods and role-based permissions are not stated.',
    category: 'Features',
    priority: 'high',
    impact: ['feasibility', 'scope', 'cost'],
    explanation: 'Missing from the original request: RBAC, SSO, and tenant isolation materially affect architecture.',
    question: 'Which sign-in methods and user roles (Admin, Editor, Viewer, etc.) are required in v1?',
    answeredBy: [/\b(?:login|auth|sso|oauth|roles?|rbac|permissions?|admin\s+only)\b/iu],
    relevantTo: ['saas', 'dashboard', 'software', 'mobile_app'],
  },
  {
    key: 'deliverable_formats',
    title: 'Output formats & aspect ratios',
    statement: 'Required file formats, resolutions, or aspect ratios are not defined.',
    category: 'Deliverables',
    priority: 'high',
    impact: ['scope', 'acceptance'],
    explanation: 'Missing from the original request: prevents rework when exporting final deliverables.',
    question: 'Which exact output formats, dimensions, or aspect ratios do you need delivered?',
    answeredBy: [/\b(?:mp4|mov|svg|png|pdf|figma|psd|16:9|9:16|1:1|4k|1080p|reels?|shorts?)\b/iu],
    relevantTo: ['branding', 'content_creation'],
  },
];

const PRIORITY_RANK: Record<RequirementPriority, number> = { high: 0, medium: 1, low: 2 };

export function detectMissingDecisions(
  originalRequest: string,
  projectType: IntelligenceProjectType,
  existingItems: RequirementItem[]
): MissingRequirement[] {
  const combinedCorpus = [
    originalRequest,
    ...existingItems.map((i) => `${i.title} ${i.statement}`),
  ].join('\n');

  const detected: MissingRequirement[] = [];
  for (const spec of DECISION_SPECS) {
    if (spec.relevantTo !== 'all' && !spec.relevantTo.includes(projectType)) {
      continue;
    }
    const alreadyAnswered = spec.answeredBy.some((rx) => rx.test(combinedCorpus));
    if (alreadyAnswered) continue;

    detected.push({
      id: `M_${spec.key}`,
      title: spec.title,
      statement: spec.statement,
      status: 'missing',
      category: spec.category,
      evidence: [],
      explanation: spec.explanation,
      suggestedQuestion: spec.question,
      priority: spec.priority,
      impact: spec.impact,
      sourceType: 'rule',
      reviewed: false,
      edited: false,
      decisionKey: spec.key,
    });
  }

  return detected.sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      b.impact.length - a.impact.length
  );
}
