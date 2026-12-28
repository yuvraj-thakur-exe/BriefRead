import type { DynamicCategoryId } from '@/lib/schemas/universal';

export interface ServiceFieldDefinition {
  key: string;
  label: string;
  impact: 'high' | 'medium' | 'low';
  impactArea: 'scope' | 'pricing' | 'timeline' | 'deliverability';
  weight: number;
  question: string;
  whyItMatters: string;
  /** Regex matching when this field is explicitly answered in the client text. */
  answeredPattern: RegExp;
}

export interface ServiceCategoryDefinition {
  id: DynamicCategoryId;
  label: string;
  shortLabel: string;
  subServices: string[];
  keywords: Array<{ pattern: RegExp; weight: number; subService?: string; label: string }>;
  fields: ServiceFieldDefinition[];
  productionSteps: Array<{ title: string; description: string }>;
  promptTemplateSections: Array<{ id: string; title: string }>;
  dependsOnIfPresent?: string[];
}

const CUSTOM_REGISTRY = new Map<string, ServiceCategoryDefinition>();
const MAX_CUSTOM_CATEGORIES = 50;

export const BASE_SERVICE_CATEGORIES: ServiceCategoryDefinition[] = [
  {
    id: 'video_creator',
    label: 'Video & Creator Services',
    shortLabel: 'Video & Creator',
    subServices: [
      'YouTube thumbnail design',
      'YouTube video posters',
      'Channel banners',
      'YouTube video editing',
      'YouTube Shorts editing',
      'Instagram Reels editing',
      'Podcast video editing',
      'Promotional video editing',
      'Wedding video editing',
      'Corporate videos',
      'Explainer videos',
      'Intro and outro creation',
      'Motion graphics',
      'Subtitles and captions',
      'Video resizing and repurposing',
      'Color grading',
      'Sound design',
    ],
    keywords: [
      { pattern: /\b(youtube\s+thumbnail|thumbnail|video\s+poster)s?\b/i, weight: 5, subService: 'YouTube thumbnail design', label: 'thumbnail' },
      { pattern: /\b(channel\s+banner|youtube\s+banner)s?\b/i, weight: 4, subService: 'Channel banners', label: 'channel banner' },
      { pattern: /\b(reel|reels|instagram\s+reel)s?\b/i, weight: 5, subService: 'Instagram Reels editing', label: 'reels' },
      { pattern: /\b(youtube\s+shorts?|short[- ]form\s+video|shorts?)\b/i, weight: 4, subService: 'YouTube Shorts editing', label: 'shorts' },
      { pattern: /\b(youtube\s+video\s+edit|edit\s+my\s+video|video\s+edit|edited|editing|raw\s+footage|footage)\b/i, weight: 4, subService: 'YouTube video editing', label: 'video editing' },
      { pattern: /\b(promo(?:tional)?\s+video)\b/i, weight: 4, subService: 'Promotional video editing', label: 'promo video' },
      { pattern: /\b(intro|outro|animated\s+video\s+intro)s?\b/i, weight: 4, subService: 'Intro and outro creation', label: 'intro/outro' },
      { pattern: /\b(caption|subtitle|transition|motion\s+graphic|color\s+grad|sound\s+design|wedding\s+video|explainer|corporate\s+video)s?\b/i, weight: 2, label: 'video production' },
    ],
    fields: [
      { key: 'quantity', label: 'Number of videos / thumbnails', impact: 'high', impactArea: 'pricing', weight: 15, question: 'Exact quantity of videos/thumbnails/reels required?', whyItMatters: 'Quantity directly controls production effort and quote.', answeredPattern: /\b(\d+)\s*(thumbnail|poster|video|reel|short|clip|intro|outro|banner)s?\b/i },
      { key: 'raw_footage', label: 'Raw footage / source image availability', impact: 'high', impactArea: 'deliverability', weight: 14, question: 'Is raw footage / source imagery ready now, and how will it be delivered?', whyItMatters: 'Work cannot begin without source files.', answeredPattern: /\b(google\s+drive|dropbox|wetransfer|uploaded|attached|ready\s+now|footage\s+ready)\b/i },
      { key: 'raw_duration', label: 'Raw footage duration', impact: 'high', impactArea: 'pricing', weight: 12, question: 'How many minutes/hours of raw footage need to be reviewed?', whyItMatters: 'Longer raw footage significantly increases editing and culling time.', answeredPattern: /\b\d+\s*(?:hr|hour|hrs|min|minute|mins)\s*(?:of\s+)?(?:raw|footage|source)\b/i },
      { key: 'final_duration', label: 'Expected final duration', impact: 'high', impactArea: 'scope', weight: 12, question: 'What should the final video/clip duration be (e.g., 30s, 60s, 10 min)?', whyItMatters: 'Pacing, cuts, and pricing depend on final runtime.', answeredPattern: /\b(\d+\s*(?:sec|second|s|min|minute|m)\s*(?:final|each|long|video|clip|reel))\b/i },
      { key: 'platform', label: 'Target platform & orientation', impact: 'high', impactArea: 'deliverability', weight: 10, question: 'Which target platform(s) and aspect ratio (16:9, 9:16, 1:1) apply?', whyItMatters: 'Determines framing, safe zones, and export presets.', answeredPattern: /\b(16:9|9:16|1:1|1080x1920|1920x1080|1280x720|vertical|horizontal|landscape|portrait)\b/i },
      { key: 'topic_and_text', label: 'Video topic, headline text & language', impact: 'high', impactArea: 'scope', weight: 10, question: 'What is the video/thumbnail topic, exact text to display, and language?', whyItMatters: 'Prevents copy rewrites and mismatched messaging.', answeredPattern: /\b(topic:|headline:|text:|title:|english|hindi|spanish|script\s+attached)\b/i },
      { key: 'references', label: 'Editing / creator style references', impact: 'medium', impactArea: 'scope', weight: 7, question: 'Can you share 2–3 reference videos/thumbnails showing the exact style?', whyItMatters: 'Replaces subjective words like "attractive", "viral", or "professional".', answeredPattern: /\b(https?:\/\/|reference\s+link|attached\s+reference)\b/i },
      { key: 'brand_assets', label: 'Brand identity, fonts & logos', impact: 'medium', impactArea: 'deliverability', weight: 6, question: 'Do you have brand colors, fonts, logos, or face cutouts to include?', whyItMatters: 'Keeps creator branding consistent across uploads.', answeredPattern: /\b(brand\s+kit|brand\s+guidelines|logo\s+attached|font\s+attached)\b/i },
      { key: 'audio_music_rights', label: 'Music rights, voiceover & sound design', impact: 'high', impactArea: 'deliverability', weight: 8, question: 'Who supplies licensed music/SFX, and is voiceover already recorded?', whyItMatters: 'Avoids copyright strikes and unexpected licensing fees.', answeredPattern: /\b(epidemic\s+sound|artlist|royalty[- ]?free\s+licensed|voiceover\s+ready|music\s+provided)\b/i },
      { key: 'subtitles_language', label: 'Subtitles / captions language', impact: 'medium', impactArea: 'scope', weight: 5, question: 'Which language and caption style (burned-in vs SRT) should be used?', whyItMatters: 'Affects transcription and formatting work.', answeredPattern: /\b(\.srt|srt\s+file|burned[- ]in|english\s+captions|hindi\s+captions)\b/i },
      { key: 'export_and_source', label: 'Export formats & editable source files', impact: 'high', impactArea: 'deliverability', weight: 8, question: 'Which export format/resolution (MP4/4K/PNG/JPG) and are editable source files (.prproj/.psd) required?', whyItMatters: 'Source files typically carry separate rights and pricing.', answeredPattern: /\b(\.psd|\.prproj|\.aep|4k|1080p|png|jpg|source\s+file\s+included|no\s+source\s+file)\b/i },
      { key: 'deadline', label: 'Delivery deadline', impact: 'high', impactArea: 'timeline', weight: 8, question: 'What is the exact delivery date and timezone (instead of "very fast")?', whyItMatters: 'Prevents missed launch windows and rush-fee disputes.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i },
      { key: 'rights_and_revisions', label: 'Asset ownership, AI/stock permission & revisions', impact: 'medium', impactArea: 'scope', weight: 5, question: 'Are AI-generated/stock visuals permitted, and how many revision rounds are included?', whyItMatters: 'Protects licensing compliance and prevents endless edits.', answeredPattern: /\b(\d+\s*revisions?|commercial\s+rights|stock\s+allowed|ai\s+allowed|ai\s+not\s+allowed)\b/i },
    ],
    productionSteps: [
      { title: 'Collect assets', description: 'Gather raw footage, logos, fonts, scripts, voiceover, and references.' },
      { title: 'Review footage', description: 'Inspect media integrity, resolution, audio quality, and duration.' },
      { title: 'Organize project files', description: 'Set up bins, sequences, aspect ratio, and proxy media.' },
      { title: 'Create rough cut', description: 'Assemble core story structure and pacing for initial alignment.' },
      { title: 'Review client feedback', description: 'Consolidate timestamped feedback inside approved revision round.' },
      { title: 'Perform final editing', description: 'Lock cuts, transitions, color grading, and audio cleanup.' },
      { title: 'Add graphics and captions', description: 'Insert motion titles, brand elements, music, SFX, and subtitles.' },
      { title: 'Final export', description: 'Render platform-specific masters matching approved resolution/codec.' },
      { title: 'Quality check', description: 'Verify sync, loudness, spelling, safe zones, and license compliance.' },
      { title: 'Deliver files', description: 'Upload finals (and editable source files if approved in scope).' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'Project Overview' },
      { id: 'editing_brief', title: 'Editing Brief & Story Goal' },
      { id: 'raw_footage', title: 'Raw Footage Requirements' },
      { id: 'output_specs', title: 'Final Output Specifications' },
      { id: 'platform_reqs', title: 'Platform Requirements' },
      { id: 'creative_direction', title: 'Creative Direction & References' },
      { id: 'asset_checklist', title: 'Asset Checklist' },
      { id: 'workflow', title: 'Production Workflow' },
      { id: 'export_specs', title: 'Export Specifications' },
      { id: 'acceptance', title: 'Acceptance Criteria' },
    ],
    dependsOnIfPresent: ['branding', 'graphic_design'],
  },
  {
    id: 'graphic_design',
    label: 'Graphic Design & Image Services',
    shortLabel: 'Graphic Design',
    subServices: [
      'Posters', 'Social media creatives', 'Advertisement creatives', 'Banners',
      'Flyers', 'Brochures', 'Business cards', 'Logo design', 'Brand identity',
      'Product photography editing', 'Image enhancement', 'Background removal',
      'Photo manipulation', 'Infographics', 'Illustrations', 'Presentation design',
      'Packaging design', 'Thumbnail design',
    ],
    keywords: [
      { pattern: /\b(poster|flyer|brochure|business\s+card|banner|infographic|illustration|packaging)s?\b/i, weight: 4, subService: 'Posters', label: 'poster/print' },
      { pattern: /\b(instagram\s+post|social\s+media\s+creative|ad\s+creative|festival\s+offer|carousel)s?\b/i, weight: 4, subService: 'Social media creatives', label: 'social creative' },
      { pattern: /\b(background\s+removal|photo\s+edit|image\s+enhance|manipulation|graphic\s+design|presentation\s+design|designs?)\b/i, weight: 3, subService: 'Image enhancement', label: 'graphic design' },
    ],
    fields: [
      { key: 'design_quantity', label: 'Exact asset & variation quantities', impact: 'high', impactArea: 'pricing', weight: 18, question: 'How many final designs and concept variations are needed per type (posters, posts, banners)?', whyItMatters: 'Prevents unbounded design scope.', answeredPattern: /\b(\d+)\s*(poster|post|creative|banner|flyer|variation|design)s?\b/i },
      { key: 'dimensions', label: 'Dimensions, aspect ratio & resolution', impact: 'high', impactArea: 'deliverability', weight: 16, question: 'What exact dimensions (px/mm), aspect ratios, and print/digital DPI apply?', whyItMatters: 'Print (300 DPI CMYK) and digital (RGB) require different layouts.', answeredPattern: /\b(\d{3,4}x\d{3,4}|a4|a3|1:1|4:5|9:16|16:9|300\s*dpi|cmyk)\b/i },
      { key: 'copy_and_language', label: 'Final text, copy & languages', impact: 'high', impactArea: 'scope', weight: 14, question: 'Will you supply final headline/offer copy, and in which language(s)?', whyItMatters: 'Avoids rework after layout sign-off.', answeredPattern: /\b(copy\s+provided|text\s+attached|headline:|offer\s+text)\b/i },
      { key: 'brand_assets', label: 'Brand identity, logos & color palette', impact: 'high', impactArea: 'deliverability', weight: 12, question: 'Please provide logos, brand colors, and licensed fonts.', whyItMatters: 'Ensures consistent visual identity.', answeredPattern: /\b(brand\s+kit|brand\s+guidelines|logo\s+provided|hex\s+#)\b/i },
      { key: 'references', label: 'Reference designs & visual direction', impact: 'medium', impactArea: 'scope', weight: 10, question: 'Please share 2–3 reference designs matching your target aesthetic.', whyItMatters: 'Clarifies subjective terms like "premium" or "attractive".', answeredPattern: /\b(https?:\/\/|reference\s+attached|moodboard)\b/i },
      { key: 'source_and_stock', label: 'Source photos, stock & AI permissions', impact: 'medium', impactArea: 'deliverability', weight: 8, question: 'Will product photos be supplied, and are stock or AI-generated images allowed?', whyItMatters: 'Prevents licensing disputes.', answeredPattern: /\b(product\s+photos\s+ready|stock\s+allowed|ai\s+allowed|no\s+ai)\b/i },
      { key: 'export_and_source', label: 'Export formats & editable source files', impact: 'high', impactArea: 'deliverability', weight: 12, question: 'Which export formats (PNG/JPG/PDF/SVG) and editable source files (PSD/AI/Figma) are required?', whyItMatters: 'Editable masters must be explicitly scoped.', answeredPattern: /\b(\.psd|\.ai|\.fig|figma|print\s+pdf|svg|png|jpg|source\s+files?\s+included)\b/i },
      { key: 'deadline_revisions', label: 'Deadline & revision rounds', impact: 'high', impactArea: 'timeline', weight: 10, question: 'What is the target delivery date and included revision count?', whyItMatters: 'Bounds schedule and revision expectations.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|\d+\s*revisions?)\b/i },
    ],
    productionSteps: [
      { title: 'Collect brand materials', description: 'Gather logos, fonts, palette, copy, and product photography.' },
      { title: 'Review design references', description: 'Align visual direction and dimensions before drafting.' },
      { title: 'Create concept', description: 'Build initial layout exploration matching approved references.' },
      { title: 'Present initial design', description: 'Share concept previews with clear annotation points.' },
      { title: 'Collect feedback', description: 'Log consolidated revision notes against original brief.' },
      { title: 'Revise approved scope', description: 'Refine typography, hierarchy, contrast, and spacing.' },
      { title: 'Prepare export formats', description: 'Generate print/digital masters at approved dimensions/DPI.' },
      { title: 'Perform quality check', description: 'Verify spelling, crop/bleed, color profile, and licensing.' },
      { title: 'Deliver final assets', description: 'Package exports and approved editable source files.' },
    ],
    promptTemplateSections: [
      { id: 'design_brief', title: 'Design Brief' },
      { id: 'visual_direction', title: 'Visual Direction' },
      { id: 'brand_reqs', title: 'Brand Requirements' },
      { id: 'deliverables', title: 'Deliverable Specifications' },
      { id: 'dimensions', title: 'Dimensions & Print/Digital Specs' },
      { id: 'export_reqs', title: 'Export Requirements' },
      { id: 'source_files', title: 'Source File Requirements' },
      { id: 'acceptance', title: 'Acceptance Criteria' },
    ],
    dependsOnIfPresent: ['branding'],
  },
  {
    id: 'web_software',
    label: 'Web & Software Development',
    shortLabel: 'Web & Software',
    subServices: [
      'Business websites', 'Ecommerce websites', 'Landing pages', 'Portfolio websites',
      'Web applications', 'Mobile applications', 'SaaS platforms', 'Dashboards', 'APIs',
      'Backend development', 'Database development', 'Automation', 'Maintenance', 'Bug fixing', 'UI/UX implementation',
    ],
    keywords: [
      { pattern: /\b(website|web\s+app|ecommerce|online\s+store|landing\s+page|saas|dashboard|api|backend|database|mobile\s+app|portal|checkout)\b/i, weight: 5, subService: 'Web applications', label: 'web/software' },
      { pattern: /\b(upi|payment\s+gateway|login|auth|admin\s+panel|cart|catalogue|catalog)\b/i, weight: 3, label: 'software feature' },
    ],
    fields: [
      { key: 'pages_features', label: 'Pages, screens & core features', impact: 'high', impactArea: 'scope', weight: 20, question: 'What exact pages/screens and user flows must ship in Phase 1?', whyItMatters: 'Defines engineering surface area.', answeredPattern: /\b(\d+[- ]page|home|contact|checkout|login|dashboard|pages:)\b/i },
      { key: 'budget', label: 'Development budget range', impact: 'high', impactArea: 'pricing', weight: 18, question: 'What is the approved development budget ceiling?', whyItMatters: 'Controls architecture and MVP trade-offs.', answeredPattern: /(\$|₹|rs\.?|inr|usd|budget\s*:?\s*\d)/i },
      { key: 'deadline', label: 'Target launch deadline', impact: 'high', impactArea: 'timeline', weight: 16, question: 'What target launch date applies?', whyItMatters: 'Sets staffing and milestone priorities.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i },
      { key: 'integrations', label: 'Payments, APIs & external integrations', impact: 'high', impactArea: 'scope', weight: 15, question: 'Which external gateways/APIs are required and who covers transaction fees?', whyItMatters: 'Integrations impact KYC, fees, and testing.', answeredPattern: /\b(stripe|razorpay|shopify|firebase|supabase)\b/i },
      { key: 'content_assets', label: 'Copy, product catalogue & media', impact: 'medium', impactArea: 'deliverability', weight: 11, question: 'Who provides text copy, product SKU data, and photos?', whyItMatters: 'Prevents launch delays waiting on content.', answeredPattern: /\b(supply\s+all\s+photos|copy\s+provided|csv\s+ready)\b/i },
      { key: 'hosting_security', label: 'Hosting, auth & maintenance', impact: 'medium', impactArea: 'deliverability', weight: 10, question: 'Where will the app be hosted and is post-launch maintenance needed?', whyItMatters: 'Defines infra costs and handover.', answeredPattern: /\b(vercel|aws|firebase\s+hosting|netlify|self[- ]hosted)\b/i },
      { key: 'acceptance', label: 'Acceptance criteria & QA', impact: 'medium', impactArea: 'scope', weight: 10, question: 'What browsers/devices and acceptance criteria govern sign-off?', whyItMatters: 'Prevents subjective rejection at launch.', answeredPattern: /\b(wcag|lighthouse|unit\s+test|e2e|acceptance\s+criteria)\b/i },
    ],
    productionSteps: [
      { title: 'Architecture & schema design', description: 'Finalize data models, APIs, auth rules, and milestone scope.' },
      { title: 'UI & component scaffolding', description: 'Implement responsive layouts aligned to approved design direction.' },
      { title: 'Core feature implementation', description: 'Build verified functional requirements and integrations.' },
      { title: 'QA, accessibility & security checks', description: 'Validate forms, RBAC, error handling, and test coverage.' },
      { title: 'Deploy & handover', description: 'Ship to agreed host with documentation and acceptance sign-off.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'Project Overview & Architecture' },
      { id: 'functional', title: 'Approved Functional Requirements' },
      { id: 'data_api', title: 'Database Schema & API Contracts' },
      { id: 'security_qa', title: 'Security, Testing & Acceptance Criteria' },
      { id: 'deployment', title: 'Deployment & Constraints' },
    ],
  },
  {
    id: 'social_marketing',
    label: 'Social Media & Marketing',
    shortLabel: 'Social & Marketing',
    subServices: [
      'Instagram management', 'YouTube channel management', 'Social media marketing',
      'SEO', 'Google Ads', 'Meta Ads', 'Content calendars', 'Copywriting',
      'Lead generation', 'Email marketing', 'Marketing analytics',
    ],
    keywords: [
      { pattern: /\b(social\s+media|instagram\s+management|youtube\s+channel\s+management|content\s+calendar|seo|google\s+ads|meta\s+ads|ad\s+campaign|promotional\s+campaign|lead\s+gen|email\s+marketing|make\s+the\s+business\s+famous|ads?)\b/i, weight: 4, label: 'marketing/social' },
    ],
    fields: [
      { key: 'platforms', label: 'Target platforms & count', impact: 'high', impactArea: 'scope', weight: 18, question: 'Which exact social/ad platforms are included?', whyItMatters: 'Each platform requires unique formats and scheduling.', answeredPattern: /\b(instagram|youtube|facebook|meta|linkedin|tiktok|google\s+ads|twitter|x)\b/i },
      { key: 'volume_frequency', label: 'Monthly content volume & posting frequency', impact: 'high', impactArea: 'pricing', weight: 18, question: 'How many posts/ads/reels per week or month are expected?', whyItMatters: 'Defines retainer effort.', answeredPattern: /\b(\d+\s*(?:posts?|reels?|ads?)\s*(?:per|\/|a)\s*(?:week|month|day))\b/i },
      { key: 'ad_budget', label: 'Organic vs paid & ad spend budget', impact: 'high', impactArea: 'pricing', weight: 16, question: 'Is this organic-only or paid ads? What is the separate media spend budget?', whyItMatters: 'Prevents unrealistic growth guarantees.', answeredPattern: /\b(organic\s+only|ad\s+budget\s*:?\s*\d|zero\s+ad\s+spend)\b/i },
      { key: 'audience_voice', label: 'Target audience & brand voice', impact: 'medium', impactArea: 'scope', weight: 14, question: 'Who is the target audience and what tone of voice should copy follow?', whyItMatters: 'Guides hooks, captions, and targeting.', answeredPattern: /\b(targeting\s+|audience:|brand\s+voice:)\b/i },
      { key: 'account_access', label: 'Account access & approval workflow', impact: 'medium', impactArea: 'deliverability', weight: 12, question: 'How will account access, scheduling tools, and post approvals be handled?', whyItMatters: 'Avoids missed publishing windows.', answeredPattern: /\b(meta\s+business\s+suite|buffer|hootsuite|approval\s+flow)\b/i },
      { key: 'analytics_reporting', label: 'KPIs & reporting cadence', impact: 'medium', impactArea: 'scope', weight: 12, question: 'Which metrics matter and how often should reports be shared?', whyItMatters: 'Sets fair success evaluation without promising virality.', answeredPattern: /\b(weekly\s+report|monthly\s+report|roas|ctr|kpi)\b/i },
      { key: 'duration', label: 'Campaign duration / contract term', impact: 'high', impactArea: 'timeline', weight: 10, question: 'Is this a one-off campaign or ongoing monthly retainer?', whyItMatters: 'Scopes pricing and cancellation terms.', answeredPattern: /\b(\d+\s*month\s+retainer|one[- ]time\s+campaign)\b/i },
    ],
    productionSteps: [
      { title: 'Audit accounts & goals', description: 'Review existing channels, audience signals, and baseline metrics.' },
      { title: 'Define content pillars & calendar', description: 'Map topics, hooks, posting cadence, and approval checkpoints.' },
      { title: 'Produce copy & creative briefs', description: 'Draft captions, hashtags, CTAs, and coordinate design/video workstreams.' },
      { title: 'Client approval & scheduling', description: 'Schedule approved assets only after explicit sign-off.' },
      { title: 'Reporting & optimization', description: 'Summarize observed metrics without promising guaranteed virality.' },
    ],
    promptTemplateSections: [
      { id: 'platform_strategy', title: 'Platform Strategy' },
      { id: 'content_deliverables', title: 'Content Deliverables' },
      { id: 'publishing', title: 'Publishing & Scheduling Requirements' },
      { id: 'copy_reqs', title: 'Copy & Brand Voice Requirements' },
      { id: 'approval', title: 'Approval Workflow' },
      { id: 'reporting', title: 'Reporting & KPI Requirements' },
    ],
    dependsOnIfPresent: ['graphic_design', 'video_creator', 'branding'],
  },
  {
    id: 'branding',
    label: 'Branding & Visual Identity',
    shortLabel: 'Branding',
    subServices: ['Logo systems', 'Brand strategy', 'Brand guidelines', 'Typography systems', 'Colour palettes', 'Visual identity', 'Product packaging', 'Rebranding'],
    keywords: [
      { pattern: /\b(brand\s+identity|brand\s+kit|brand\s+guidelines|logo\s+design|logo|rebrand|typography|colour\s+palette|color\s+palette|visual\s+identity)\b/i, weight: 5, label: 'branding' },
    ],
    fields: [
      { key: 'brand_name', label: 'Brand name & industry', impact: 'high', impactArea: 'scope', weight: 20, question: 'What is the exact brand name, tagline (if any), and industry?', whyItMatters: 'Core identity anchor.', answeredPattern: /\b(brand\s+name:|tagline:|for\s+a\s+[a-z]+\s+brand)\b/i },
      { key: 'deliverable_set', label: 'Logo variations & guideline scope', impact: 'high', impactArea: 'pricing', weight: 20, question: 'Which variations (primary/secondary/monogram) and guideline pages are needed?', whyItMatters: 'Distinguishes logo-only vs full identity system.', answeredPattern: /\b(primary\s+logo|brand\s+book|style\s+guide|color\s+palette\s+included)\b/i },
      { key: 'audience_personality', label: 'Audience & brand personality', impact: 'medium', impactArea: 'scope', weight: 15, question: 'Who is your audience and what 3–5 concrete brand traits apply?', whyItMatters: 'Replaces vague adjectives.', answeredPattern: /\b(target\s+audience:|positioning:)\b/i },
      { key: 'references', label: 'Reference brands & visual likes/dislikes', impact: 'medium', impactArea: 'scope', weight: 15, question: 'Share 2–3 admired competitor/non-competitor brands.', whyItMatters: 'Focuses concept direction early.', answeredPattern: /\b(https?:\/\/|reference\s+logo)\b/i },
      { key: 'formats_rights', label: 'Vector formats & trademark/usage rights', impact: 'high', impactArea: 'deliverability', weight: 15, question: 'Required vector formats (SVG/EPS/AI/PDF) and usage rights?', whyItMatters: 'Trademark/commercial handoff must be clear.', answeredPattern: /\b(svg|eps|ai|vector|full\s+ownership)\b/i },
      { key: 'deadline', label: 'Deadline & revision rounds', impact: 'high', impactArea: 'timeline', weight: 15, question: 'Target completion date and included concept/revision rounds?', whyItMatters: 'Protects schedule.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|\d+\s*revisions?)\b/i },
    ],
    productionSteps: [
      { title: 'Discovery & positioning', description: 'Capture brand name, audience, industry, and reference cues.' },
      { title: 'Concept exploration', description: 'Draft approved number of logo/identity directions.' },
      { title: 'System refinement', description: 'Lock typography, palette, usage rules, and lockups.' },
      { title: 'Export & brand kit handover', description: 'Deliver approved vector/raster formats and guideline PDF.' },
    ],
    promptTemplateSections: [
      { id: 'brand_brief', title: 'Brand Strategy Brief' },
      { id: 'identity_system', title: 'Identity System Deliverables' },
      { id: 'color_type', title: 'Color & Typography Requirements' },
      { id: 'handover', title: 'File Formats, Rights & Acceptance' },
    ],
  },
  {
    id: 'three_d_animation',
    label: '3D & Animation',
    shortLabel: '3D & Animation',
    subServices: ['3D product modelling', 'Character modelling', 'Product rendering', 'Architecture visualization', 'Interior visualization', '2D animation', '3D animation', 'VFX', 'Compositing', 'Motion design'],
    keywords: [
      { pattern: /\b(3d\s+model|3d\s+render|3d\s+animation|2d\s+animation|character\s+model|architecture\s+visual|interior\s+visual|vfx|compositing|blender|unreal|maya)\b/i, weight: 5, label: '3D/animation' },
    ],
    fields: [
      { key: 'asset_specs', label: 'Model/animation count & poly/rig specs', impact: 'high', impactArea: 'pricing', weight: 25, question: 'How many 3D models/shots/seconds of animation, and real-time vs offline render?', whyItMatters: 'Drives modeling, rigging, and render cost.', answeredPattern: /\b(\d+\s*(?:models?|renders?|shots?)|low[- ]poly|high[- ]poly)\b/i },
      { key: 'references', label: 'CAD/blueprints/reference photos', impact: 'high', impactArea: 'deliverability', weight: 25, question: 'Are blueprints, measurements, or reference sheets available?', whyItMatters: 'Prevents rework on proportions.', answeredPattern: /\b(cad|blueprint|dimensions\s+attached)\b/i },
      { key: 'output_format', label: 'File formats & render resolution', impact: 'high', impactArea: 'deliverability', weight: 25, question: 'Required formats (.glb/.fbx/.blend/MP4/EXR) and resolution?', whyItMatters: 'Determines pipeline compatibility.', answeredPattern: /\b(\.glb|\.fbx|\.blend|\.obj|4k|1080p)\b/i },
      { key: 'deadline', label: 'Deadline & revision rounds', impact: 'high', impactArea: 'timeline', weight: 25, question: 'Target delivery date and feedback stages?', whyItMatters: 'Render queues need lead time.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|\d+\s*revisions?)\b/i },
    ],
    productionSteps: [
      { title: 'Reference & blockout', description: 'Confirm proportions and composition before detailing.' },
      { title: 'Modeling / rigging / animation', description: 'Build assets matching approved polycount/style.' },
      { title: 'Lookdev & lighting', description: 'Approve textures, shaders, and preview renders.' },
      { title: 'Final render & delivery', description: 'Export approved meshes/videos and run QA.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: '3D / Animation Scope' },
      { id: 'specs', title: 'Asset, Polycount & Render Specifications' },
      { id: 'pipeline', title: 'Production Stages & Acceptance' },
    ],
  },
  {
    id: 'audio_podcast',
    label: 'Voiceover, Audio & Podcast',
    shortLabel: 'Voice & Audio',
    subServices: ['Voiceovers', 'Commercial narration', 'Podcast editing', 'Audiobook & e-learning voice', 'Dubbing', 'Audio cleaning & restoration', 'SFX & mixing', 'Broadcast mastering'],
    keywords: [
      { pattern: /\b(voiceover|voice[- ]over|voice\s+artist|voice\s+recording|narration|audiobook|dubbing|podcast|audio\s+edit|audio\s+clean|mastering|transcription|sound\s+mixing|jingle|ivr|lufs)\b/i, weight: 5, label: 'voice/audio' },
    ],
    fields: [
      { key: 'episode_count_duration', label: 'Word count, episode count & target runtime', impact: 'high', impactArea: 'pricing', weight: 22, question: 'What is the exact script word count, episode count, or raw/finished audio duration?', whyItMatters: 'Voiceover pacing and podcast editing effort scale directly with runtime/words.', answeredPattern: /\b(\d+\s*episodes?|\d{2,5}\s*words?|\d+\s*(?:sec|seconds?|min|minute|mins|hr|hour)s?\s*(?:audio|voice|podcast)?)\b/i },
      { key: 'language_tone_pronunciation', label: 'Language, accent, tone & pronunciation guide', impact: 'high', impactArea: 'scope', weight: 18, question: 'Which language/accent, vocal tone, and phonetic pronunciation notes apply?', whyItMatters: 'Prevents re-recording due to mismatched brand names or vocal delivery.', answeredPattern: /\b(pronunciation|phonetic|hindi|english|hinglish|american|british|neutral\s+accent|script\s+locked)\b/i },
      { key: 'tracks_cleanup', label: 'Stems, noise cleanup & loudness (LUFS) target', impact: 'medium', impactArea: 'deliverability', weight: 18, question: 'Do you need dry voice stems, processed mix, music/SFX ducking, and a specific LUFS target?', whyItMatters: 'Defines audio restoration, mastering, and broadcast compliance.', answeredPattern: /\b(lufs|wav\s+stems|multi[- ]track|dry\s+stems|processed\s+mix)\b/i },
      { key: 'output_format', label: 'Audio format, sample rate & bit depth', impact: 'high', impactArea: 'deliverability', weight: 16, question: 'Required delivery format (48kHz/24-bit WAV vs 320kbps MP3)?', whyItMatters: 'Ensures compatibility with video timelines, Spotify/Apple Podcasts, or IVR.', answeredPattern: /\b(wav|mp3|flac|48\s*khz|44\.1\s*khz|24[- ]?bit)\b/i },
      { key: 'usage_rights_retakes', label: 'Broadcast/paid-ad usage rights & retake policy', impact: 'high', impactArea: 'pricing', weight: 14, question: 'Where will the audio run (organic vs paid ads/broadcast) and how many script vs tone pickups are included?', whyItMatters: 'Commercial buyout rights and script changes after recording carry separate fees.', answeredPattern: /\b(commercial\s+rights|buyout|organic\s+only|paid\s+ads|\d+\s*retakes?)\b/i },
      { key: 'deadline', label: 'Delivery deadline', impact: 'high', impactArea: 'timeline', weight: 12, question: 'Exact delivery deadline and timezone?', whyItMatters: 'Schedules studio booth and mastering queue.', answeredPattern: /\b(\d{4}-\d{2}-\d{2})\b/i },
    ],
    productionSteps: [
      { title: 'Lock script & pronunciation', description: 'Verify final script copy, proper-noun phonetics, and target runtime.' },
      { title: 'Record / ingest raw stems', description: 'Capture room-treated vocal takes or inspect client raw tracks.' },
      { title: 'Cleanup, pacing & dialogue edit', description: 'De-noise, de-click, balance breath control, and tighten pacing.' },
      { title: 'Mix, master & loudness QA', description: 'Normalize to platform LUFS ceiling and export approved WAV/MP3 stems.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'Voice & Audio Brief' },
      { id: 'copy_brand', title: 'Script, Language & Pronunciation Guide' },
      { id: 'specs', title: 'Recording Stems, Sample Rate & LUFS Specs' },
      { id: 'acceptance', title: 'Usage Rights & Acceptance Criteria' },
    ],
  },
  {
    id: 'writing_docs',
    label: 'Writing & Documentation',
    shortLabel: 'Writing & Docs',
    subServices: ['Blog writing', 'Articles', 'Website content', 'Technical documentation', 'Script writing', 'Research writing', 'Resume writing', 'Copywriting', 'Presentations', 'Proofreading', 'Editing'],
    keywords: [
      { pattern: /\b(blog\s+post|article|technical\s+doc|documentation|script\s+writ|copywrit|resume\s+writ|proofread|research\s+paper|whitepaper)\b/i, weight: 5, label: 'writing/docs' },
    ],
    fields: [
      { key: 'word_count', label: 'Word/page count & piece quantity', impact: 'high', impactArea: 'pricing', weight: 30, question: 'How many pieces and target word/page count per piece?', whyItMatters: 'Primary writing pricing driver.', answeredPattern: /\b(\d{3,5}\s*words?|\d+\s*(?:blogs?|articles?|pages?))\b/i },
      { key: 'audience_tone', label: 'Audience, tone & SEO keywords', impact: 'medium', impactArea: 'scope', weight: 25, question: 'Target reader, tone of voice, and required keywords/style guide?', whyItMatters: 'Keeps drafts aligned on first pass.', answeredPattern: /\b(style\s+guide|keywords?:|audience:)\b/i },
      { key: 'research_sources', label: 'Research & citation requirements', impact: 'medium', impactArea: 'deliverability', weight: 25, question: 'Are SME interviews or external citation standards required?', whyItMatters: 'Controls fact-checking scope.', answeredPattern: /\b(apa|mla|sources\s+provided|sme\s+interview)\b/i },
      { key: 'deadline', label: 'Deadline & revision rounds', impact: 'high', impactArea: 'timeline', weight: 20, question: 'Target delivery date and included revision rounds?', whyItMatters: 'Scopes turnaround.', answeredPattern: /\b(\d{4}-\d{2}-\d{2}|\d+\s*revisions?)\b/i },
    ],
    productionSteps: [
      { title: 'Outline & research', description: 'Approve structure and sources before full drafting.' },
      { title: 'Draft & fact-check', description: 'Write deliverable against approved brief and tone.' },
      { title: 'Proofread & deliver', description: 'Complete approved revisions and deliver final format.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'Editorial Brief' },
      { id: 'specs', title: 'Word Count, Tone & Citation Rules' },
      { id: 'acceptance', title: 'Acceptance Criteria' },
    ],
  },
  {
    id: 'ai_data_automation',
    label: 'AI, Data & Automation',
    shortLabel: 'AI, Data & Auto',
    subServices: ['AI chatbot creation', 'AI agent development', 'LLM integration', 'Workflow automation', 'Data analysis', 'Data visualization', 'Dashboard creation', 'Data cleaning', 'AI content production', 'Custom AI applications'],
    keywords: [
      { pattern: /\b(ai\s+chatbot|ai\s+agent|llm|openai|gemini\s+api|zapier|make\.com|n8n|workflow\s+automation|data\s+analysis|data\s+clean|power\s+bi|tableau|rag|ml\s+model)\b/i, weight: 5, label: 'AI/data/automation' },
    ],
    fields: [
      { key: 'data_access', label: 'Data sources, privacy & volume', impact: 'high', impactArea: 'deliverability', weight: 30, question: 'What exact data sources, formats, privacy/PII constraints, and volume apply?', whyItMatters: 'Determines pipeline design and compliance.', answeredPattern: /\b(csv|sql|bigquery|snowflake|api\s+docs\s+provided|pii[- ]free)\b/i },
      { key: 'model_budget', label: 'LLM/infra budget & latency target', impact: 'high', impactArea: 'pricing', weight: 25, question: 'Who pays API/cloud usage fees, and what latency/accuracy targets apply?', whyItMatters: 'Ongoing token/compute costs must be agreed.', answeredPattern: /\b(monthly\s+api\s+budget|self[- ]hosted\s+model)\b/i },
      { key: 'evaluation', label: 'Evaluation metrics & fallback rules', impact: 'high', impactArea: 'scope', weight: 25, question: 'How will output quality, hallucinations, and fallback behavior be evaluated?', whyItMatters: 'AI systems cannot promise 100% accuracy.', answeredPattern: /\b(eval\s+set|human[- ]in[- ]the[- ]loop)\b/i },
      { key: 'deadline', label: 'Delivery deadline', impact: 'high', impactArea: 'timeline', weight: 20, question: 'Target prototype vs production deadline?', whyItMatters: 'Sets realistic rollout phases.', answeredPattern: /\b(\d{4}-\d{2}-\d{2})\b/i },
    ],
    productionSteps: [
      { title: 'Data & privacy audit', description: 'Validate sample data, access rules, and redaction requirements.' },
      { title: 'Prototype & eval harness', description: 'Build baseline workflow with deterministic schema checks.' },
      { title: 'Integrate & monitor', description: 'Wire error handling, rate limits, and logging.' },
      { title: 'Handover & docs', description: 'Deliver runbooks, prompts, and evaluation report.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'AI / Data Project Scope' },
      { id: 'data_pipeline', title: 'Data Sources, Privacy & Evaluation' },
      { id: 'ops', title: 'Cost Controls, Fallbacks & Acceptance' },
    ],
  },
  {
    id: 'consulting_other',
    label: 'Consulting & Other Services',
    shortLabel: 'Consulting / Other',
    subServices: ['Business consulting', 'Technical consulting', 'Research', 'Strategy', 'Training', 'Tutoring', 'Custom projects'],
    keywords: [
      { pattern: /\b(consult(?:ing)?|strategy|audit|training|tutor(?:ing)?|workshop|advisory|custom\s+project)\b/i, weight: 3, label: 'consulting' },
    ],
    fields: [
      { key: 'objective', label: 'Business problem & concrete outcome', impact: 'high', impactArea: 'scope', weight: 30, question: 'What specific problem should this engagement solve and what deliverable proves completion?', whyItMatters: 'Avoids open-ended advisory scope.', answeredPattern: /\b(deliverable:|outcome:|goal:)\b/i },
      { key: 'sessions_hours', label: 'Session count / scope cap', impact: 'high', impactArea: 'pricing', weight: 30, question: 'How many workshops, sessions, or deliverable documents are included?', whyItMatters: 'Bounds consulting time.', answeredPattern: /\b(\d+\s*(?:sessions?|workshops?|calls?|reports?))\b/i },
      { key: 'stakeholders', label: 'Stakeholders & access', impact: 'medium', impactArea: 'deliverability', weight: 20, question: 'Who attends sessions and provides necessary context?', whyItMatters: 'Avoids scheduling bottlenecks.', answeredPattern: /\b(stakeholder|team\s+of\s+\d+)\b/i },
      { key: 'deadline', label: 'Engagement window / deadline', impact: 'high', impactArea: 'timeline', weight: 20, question: 'Start and end date expectations?', whyItMatters: 'Protects calendar availability.', answeredPattern: /\b(\d{4}-\d{2}-\d{2})\b/i },
    ],
    productionSteps: [
      { title: 'Discovery call & goal lock', description: 'Confirm scope boundaries and success metrics.' },
      { title: 'Analysis & draft findings', description: 'Synthesize findings grounded in verified inputs.' },
      { title: 'Review & handover', description: 'Deliver agreed recommendations/training materials.' },
    ],
    promptTemplateSections: [
      { id: 'overview', title: 'Engagement Scope' },
      { id: 'deliverables', title: 'Sessions, Reports & Acceptance' },
    ],
  },
];

export function registerServiceCategory(
  definition: ServiceCategoryDefinition,
  options?: { allowOverride?: boolean }
): void {
  const isBuiltIn = BASE_SERVICE_CATEGORIES.some((c) => c.id === definition.id);
  if (isBuiltIn && !options?.allowOverride) {
    throw new Error(`Cannot overwrite built-in service category "${definition.id}".`);
  }
  if (!CUSTOM_REGISTRY.has(definition.id) && CUSTOM_REGISTRY.size >= MAX_CUSTOM_CATEGORIES) {
    const oldest = CUSTOM_REGISTRY.keys().next().value;
    if (oldest) CUSTOM_REGISTRY.delete(oldest);
  }
  CUSTOM_REGISTRY.set(definition.id, definition);
}

export function clearCustomServiceCategories(): void {
  CUSTOM_REGISTRY.clear();
}

export function getAllServiceCategories(): ServiceCategoryDefinition[] {
  const map = new Map<string, ServiceCategoryDefinition>();
  for (const base of BASE_SERVICE_CATEGORIES) map.set(base.id, base);
  for (const [id, custom] of CUSTOM_REGISTRY.entries()) map.set(id, custom);
  return Array.from(map.values());
}

export function getServiceCategoryById(id: string): ServiceCategoryDefinition | undefined {
  return CUSTOM_REGISTRY.get(id) ?? BASE_SERVICE_CATEGORIES.find((c) => c.id === id);
}
