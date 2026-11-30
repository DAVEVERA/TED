export const RequirementStatus = {
  OPEN: 'open',
  NEEDS_CLARIFICATION: 'needs_clarification',
  COMPLETED: 'completed',
} as const;
export type RequirementStatus =
  (typeof RequirementStatus)[keyof typeof RequirementStatus];

export const WorkspaceTab = {
  STUDIO: 'studio',
  DOSSIER: 'dossier',
  BOTTLES: 'bottles',
  LOGISTICS: 'logistics',
  MEDIA_3D: 'media_3d',
} as const;
export type WorkspaceTab = (typeof WorkspaceTab)[keyof typeof WorkspaceTab];

export const ChatModelTier = {
  HYDROGEN: 'gemini-4-hydrogen',
  FLASH_LITE: 'gemini-3.1-flash-lite',
  ARGON: 'gemini-4-argon',
  CARBON: 'gemini-4-carbon',
} as const;
export type ChatModelTier = (typeof ChatModelTier)[keyof typeof ChatModelTier];

export interface MediaAssetRecord {
  id: number | string;
  kind: 'image' | 'video';
  title: string;
  prompt: string;
  aspectRatio: string;
  mimeType: string;
  dataUrl: string;
  createdAt?: string;
}

export const ModuleId = {
  BRAND_VISION: 'brand_vision',
  BOTTLE_ORIGINS: 'bottle_origins',
  BOTTLE_COPY_TASTING: 'bottle_copy_tasting',
  WEBSHOP_PAYMENTS: 'webshop_payments',
  SHIPPING_CARRIERS: 'shipping_carriers',
} as const;
export type ModuleId = (typeof ModuleId)[keyof typeof ModuleId];

export interface InterviewModule {
  id: ModuleId;
  order: number;
  title: string;
  subtitle: string;
}

export interface RequirementItem {
  id: string;
  moduleId: ModuleId;
  code: string;
  title: string;
  developerQuestion: string;
  whyNeeded: string;
  checklist: string[];
  status: RequirementStatus;
  capturedAnswer: string;
  clarificationNote: string;
  updatedAt?: string;
}

export interface BottleProfile {
  id: string;
  name: string;
  alias?: string;
  imageUrl: string;
  volume?: string;
  abv?: string;
  category?: string;
  liquidAppearance?: string;
  labelObservations?: string;
  baseSpiritAndAllergens?: string;
  keyQuestions?: string[];
  subtitle: string;
  tasteTags: string[];
  storyParagraphs: string[];
  labelSymbolism: string;
  ingredients: string;
  distillationMethod: string;
  aromaNotes: string;
  palateNotes: string;
  finishNotes: string;
  flavorProfileSummary: string;
  servingGlass: string;
  occasionMoment: string;
  pairingTips: string;
}

export interface LogisticsSpec {
  tastingSetsOffered: string;
  bottleAndPackagingSpec: string;
  paymentProvider: 'Mollie' | 'Stripe' | 'Nog te bepalen';
  paymentAccountReady: boolean;
  paymentHandoverNote: string;
  shippingCostStandard: string;
  freeShippingThreshold: string;
  deliveryTimeframe: string;
  postNlReady: boolean;
  dhlReady: boolean;
  carrierHandoverNote: string;
}

export type AnnotationKind = 'insight' | 'clarification' | 'storyline' | 'dev_action';

export interface DeveloperAnnotation {
  id: string;
  kind: AnnotationKind;
  topic: string;
  content: string;
  timestamp: string;
  linkedRequirementId?: string;
}

export interface StorylineEntry {
  id: string;
  subject: string;
  narrativeHook: string;
  keyThemes: string[];
  draftParagraphs: string[];
  updatedAt: string;
}

export interface TranscriptTurn {
  id: string;
  role: 'agent' | 'client' | 'system';
  text: string;
  timestamp: string;
  linkedRequirementId?: string;
  mode: 'voice' | 'text';
}

export interface InterviewState {
  clientName: string;
  brandName: string;
  activeRequirementId: string;
  modules: InterviewModule[];
  requirements: RequirementItem[];
  bottles: BottleProfile[];
  logistics: LogisticsSpec;
  transcript: TranscriptTurn[];
  annotations?: DeveloperAnnotation[];
  storylines?: StorylineEntry[];
}

export interface ProgressMetrics {
  total: number;
  completed: number;
  needsClarification: number;
  open: number;
  percentComplete: number;
  byModule: Record<
    ModuleId,
    {
      total: number;
      completed: number;
      needsClarification: number;
      percent: number;
    }
  >;
}

export type VoiceName = string;

export type VoiceToneStyle =
  | 'warm_sharp'
  | 'calm_deep'
  | 'energetic_fast'
  | 'direct_critical';

export interface ElevenLabsVoiceOption {
  id: string;
  label: string;
  character: string;
  language: string;
  category: string;
  previewUrl?: string;
  sampleLine: string;
}

export interface VoiceSettings {
  voiceId: string;
  voiceName: string;
  toneStyle: VoiceToneStyle;
  speakingSpeed: number;
  stability: number;
  similarityBoost: number;
  customPrompt: string;
}

export type BackupTriggerReason = 'scheduled' | 'manual' | 'pre_restore';

export interface DossierBackupSummary {
  transcriptCount: number;
  completedRequirements: number;
  totalRequirements: number;
  filledBottleFields: number;
  totalBottleFields: number;
  bottlesCount: number;
  storylinesCount: number;
  annotationsCount: number;
  paymentProvider: string;
}

export interface DossierBackupRecord {
  id: string;
  createdAt: string;
  reason: BackupTriggerReason;
  source: 'cloud' | 'local';
  summary: DossierBackupSummary;
  snapshot: InterviewState;
  markdownExport: string;
  jsonExport: Record<string, unknown>;
}
