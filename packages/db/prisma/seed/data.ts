// Curated political content lives here as literal text — political
// questions/topics/party platforms need to read as plausible civic content,
// not generic lorem ipsum, so these are hand-authored. Generic filler
// (names, locations, bios) uses @faker-js/faker for volume/variety.
import { faker } from '@faker-js/faker'

faker.seed(20260727) // deterministic across re-runs

export { faker }

// Anchors every "N days ago" / faker.date.recent() call to a fixed point
// instead of the real wall clock. Without this, re-running the seed on a
// different calendar day shifts every absolute timestamp by the elapsed
// days — screenshots and any test asserting on rendered dates would drift
// even though the faker seed above keeps content/ordering stable.
export const SEED_NOW = new Date('2026-07-27T12:00:00.000Z')

export const TOPICS = [
  { slug: 'economy', name: 'Economy', description: 'Jobs, wages, taxation and fiscal policy.' },
  { slug: 'healthcare', name: 'Healthcare', description: 'Health coverage, cost and delivery reform.' },
  { slug: 'environment', name: 'Environment', description: 'Climate policy and environmental protection.' },
  { slug: 'education', name: 'Education', description: 'Public schooling, higher ed and student debt.' },
  { slug: 'foreign-policy', name: 'Foreign Policy', description: 'Diplomacy, trade and international security.' },
  { slug: 'technology-privacy', name: 'Technology & Privacy', description: 'Data privacy, AI policy and digital rights.' },
] as const

export const BLOG_CATEGORIES = [
  { slug: 'blog-news', name: 'News' },
  { slug: 'blog-buzz', name: 'Buzz' },
  { slug: 'blog-ideas', name: 'Ideas' },
  { slug: 'blog-proposals', name: 'Proposals' },
  { slug: 'blog-opinions', name: 'Opinions' },
  { slug: 'blog-funny', name: 'Funny' },
  { slug: 'blog-announcements', name: 'Announcements' },
] as const

export const STORY_SEEDS = [
  {
    categorySlug: 'blog-news',
    title: 'Campaigns bring neighborhood listening tour to six cities',
    body:
      'Candidates from across the platform are taking the campaign conversation into libraries, union halls, schools, and neighborhood centers this month.\n\nEach stop will publish a written recap, the questions residents asked, and concrete follow-up commitments so participation produces a durable public record.',
    tagSlugs: ['economy', 'education'],
  },
  {
    categorySlug: 'blog-buzz',
    title: 'The five questions candidates cannot stop talking about',
    body:
      'This week’s most discussed questions cut across wages, healthcare costs, student debt, privacy, and the pace of climate investment.\n\nThe interesting signal is not that everyone agrees. It is that candidates are getting more specific about tradeoffs and giving voters clearer positions to compare.',
    tagSlugs: ['economy', 'healthcare', 'technology-privacy'],
  },
  {
    categorySlug: 'blog-ideas',
    title: 'What if every federal program shipped with a public scorecard?',
    body:
      'A useful public scorecard would begin with a small set of promised outcomes, publish the underlying data, and show progress without burying residents in agency jargon.\n\nThe goal is not another dashboard. It is a compact accountability agreement that lets anyone see whether a program is working and what will change when it is not.',
    tagSlugs: ['technology-privacy', 'economy'],
  },
  {
    categorySlug: 'blog-proposals',
    title: 'A practical plan for lowering the cost of primary care',
    body:
      'This proposal combines transparent cash prices, expanded community health centers, simpler enrollment, and incentives for preventative visits before problems become emergencies.\n\nIt would phase in region by region, publish access and outcome measures quarterly, and require an independent review before national expansion.',
    tagSlugs: ['healthcare', 'economy'],
  },
  {
    categorySlug: 'blog-opinions',
    title: 'Political disagreement works better when claims stay testable',
    body:
      'Strong opinions are part of democratic life. The problem begins when a position becomes impossible to question, measure, or revise.\n\nCandidates should say what evidence could change their minds, distinguish values from factual claims, and correct the record plainly when new information arrives.',
    tagSlugs: ['education', 'technology-privacy'],
  },
  {
    categorySlug: 'blog-funny',
    title: 'Official ranking of campaign snacks by filibuster durability',
    body:
      'Trail mix has excellent floor time but creates unacceptable raisin controversy. Pretzels poll well until the water runs out. A banana is efficient but politically vulnerable after fifteen minutes in a canvas tote.\n\nThe unity ticket is peanut butter crackers, with an allergy-safe coalition partner available at every event.',
    tagSlugs: ['economy'],
  },
  {
    categorySlug: 'blog-announcements',
    title: 'Stories are now open to every active campaign',
    body:
      'The new Stories section is live. Active campaigns can publish titled, categorized long-form posts with a dedicated thumbnail, civic-topic tags, and optional video.\n\nAnnouncements remain reserved for platform administrators. Every story also appears as a summary in the River and opens into the universal post detail experience.',
    tagSlugs: ['technology-privacy'],
  },
] as const

export type QuestionSeed = {
  code: string
  version: number
  wording: string
  answerType:
    | 'SINGLE_CHOICE'
    | 'MULTIPLE_CHOICE'
    | 'YES_NO'
    | 'SCALE'
    | 'RANKING'
    | 'SHORT_TEXT'
    | 'LONG_TEXT'
    | 'NUMERIC'
  optionsJson?: unknown
  topicSlug: (typeof TOPICS)[number]['slug']
  status: 'DRAFT' | 'EDITORIAL_REVIEW' | 'ACTIVE' | 'REVISED' | 'DEPRECATED' | 'RESTRICTED'
}

export const QUESTIONS: QuestionSeed[] = [
  {
    code: 'min-wage-support',
    version: 1,
    wording: 'Do you support raising the federal minimum wage?',
    answerType: 'YES_NO',
    topicSlug: 'economy',
    status: 'ACTIVE',
  },
  {
    code: 'healthcare-reform-preference',
    version: 1,
    wording: 'Which best describes your view on healthcare reform?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'public-option', label: 'Support a public option' },
      { value: 'universal', label: 'Support universal single-payer' },
      { value: 'market', label: 'Support market-based reform' },
      { value: 'status-quo', label: 'Keep the current system' },
    ],
    topicSlug: 'healthcare',
    status: 'ACTIVE',
  },
  {
    code: 'climate-urgency',
    version: 1,
    wording: 'On a scale of 1-5, how urgent is climate action to you?',
    answerType: 'SCALE',
    optionsJson: { min: 1, max: 5 },
    topicSlug: 'environment',
    status: 'ACTIVE',
  },
  {
    // Versioning example: v1 was deprecated after wording was judged
    // leading; v2 is the active replacement. Answers already recorded
    // against v1 stay pinned to it (05_DOMAIN_MODEL.md).
    code: 'student-debt-policy',
    version: 1,
    wording: 'Should the government forgive all student loan debt?',
    answerType: 'YES_NO',
    topicSlug: 'education',
    status: 'DEPRECATED',
  },
  {
    code: 'student-debt-policy',
    version: 2,
    wording: 'Which approach to student debt do you support?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'full-forgiveness', label: 'Full forgiveness' },
      { value: 'partial-forgiveness', label: 'Partial forgiveness with income caps' },
      { value: 'refinancing', label: 'Refinancing support only, no forgiveness' },
      { value: 'no-action', label: 'No federal action' },
    ],
    topicSlug: 'education',
    status: 'ACTIVE',
  },
  {
    code: 'trade-policy-priorities',
    version: 1,
    wording: 'Which trade policy priorities matter most to you?',
    answerType: 'MULTIPLE_CHOICE',
    optionsJson: [
      { value: 'domestic-manufacturing', label: 'Protect domestic manufacturing' },
      { value: 'lower-consumer-prices', label: 'Lower consumer prices' },
      { value: 'ally-relationships', label: 'Strengthen ally relationships' },
      { value: 'labor-standards', label: 'Enforce labor standards abroad' },
    ],
    topicSlug: 'foreign-policy',
    status: 'ACTIVE',
  },
  {
    code: 'data-privacy-priority',
    version: 1,
    wording: 'How important is stronger federal data privacy regulation to you?',
    answerType: 'SCALE',
    optionsJson: { min: 1, max: 5 },
    topicSlug: 'technology-privacy',
    status: 'ACTIVE',
  },
  {
    code: 'ai-regulation-approach',
    version: 1,
    wording: 'Rank these AI regulation approaches in order of preference.',
    answerType: 'RANKING',
    optionsJson: [
      { value: 'federal-agency', label: 'New federal regulatory agency' },
      { value: 'existing-agencies', label: 'Extend existing agency authority' },
      { value: 'industry-self-regulation', label: 'Industry self-regulation' },
      { value: 'international-treaty', label: 'International treaty framework' },
    ],
    topicSlug: 'technology-privacy',
    status: 'ACTIVE',
  },
  {
    code: 'top-economic-concern',
    version: 1,
    wording: 'In one sentence, what is your top economic concern right now?',
    answerType: 'SHORT_TEXT',
    topicSlug: 'economy',
    status: 'ACTIVE',
  },
  {
    code: 'healthcare-personal-story',
    version: 1,
    wording: 'Share a personal experience that shapes your view on healthcare policy.',
    answerType: 'LONG_TEXT',
    topicSlug: 'healthcare',
    status: 'ACTIVE',
  },
  {
    code: 'years-in-public-service',
    version: 1,
    wording: 'How many years have you been involved in civic or public service work?',
    answerType: 'NUMERIC',
    topicSlug: 'economy',
    status: 'ACTIVE',
  },
  {
    code: 'immigration-policy-draft',
    version: 1,
    wording: 'Draft: should border processing capacity be expanded?',
    answerType: 'YES_NO',
    topicSlug: 'foreign-policy',
    status: 'DRAFT',
  },
  {
    code: 'school-choice-review',
    version: 1,
    wording: 'Do you support expanding school choice / voucher programs?',
    answerType: 'YES_NO',
    topicSlug: 'education',
    status: 'EDITORIAL_REVIEW',
  },
  {
    code: 'renewable-energy-timeline',
    version: 1,
    wording: 'What is a realistic national timeline for majority-renewable electricity?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: '2030', label: 'By 2030' },
      { value: '2040', label: 'By 2040' },
      { value: '2050', label: 'By 2050' },
      { value: 'no-target', label: 'No fixed target' },
    ],
    topicSlug: 'environment',
    status: 'ACTIVE',
  },
  // Standard onboarding poll (slug: political-direction) — PUBLIC disclosure
  // so answers surface on every candidate headquarters.
  {
    code: 'political-spectrum',
    version: 1,
    wording: 'Where do you place yourself on the political spectrum?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'left', label: 'Left', shortLabel: 'Left' },
      { value: 'center-left', label: 'Center-left', shortLabel: 'Center-left' },
      { value: 'center', label: 'Center', shortLabel: 'Center' },
      { value: 'center-right', label: 'Center-right', shortLabel: 'Center-right' },
      { value: 'right', label: 'Right', shortLabel: 'Right' },
      { value: 'other', label: 'Other / prefer not to say', shortLabel: 'Other' },
    ],
    topicSlug: 'economy',
    status: 'ACTIVE',
  },
  {
    code: 'economic-role-of-government',
    version: 1,
    wording: 'What role should government play in the economy?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      {
        value: 'active-redistribution',
        label: 'Active: tax, spend, and redistribute for equity',
        shortLabel: 'Redistribute',
      },
      {
        value: 'strong-regulation',
        label: 'Strong regulation with a mixed economy',
        shortLabel: 'Regulate',
      },
      {
        value: 'limited-intervention',
        label: 'Limited intervention; mostly free markets',
        shortLabel: 'Limited',
      },
      {
        value: 'minimal-government',
        label: 'Minimal government; maximize private choice',
        shortLabel: 'Minimal',
      },
    ],
    topicSlug: 'economy',
    status: 'ACTIVE',
  },
  {
    code: 'social-change-pace',
    version: 1,
    wording: 'How quickly should society pursue major social and cultural change?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'rapid', label: 'Rapid — push reform now', shortLabel: 'Rapid' },
      { value: 'steady', label: 'Steady — reform with broad consensus', shortLabel: 'Steady' },
      { value: 'cautious', label: 'Cautious — preserve existing norms', shortLabel: 'Cautious' },
      { value: 'resist', label: 'Resist — roll back recent changes', shortLabel: 'Resist' },
    ],
    topicSlug: 'education',
    status: 'ACTIVE',
  },
  {
    code: 'climate-priority',
    version: 1,
    wording: 'How should climate action rank among national priorities?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'existential', label: 'Existential — reorganize policy around climate', shortLabel: 'Existential' },
      { value: 'high', label: 'High — major investments and regulation now', shortLabel: 'High' },
      { value: 'balanced', label: 'Balanced with growth and energy reliability', shortLabel: 'Balanced' },
      { value: 'secondary', label: 'Secondary to jobs and affordability', shortLabel: 'Secondary' },
      { value: 'skeptical', label: 'Skeptical of aggressive climate mandates', shortLabel: 'Skeptical' },
    ],
    topicSlug: 'environment',
    status: 'ACTIVE',
  },
  {
    code: 'healthcare-approach',
    version: 1,
    wording: 'What is your preferred approach to health coverage?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'single-payer', label: 'Single-payer / Medicare for All', shortLabel: 'Single-payer' },
      { value: 'public-option', label: 'Public option alongside private plans', shortLabel: 'Public option' },
      { value: 'employer-based', label: 'Strengthen employer-based coverage', shortLabel: 'Employer' },
      { value: 'market', label: 'Market competition and consumer choice', shortLabel: 'Market' },
    ],
    topicSlug: 'healthcare',
    status: 'ACTIVE',
  },
  {
    code: 'immigration-stance',
    version: 1,
    wording: 'What should be the primary focus of immigration policy?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'expand', label: 'Expand legal pathways and resettlement', shortLabel: 'Expand' },
      { value: 'pathway', label: 'Pathway to status with enforcement', shortLabel: 'Pathway' },
      { value: 'enforce-first', label: 'Enforcement first, then reform', shortLabel: 'Enforce first' },
      { value: 'restrict', label: 'Tighten admissions and deportations', shortLabel: 'Restrict' },
    ],
    topicSlug: 'foreign-policy',
    status: 'ACTIVE',
  },
  {
    code: 'gun-policy',
    version: 1,
    wording: 'Where do you stand on firearms policy?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'strict', label: 'Strict licensing and assault-weapon limits', shortLabel: 'Strict' },
      { value: 'background', label: 'Universal background checks and red-flag laws', shortLabel: 'Background' },
      { value: 'status-quo', label: 'Keep current federal baseline', shortLabel: 'Status quo' },
      { value: 'expand-rights', label: 'Expand carry and ownership rights', shortLabel: 'Expand rights' },
    ],
    topicSlug: 'education',
    status: 'ACTIVE',
  },
  {
    code: 'foreign-policy-posture',
    version: 1,
    wording: 'What foreign-policy posture should the United States take?',
    answerType: 'SINGLE_CHOICE',
    optionsJson: [
      { value: 'internationalist', label: 'Deep alliances and global leadership', shortLabel: 'Alliances' },
      { value: 'selective', label: 'Selective engagement where interests are clear', shortLabel: 'Selective' },
      { value: 'restrain', label: 'Restrain overseas commitments', shortLabel: 'Restrain' },
      { value: 'america-first', label: 'America First — prioritize domestic strength', shortLabel: 'America First' },
    ],
    topicSlug: 'foreign-policy',
    status: 'ACTIVE',
  },
]

export const PARTIES = [
  {
    handle: 'progressive-coalition',
    name: 'Progressive Coalition',
    platformStatement:
      'Building an economy that works for working people — universal healthcare, aggressive climate action, and campaign finance reform.',
  },
  {
    handle: 'liberty-alliance',
    name: 'Liberty Alliance',
    platformStatement:
      'Limited government, lower taxes, and individual liberty. We trust people over bureaucracy.',
  },
  {
    handle: 'common-ground',
    name: 'Common Ground Party',
    platformStatement:
      'Pragmatic, cross-partisan solutions. We believe most Americans agree more than the loudest voices suggest.',
  },
  {
    handle: 'green-future',
    name: 'Green Future Party',
    platformStatement:
      'Climate action is the defining issue of this generation. Every policy starts from environmental sustainability.',
  },
  {
    handle: 'workers-unity',
    name: 'Workers Unity',
    platformStatement:
      'Labor power, living wages, and public ownership of essential services. Politics should answer to workers, not donors.',
  },
  {
    handle: 'tech-forward',
    name: 'Tech Forward Alliance',
    platformStatement:
      'Build the future with open markets, STEM education, and smart regulation of AI and privacy — not fear of progress.',
  },
  {
    handle: 'faith-family',
    name: 'Faith & Family Alliance',
    platformStatement:
      'Protect religious liberty, strengthen families, and keep community values at the center of public life.',
  },
] as const

export const DEBATE_TOPICS = [
  'Healthcare policy and the future of coverage',
  'Economic recovery and the middle class',
  'Climate action versus economic growth',
  'Immigration reform and border policy',
  'Education funding and school choice',
] as const

export const POST_MEDIA_BY_WEIGHT: Array<'NONE' | 'IMAGE' | 'VIDEO'> = [
  'NONE',
  'NONE',
  'NONE',
  'IMAGE',
  'IMAGE',
  'VIDEO',
  'NONE',
]

export function pickN<T>(arr: readonly T[], n: number): T[] {
  return faker.helpers.arrayElements(arr as T[], n)
}

export function daysAgo(n: number): Date {
  const d = new Date(SEED_NOW)
  d.setDate(d.getDate() - n)
  return d
}

export function placeholderPortrait(seed: string): string {
  // picsum.photos is a widely-used stable placeholder image service — fine
  // for dev seed data, not presented as anything but a placeholder.
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/400/400`
}

export function placeholderBanner(seed: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}-wide/1200/675`
}
