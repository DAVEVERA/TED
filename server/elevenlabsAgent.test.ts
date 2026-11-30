import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatElevenLabsError,
  isUnusableVoiceError,
  isUsableElevenLabsVoice,
  resolvePreferredTtsModel,
} from './elevenlabsAgent.ts';

test('isUsableElevenLabsVoice filters out un-fine-tuned professional voice clones while keeping ready and premade voices', () => {
  // Unfinished professional clone (e.g. David XO2g9B43jNBCNx5vBRiZ)
  assert.equal(
    isUsableElevenLabsVoice({
      category: 'professional',
      highQualityBaseModelIds: [],
      fineTuning: { state: {} },
    }),
    false
  );

  assert.equal(
    isUsableElevenLabsVoice({
      category: 'professional',
      highQualityBaseModelIds: [],
      fineTuning: { state: { eleven_flash_v2_5: 'not_started' } },
    }),
    false
  );

  // Ready professional clone (e.g. Emma)
  assert.equal(
    isUsableElevenLabsVoice({
      category: 'professional',
      highQualityBaseModelIds: ['eleven_flash_v2_5', 'eleven_multilingual_v2'],
      fineTuning: { state: { eleven_flash_v2_5: 'fine_tuned' } },
    }),
    true
  );

  // Delayed fine-tuning state that still works (e.g. Thijs)
  assert.equal(
    isUsableElevenLabsVoice({
      category: 'professional',
      highQualityBaseModelIds: [],
      fineTuning: { state: { eleven_flash_v2_5: 'delayed' } },
    }),
    true
  );

  // Premade voice with empty highQualityBaseModelIds (e.g. Adam)
  assert.equal(
    isUsableElevenLabsVoice({
      category: 'premade',
      highQualityBaseModelIds: [],
      fineTuning: null,
    }),
    true
  );

  // Instant clone with samples vs without samples
  assert.equal(
    isUsableElevenLabsVoice({
      category: 'cloned',
      samples: [],
      highQualityBaseModelIds: [],
      fineTuning: null,
    }),
    false
  );

  assert.equal(
    isUsableElevenLabsVoice({
      category: 'cloned',
      samples: [{ sampleId: 's1' }],
      highQualityBaseModelIds: [],
      fineTuning: null,
    }),
    true
  );
});

test('isUnusableVoiceError and formatElevenLabsError parse ElevenLabs 400 voice_not_fine_tuned payloads cleanly', () => {
  const sdkError = {
    statusCode: 400,
    body: {
      detail: {
        status: 'voice_not_fine_tuned',
        message: "Voice 'XO2g9B43jNBCNx5vBRiZ' is not fine-tuned and cannot be used.",
      },
    },
  };

  assert.equal(isUnusableVoiceError(sdkError), true);

  const formatted = formatElevenLabsError(sdkError, 'Kon stemvoorbeeld niet afspelen');
  assert.equal(formatted.status, 400);
  assert.match(formatted.message, /nog niet afgerond/i);

  const rawStringError = new Error(
    'Status code: 400\nBody: {"detail":{"status":"voice_not_fine_tuned","message":"Voice is not fine-tuned"}}'
  );
  assert.equal(isUnusableVoiceError(rawStringError), true);

  const unrelatedError = {
    statusCode: 401,
    body: { detail: { status: 'invalid_api_key', message: 'Invalid API key' } },
  };
  assert.equal(isUnusableVoiceError(unrelatedError), false);
  assert.equal(
    formatElevenLabsError(unrelatedError, 'Fout').status,
    401
  );
});

test('resolvePreferredTtsModel selects fine-tuned eleven_v4 over in-progress eleven_flash_v2_5 for PVC voices', () => {
  assert.equal(
    resolvePreferredTtsModel({
      category: 'professional',
      highQualityBaseModelIds: ['eleven_v4', 'eleven_v4_turbo'],
      fineTuning: {
        state: {
          eleven_flash_v2_5: 'fine_tuning',
          eleven_v4: 'fine_tuned',
          eleven_v4_turbo: 'fine_tuned',
        },
      },
    }),
    'eleven_v4'
  );

  assert.equal(
    resolvePreferredTtsModel({
      category: 'cloned',
      samples: [{ sampleId: 's1' }],
      highQualityBaseModelIds: [],
      fineTuning: { state: {} },
    }),
    'eleven_flash_v2_5'
  );
});
