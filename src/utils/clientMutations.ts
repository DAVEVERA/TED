import {
  applyAnnotationAdd,
  applyBottleUpdate,
  applyLogisticsUpdate,
  applyRequirementUpdate,
  applyStorylineUpsert,
} from './dossierEngine';
import type { AnnotationKind, InterviewState, RequirementStatus } from '../types/interview';

export interface ClientMutation {
  type:
    | 'update_requirement'
    | 'update_bottle_profile'
    | 'update_logistics_spec'
    | 'focus_requirement'
    | 'add_annotation'
    | 'upsert_storyline';
  args: Record<string, unknown>;
}

export function applyClientMutations(
  prev: InterviewState,
  mutations: ClientMutation[]
): { nextState: InterviewState; touchedLabels: string[] } {
  let nextState = prev;
  const touchedLabels: string[] = [];

  for (const m of mutations) {
    if (m.type === 'focus_requirement' && typeof m.args.requirementId === 'string') {
      const exists = nextState.requirements.some((r) => r.id === m.args.requirementId);
      if (exists) {
        nextState = { ...nextState, activeRequirementId: m.args.requirementId };
        const req = nextState.requirements.find((r) => r.id === m.args.requirementId);
        if (req) touchedLabels.push(`Focus verplaatst naar ${req.code}. ${req.title}`);
      }
    }

    if (m.type === 'update_requirement' && typeof m.args.requirementId === 'string') {
      nextState = applyRequirementUpdate(nextState, {
        requirementId: m.args.requirementId,
        status: m.args.status as RequirementStatus | undefined,
        capturedAnswer:
          typeof m.args.capturedAnswer === 'string' ? m.args.capturedAnswer : undefined,
        clarificationNote:
          typeof m.args.clarificationNote === 'string'
            ? m.args.clarificationNote
            : undefined,
        appendAnswer: Boolean(m.args.appendAnswer),
      });
      const req = nextState.requirements.find((r) => r.id === m.args.requirementId);
      if (req) touchedLabels.push(`Dossier bijgewerkt: ${req.code}. ${req.title}`);
    }

    if (m.type === 'update_bottle_profile' && typeof m.args.bottleName === 'string') {
      nextState = applyBottleUpdate(nextState, m.args.bottleName, {
        subtitle: typeof m.args.subtitle === 'string' ? m.args.subtitle : undefined,
        tasteTags: Array.isArray(m.args.tasteTags)
          ? m.args.tasteTags.map((t) => String(t))
          : undefined,
        storyParagraphs: Array.isArray(m.args.storyParagraphs)
          ? m.args.storyParagraphs.map((p) => String(p))
          : undefined,
        labelSymbolism:
          typeof m.args.labelSymbolism === 'string' ? m.args.labelSymbolism : undefined,
        baseSpiritAndAllergens:
          typeof m.args.baseSpiritAndAllergens === 'string'
            ? m.args.baseSpiritAndAllergens
            : undefined,
        liquidAppearance:
          typeof m.args.liquidAppearance === 'string'
            ? m.args.liquidAppearance
            : undefined,
        ingredients:
          typeof m.args.ingredients === 'string' ? m.args.ingredients : undefined,
        distillationMethod:
          typeof m.args.distillationMethod === 'string'
            ? m.args.distillationMethod
            : undefined,
        aromaNotes: typeof m.args.aromaNotes === 'string' ? m.args.aromaNotes : undefined,
        palateNotes:
          typeof m.args.palateNotes === 'string' ? m.args.palateNotes : undefined,
        finishNotes:
          typeof m.args.finishNotes === 'string' ? m.args.finishNotes : undefined,
        flavorProfileSummary:
          typeof m.args.flavorProfileSummary === 'string'
            ? m.args.flavorProfileSummary
            : undefined,
        servingGlass:
          typeof m.args.servingGlass === 'string' ? m.args.servingGlass : undefined,
        occasionMoment:
          typeof m.args.occasionMoment === 'string' ? m.args.occasionMoment : undefined,
        pairingTips:
          typeof m.args.pairingTips === 'string' ? m.args.pairingTips : undefined,
      });
      touchedLabels.push(`Flesprofiel bijgewerkt: ${m.args.bottleName}`);
    }

    if (m.type === 'update_logistics_spec') {
      nextState = applyLogisticsUpdate(nextState, {
        tastingSetsOffered:
          typeof m.args.tastingSetsOffered === 'string'
            ? m.args.tastingSetsOffered
            : undefined,
        bottleAndPackagingSpec:
          typeof m.args.bottleAndPackagingSpec === 'string'
            ? m.args.bottleAndPackagingSpec
            : undefined,
        paymentProvider:
          m.args.paymentProvider === 'Mollie' ||
          m.args.paymentProvider === 'Stripe' ||
          m.args.paymentProvider === 'Nog te bepalen'
            ? m.args.paymentProvider
            : undefined,
        paymentAccountReady:
          typeof m.args.paymentAccountReady === 'boolean'
            ? m.args.paymentAccountReady
            : undefined,
        paymentHandoverNote:
          typeof m.args.paymentHandoverNote === 'string'
            ? m.args.paymentHandoverNote
            : undefined,
        shippingCostStandard:
          typeof m.args.shippingCostStandard === 'string'
            ? m.args.shippingCostStandard
            : undefined,
        freeShippingThreshold:
          typeof m.args.freeShippingThreshold === 'string'
            ? m.args.freeShippingThreshold
            : undefined,
        deliveryTimeframe:
          typeof m.args.deliveryTimeframe === 'string'
            ? m.args.deliveryTimeframe
            : undefined,
        postNlReady:
          typeof m.args.postNlReady === 'boolean' ? m.args.postNlReady : undefined,
        dhlReady: typeof m.args.dhlReady === 'boolean' ? m.args.dhlReady : undefined,
        carrierHandoverNote:
          typeof m.args.carrierHandoverNote === 'string'
            ? m.args.carrierHandoverNote
            : undefined,
      });
      touchedLabels.push('Webshop & logistiek bijgewerkt');
    }

    if (m.type === 'add_annotation' && typeof m.args.content === 'string') {
      const kindVal = m.args.kind;
      const kind: AnnotationKind =
        kindVal === 'clarification' ||
        kindVal === 'storyline' ||
        kindVal === 'dev_action'
          ? kindVal
          : 'insight';
      nextState = applyAnnotationAdd(nextState, {
        kind,
        topic: typeof m.args.topic === 'string' ? m.args.topic : 'Algemeen',
        content: m.args.content,
        linkedRequirementId:
          typeof m.args.linkedRequirementId === 'string'
            ? m.args.linkedRequirementId
            : undefined,
      });
      touchedLabels.push(`Annotatie vastgelegd`);
    }

    if (m.type === 'upsert_storyline' && typeof m.args.subject === 'string') {
      nextState = applyStorylineUpsert(nextState, {
        subject: m.args.subject,
        narrativeHook:
          typeof m.args.narrativeHook === 'string' ? m.args.narrativeHook : undefined,
        keyThemes: Array.isArray(m.args.keyThemes)
          ? m.args.keyThemes.map((t) => String(t))
          : undefined,
        draftParagraphs: Array.isArray(m.args.draftParagraphs)
          ? m.args.draftParagraphs.map((p) => String(p))
          : undefined,
      });
      touchedLabels.push(`Verhaallijn bijgewerkt: ${m.args.subject}`);
    }
  }

  return { nextState, touchedLabels };
}
