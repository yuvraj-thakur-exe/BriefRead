import type { BriefResponse } from '@/lib/schemas/brief';

/**
 * RK Mega Store stress-test fixture containing conflicting traffic vs zero-ad-spend statements,
 * fee-free payment gateway expectation, missing delivery/catalogue decisions, and subjective style wording.
 */
export const RK_MEGA_STORE_REQUEST = `We need a website for RK Mega Store to sell groceries and household products online. Make sure the website gets at least 10,000 visitors in the first month. I don't want to spend money on advertising. Support UPI, cards, net banking, and wallets without transaction fees. Make the website look premium. We will share the product catalogue and delivery plan later.`;

export function createRkMegaStoreBrief(): BriefResponse {
  return {
    schema_version: '1.0',
    request_id: 'rk-mega-store-001',
    original_request: RK_MEGA_STORE_REQUEST,
    decision_gate: {
      project_type: 'website',
      ambiguity_severity: 4,
      has_clear_budget: false,
      has_hard_deadline: false,
      has_target_audience: true,
      has_deliverables: true,
      has_vague_adjectives: true,
      is_scope_creep_request: false,
    },
    confirmed_items: [
      {
        id: 'c1',
        category: 'Deliverable',
        detail: 'Online ecommerce website for RK Mega Store selling groceries and household products',
        source_quote: 'We need a website for RK Mega Store to sell groceries and household products online.',
        verified: true,
        span: { start: 0, end: 87, match_type: 'exact' },
      },
      {
        id: 'c2',
        category: 'Functionality',
        detail: 'Requested payment methods: UPI, cards, net banking, and wallets',
        source_quote: 'Support UPI, cards, net banking, and wallets without transaction fees.',
        verified: true,
        span: { start: 199, end: 269, match_type: 'exact' },
      },
    ],
    unclear_items: [
      {
        id: 'u1',
        term: 'premium',
        reason: 'Subjective visual descriptor without concrete typography, colors, or brand references.',
        source_quote: 'Make the website look premium.',
        span: { start: 270, end: 300, match_type: 'exact' },
      },
    ],
    missing_decisions: [
      {
        id: 'm1',
        field: 'Payment Gateway & Transaction Fee Policy',
        status: 'To be confirmed',
        why_it_matters: 'Standard gateways charge MDR fees; zero-fee online payments require merchant absorption or manual UPI.',
      },
      {
        id: 'm2',
        field: 'Delivery & Order Fulfillment Integration',
        status: 'To be confirmed',
        why_it_matters: 'Serviceable pin codes, courier partner, and flat vs zone delivery pricing are undefined.',
      },
      {
        id: 'm3',
        field: 'Product Catalogue Source',
        status: 'To be confirmed',
        why_it_matters: 'SKU list, prices, taxes, stock counts, and product photos are not yet provided.',
      },
      {
        id: 'm4',
        field: 'Project Budget Range',
        status: 'To be confirmed',
        why_it_matters: 'No development budget ceiling provided.',
      },
    ],
    definition_of_done: [
      {
        id: 'd1',
        text: 'RK Mega Store online storefront built for groceries and household products',
        derived_from_item_ids: ['c1'],
        checked: false,
      },
    ],
    client_questions: [
      {
        id: 'q1',
        question: 'How should the conflict between 10,000 first-month visitors and zero advertising spend be resolved?',
        priority: 'high',
        reason: 'Organic traffic alone cannot guarantee 10,000 monthly visitors.',
        source_refs: ['conf1'],
      },
      {
        id: 'q2',
        question: 'Will RK Mega Store use a standard-fee payment gateway, absorb fees, or start with manual UPI?',
        priority: 'high',
        reason: 'Online payment gateways charge transaction fees.',
        source_refs: ['m1'],
      },
    ],
    risk_alerts: [
      {
        id: 'r1',
        title: 'Unrealistic Zero-Fee Payment Requirement',
        severity: 'high',
        reason: 'Commercial payment gateways charge transaction fees across cards, wallets, and net banking.',
        source_quote: 'without transaction fees.',
      },
    ],
    conflicts: [
      {
        id: 'conf1',
        summary: 'Marketing Budget vs Traffic Target',
        source_quotes: [
          'Make sure the website gets at least 10,000 visitors in the first month.',
          "I don't want to spend money on advertising.",
        ],
      },
    ],
    validation_warnings: [],
    provider_metadata: {
      provider: 'fake',
      model: 'fixture-v1',
      schema_version: '1.0',
      prompt_version: '1.0.0',
      duration_ms: 1,
      attempts: 1,
    },
  };
}
