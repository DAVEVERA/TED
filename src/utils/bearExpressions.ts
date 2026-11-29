export type SpeakingPresenceState =
  | 'speaking'
  | 'thinking'
  | 'responding'
  | 'listening'
  | 'muted'
  | 'connecting'
  | 'idle';

export type BearAgentState = 'speaking' | 'thinking' | 'listening';

export type BearToneCategory =
  | 'warm'
  | 'excited'
  | 'questioning'
  | 'firm'
  | 'calm';

export interface BearExpressionOption<TId extends string = string> {
  id: TId;
  label: string;
  src: string;
}

const BEAR_FRAMES = [
  ['bear_12_001', 'Zwaaiend'],
  ['bear_12_002', 'Peinzend'],
  ['bear_12_003', 'Uitleggend'],
  ['bear_12_004', 'Vriendelijk'],
  ['bear_12_005', 'Enthousiast'],
  ['bear_12_006', 'Rustig'],
  ['bear_13_001', 'Warm'],
  ['bear_13_002', 'Vragend'],
  ['bear_13_003', 'Vertellend'],
  ['bear_13_004', 'Uitbundig'],
  ['bear_13_005', 'Vriendelijk'],
  ['bear_13_006', 'Aandachtig'],
  ['bear_14_001', 'Spraakzaam'],
  ['bear_14_002', 'Vragend'],
  ['bear_14_003', 'Zwaaiend'],
  ['bear_14_004', 'Oprecht'],
  ['bear_14_005', 'Uitleggend'],
  ['bear_14_006', 'Luisterend'],
  ['bear_15_001', 'Vriendelijk'],
  ['bear_15_002', 'Denkend'],
  ['bear_15_003', 'Enthousiast'],
  ['bear_15_004', 'Blij'],
  ['bear_15_005', 'Spraakzaam'],
  ['bear_15_006', 'Sceptisch'],
  ['bear_16_001', 'Vertellend'],
  ['bear_16_002', 'Nieuwsgierig'],
  ['bear_16_003', 'Vriendelijk'],
  ['bear_16_004', 'Luisterend'],
  ['bear_16_005', 'Enthousiast'],
  ['bear_16_006', 'Rustig'],
  ['bear_17_001', 'Uitleggend'],
  ['bear_17_002', 'Blij'],
  ['bear_17_003', 'Warm'],
  ['bear_17_004', 'Spraakzaam'],
  ['bear_17_005', 'Peinzend'],
  ['bear_17_006', 'Enthousiast'],
  ['bear_17_007', 'Vertellend'],
  ['bear_17_008', 'Uitbundig'],
  ['bear_17_009', 'Uitbundig'],
  ['bear_17_010', 'Enthousiast'],
  ['bear_17_011', 'Uitleggend'],
  ['bear_17_012', 'Vriendelijk'],
  ['bear_17_013', 'Verbaasd'],
  ['bear_17_014', 'Oprecht'],
  ['bear_17_015', 'Spraakzaam'],
  ['bear_17_016', 'Uitleggend'],
  ['bear_17_017', 'Uitleggend'],
  ['bear_17_018', 'Vertellend'],
  ['bear_17_019', 'Rustig'],
  ['bear_17_020', 'Uitbundig'],
  ['bear_17_021', 'Luisterend'],
  ['bear_17_022', 'Rustig'],
  ['bear_17_023', 'Spraakzaam'],
  ['bear_17_024', 'Vriendelijk'],
  ['bear_17_025', 'Uitleggend'],
  ['bear_17_026', 'Streng'],
  ['bear_17_027', 'Luisterend'],
  ['bear_17_028', 'Sceptisch'],
  ['bear_18_001', 'Vriendelijk'],
  ['bear_18_002', 'Peinzend'],
  ['bear_18_003', 'Uitleggend'],
  ['bear_18_004', 'Spraakzaam'],
  ['bear_18_005', 'Vriendelijk'],
  ['bear_18_006', 'Rustig'],
  ['bear_19_001', 'Vriendelijk'],
  ['bear_19_002', 'Denkend'],
  ['bear_19_003', 'Uitleggend'],
  ['bear_19_004', 'Peinzend'],
  ['bear_19_005', 'Verbaasd'],
  ['bear_19_006', 'Luisterend'],
  ['bear_19_007', 'Uitbundig'],
  ['bear_19_008', 'Streng'],
  ['bear_19_009', 'Enthousiast'],
  ['bear_19_010', 'Denkend'],
  ['bear_19_011', 'Uitleggend'],
  ['bear_19_012', 'Oprecht'],
  ['bear_19_013', 'Beslist'],
  ['bear_19_014', 'Peinzend'],
  ['bear_19_015', 'Uitbundig'],
  ['bear_19_016', 'Vragend'],
  ['bear_19_017', 'Spraakzaam'],
  ['bear_19_018', 'Streng'],
  ['bear_19_019', 'Uitbundig'],
  ['bear_19_020', 'Luisterend'],
  ['bear_19_021', 'Beslist'],
  ['bear_19_022', 'Rustig'],
  ['bear_19_023', 'Vriendelijk'],
  ['bear_19_024', 'Streng'],
  ['bear_20_001', 'Blij'],
  ['bear_20_002', 'Vertellend'],
  ['bear_20_003', 'Vriendelijk'],
  ['bear_20_004', 'Denkend'],
  ['bear_20_005', 'Oprecht'],
  ['bear_20_006', 'Peinzend'],
  ['bear_20_007', 'Spraakzaam'],
  ['bear_20_008', 'Enthousiast'],
  ['bear_20_009', 'Spraakzaam'],
  ['bear_20_010', 'Enthousiast'],
  ['bear_20_011', 'Oprecht'],
  ['bear_20_012', 'Rustig'],
  ['bear_20_013', 'Uitleggend'],
  ['bear_20_014', 'Uitleggend'],
  ['bear_20_015', 'Vragend'],
  ['bear_20_016', 'Verbaasd'],
  ['bear_20_017', 'Warm'],
  ['bear_20_018', 'Luisterend'],
  ['bear_22_001', 'Blij'],
  ['bear_22_002', 'Vragend'],
  ['bear_22_003', 'Enthousiast'],
  ['bear_22_004', 'Oprecht'],
  ['bear_22_005', 'Uitleggend'],
  ['bear_22_006', 'Uitbundig'],
  ['bear_23_001', 'Vertellend'],
  ['bear_23_002', 'Denkend'],
  ['bear_23_003', 'Uitleggend'],
  ['bear_23_004', 'Uitbundig'],
  ['bear_23_005', 'Vriendelijk'],
  ['bear_23_006', 'Rustig'],
  ['bear_frame_010', 'Juichend'],
] as const;

export type BearExpressionId = (typeof BEAR_FRAMES)[number][0];

export const DEFAULT_BEAR_EXPRESSION_ID: BearExpressionId = 'bear_20_001';

export const BEAR_EXPRESSIONS: readonly BearExpressionOption<BearExpressionId>[] =
  BEAR_FRAMES.map(([id, label]) => ({
    id,
    label,
    src: `/assets/aistudio/${id}.webp`,
  }));

export const BEAR_EXPRESSION_BY_ID: Record<
  BearExpressionId,
  BearExpressionOption<BearExpressionId>
> = BEAR_EXPRESSIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BearExpressionId, BearExpressionOption<BearExpressionId>>
);

const FIRM_REGEX =
  /\b(streng|scherp|kritisch|probleem|fout|risico|pas op|let op|absoluut|waarschuwing|stop|moet|nee|nooit|niet goed|gevaar)\b/i;
const EXCITED_REGEX =
  /\b(geweldig|fantastisch|wauw|super|top|heerlijk|prachtig|blij|trots|briljant|bijzonder|verrassend|bizar|enthousiast|feest|lekker|gaaf)\b/i;
const CALM_REGEX =
  /\b(rustig|langzaam|zacht|kalm|pauze|stil|ontspannen|moe|slaap|geduld)\b/i;
const QUESTION_REGEX =
  /\b(waarom|hoe|wat|welke|wanneer|twijfel|zeker|eigenlijk|bedoel|leg uit)\b/i;

export function detectBearTone(
  utteranceText?: string,
  toneStyle?: string
): BearToneCategory {
  const text = (utteranceText ?? '').trim();

  if (text.length > 0) {
    if (FIRM_REGEX.test(text)) return 'firm';
    if (EXCITED_REGEX.test(text) || /!/.test(text)) return 'excited';
    if (CALM_REGEX.test(text)) return 'calm';
    if (/\?/.test(text) || QUESTION_REGEX.test(text)) return 'questioning';
  }

  if (toneStyle === 'energetic' || toneStyle === 'energetic_fast') return 'excited';
  if (toneStyle === 'calm' || toneStyle === 'calm_deep') return 'calm';
  if (toneStyle === 'executive') return 'questioning';
  if (toneStyle === 'direct_critical') return 'firm';
  return 'firm';
}

const SPEAKING_POOLS: Record<
  BearToneCategory,
  {
    high: readonly BearExpressionId[];
    mid: readonly BearExpressionId[];
    low: readonly BearExpressionId[];
  }
> = {
  warm: {
    high: [
      'bear_14_001', 'bear_15_004', 'bear_17_004', 'bear_17_015', 'bear_17_023',
      'bear_18_004', 'bear_19_017', 'bear_20_007', 'bear_20_009', 'bear_15_005',
      'bear_17_007', 'bear_17_018', 'bear_12_005',
    ],
    mid: [
      'bear_12_003', 'bear_13_003', 'bear_14_005', 'bear_16_001', 'bear_17_001',
      'bear_17_011', 'bear_17_016', 'bear_17_017', 'bear_18_003', 'bear_19_003',
      'bear_19_011', 'bear_20_002', 'bear_20_013', 'bear_20_014', 'bear_22_005',
      'bear_23_001', 'bear_23_003',
    ],
    low: [
      'bear_12_001', 'bear_12_004', 'bear_13_001', 'bear_13_005', 'bear_14_003',
      'bear_15_001', 'bear_16_003', 'bear_17_003', 'bear_17_012', 'bear_17_024',
      'bear_18_001', 'bear_18_005', 'bear_19_001', 'bear_19_023', 'bear_20_003',
      'bear_20_017', 'bear_23_005',
    ],
  },
  excited: {
    high: [
      'bear_frame_010', 'bear_13_004', 'bear_15_003', 'bear_17_008', 'bear_17_009',
      'bear_17_010', 'bear_17_013', 'bear_17_020', 'bear_19_005', 'bear_19_007',
      'bear_19_015', 'bear_19_019', 'bear_20_008', 'bear_20_016', 'bear_22_006',
      'bear_23_004',
    ],
    mid: [
      'bear_12_005', 'bear_15_004', 'bear_16_005', 'bear_17_006', 'bear_19_009',
      'bear_20_010', 'bear_22_003', 'bear_14_001', 'bear_17_004',
    ],
    low: [
      'bear_12_001', 'bear_15_001', 'bear_17_002', 'bear_20_001', 'bear_22_001',
      'bear_20_003',
    ],
  },
  questioning: {
    high: [
      'bear_19_016', 'bear_13_002', 'bear_14_002', 'bear_20_015', 'bear_22_002',
      'bear_17_025', 'bear_16_002', 'bear_23_002',
    ],
    mid: [
      'bear_12_002', 'bear_15_002', 'bear_17_005', 'bear_19_002', 'bear_19_004',
      'bear_19_010', 'bear_20_004', 'bear_17_014',
    ],
    low: [
      'bear_17_028', 'bear_18_002', 'bear_19_014', 'bear_19_020', 'bear_20_006',
    ],
  },
  firm: {
    high: [
      'bear_13_004', 'bear_19_007', 'bear_19_013', 'bear_22_006', 'bear_frame_010',
      'bear_19_021',
    ],
    mid: [
      'bear_19_008', 'bear_19_012', 'bear_19_013', 'bear_19_021', 'bear_17_026',
    ],
    low: [
      'bear_13_006', 'bear_17_026', 'bear_19_018', 'bear_19_024', 'bear_15_006',
    ],
  },
  calm: {
    high: [
      'bear_14_004', 'bear_17_014', 'bear_17_019', 'bear_20_005', 'bear_20_011',
      'bear_20_012', 'bear_22_004',
    ],
    mid: [
      'bear_13_001', 'bear_16_004', 'bear_17_003', 'bear_17_021', 'bear_19_012',
      'bear_20_006', 'bear_20_017',
    ],
    low: [
      'bear_12_006', 'bear_14_006', 'bear_16_006', 'bear_17_022', 'bear_18_006',
      'bear_19_006', 'bear_19_022', 'bear_20_018', 'bear_23_006',
    ],
  },
};

const LISTENING_POOLS: Record<BearToneCategory, readonly BearExpressionId[]> = {
  warm: [
    'bear_14_006', 'bear_16_004', 'bear_17_002', 'bear_17_021', 'bear_19_006',
    'bear_19_020', 'bear_20_001', 'bear_22_001',
  ],
  excited: [
    'bear_17_002', 'bear_20_001', 'bear_20_017', 'bear_22_001', 'bear_12_004',
  ],
  questioning: [
    'bear_15_002', 'bear_16_002', 'bear_19_004', 'bear_19_020', 'bear_17_027',
  ],
  firm: [
    'bear_13_006', 'bear_17_026', 'bear_19_018', 'bear_19_024',
  ],
  calm: [
    'bear_12_006', 'bear_16_006', 'bear_17_022', 'bear_17_027', 'bear_18_006',
    'bear_19_022', 'bear_20_018', 'bear_23_006',
  ],
};

const THINKING_POOL: readonly BearExpressionId[] = [
  'bear_12_002', 'bear_15_002', 'bear_16_002', 'bear_17_005', 'bear_17_028',
  'bear_18_002', 'bear_19_002', 'bear_19_004', 'bear_19_010', 'bear_19_014',
  'bear_19_020', 'bear_20_004', 'bear_20_006', 'bear_23_002',
];

const MUTED_POOL: readonly BearExpressionId[] = [
  'bear_15_006', 'bear_13_006', 'bear_17_026', 'bear_17_028', 'bear_18_002',
  'bear_19_018', 'bear_19_024',
];

const IDLE_POOL: readonly BearExpressionId[] = [
  'bear_20_001', 'bear_17_002', 'bear_22_001', 'bear_12_006', 'bear_14_006',
  'bear_16_006', 'bear_17_022', 'bear_17_027', 'bear_18_006', 'bear_19_006',
  'bear_19_022', 'bear_20_017', 'bear_20_018', 'bear_23_006',
];

const ORGANIC_RHYTHM = [0.92, 1.12, 0.86, 1.06, 0.95, 1.18, 0.88] as const;

export function resolveBearAgentState(
  presence: SpeakingPresenceState
): BearAgentState {
  if (presence === 'speaking') return 'speaking';
  if (
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'connecting'
  ) {
    return 'thinking';
  }
  return 'listening';
}

export function getBearSequenceForState(params: {
  presence: SpeakingPresenceState;
  tone: BearToneCategory;
  agentLevel: number;
}): readonly BearExpressionId[] {
  const { presence, tone, agentLevel } = params;
  if (presence === 'speaking') {
    const tonePools = SPEAKING_POOLS[tone];
    if (agentLevel >= 0.28) return tonePools.high;
    if (agentLevel >= 0.1) return tonePools.mid;
    return tonePools.low;
  }
  if (
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'connecting'
  ) {
    return THINKING_POOL;
  }
  if (presence === 'listening') return LISTENING_POOLS[tone];
  if (presence === 'muted') return MUTED_POOL;
  return IDLE_POOL;
}

export interface BearFrameStep {
  expressionId: BearExpressionId;
  delayMs: number;
}

export function computeNextBearFrame(params: {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
  tone: BearToneCategory;
  step: number;
  previousId: BearExpressionId;
}): BearFrameStep {
  const { presence, agentLevel, micLevel, tone, step, previousId } = params;
  const rhythm = ORGANIC_RHYTHM[step % ORGANIC_RHYTHM.length];
  const pool = getBearSequenceForState({ presence, tone, agentLevel });

  let baseDelayMs: number;
  if (presence === 'speaking') {
    baseDelayMs = agentLevel >= 0.28 ? 140 : agentLevel >= 0.1 ? 235 : 420;
    if (tone === 'excited') {
      baseDelayMs *= 0.82;
    } else if (tone === 'firm') {
      baseDelayMs *= 0.9;
    } else if (tone === 'calm') {
      baseDelayMs *= 1.4;
    } else if (tone === 'questioning') {
      baseDelayMs *= 1.15;
    }
  } else if (
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'connecting'
  ) {
    baseDelayMs = 820;
  } else if (presence === 'listening') {
    baseDelayMs = micLevel > 0.14 ? 680 : 1950;
  } else if (presence === 'muted') {
    baseDelayMs = 2500;
  } else {
    baseDelayMs = tone === 'calm' ? 2800 : tone === 'excited' ? 1600 : 2100;
  }

  let candidate = pool[step % pool.length];
  if (candidate === previousId && pool.length > 1) {
    candidate = pool[(step + 1) % pool.length];
  }

  return {
    expressionId: candidate,
    delayMs: Math.max(105, Math.round(baseDelayMs * rhythm)),
  };
}
