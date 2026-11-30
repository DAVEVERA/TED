import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANCHOR_BEAR_FRAMES,
  BEAR_EXPRESSIONS,
  DEFAULT_BEAR_EXPRESSION_ID,
  computeNextBearFrame,
  detectBearTone,
  getBearSequenceForState,
  resolveBearAgentState,
  type BearExpressionId,
  type BearToneCategory,
  type SpeakingPresenceState,
} from './bearExpressions.ts';

test('all 125 compressed WebP bear expression assets (119 existing + 6 new) exist on disk', () => {
  assert.equal(BEAR_EXPRESSIONS.length, 125);

  const assetDir = path.join(process.cwd(), 'public', 'assets', 'aistudio');
  const files = fs.readdirSync(assetDir);
  const legacyBearFiles = files.filter(
    (f) => f.startsWith('Beer_') || f.startsWith('Gemini_Generated_Image') || f.startsWith('BEER')
  );
  assert.deepEqual(legacyBearFiles, []);

  for (const expr of BEAR_EXPRESSIONS) {
    assert.ok(expr.src.startsWith('/assets/aistudio/'));
    assert.ok(expr.src.endsWith('.webp'), `Expected compressed .webp: ${expr.src}`);
    const diskPath = path.join(process.cwd(), 'public', expr.src);
    assert.ok(fs.existsSync(diskPath), `Missing bear asset on disk: ${diskPath}`);
    const size = fs.statSync(diskPath).size;
    assert.ok(size < 60_000, `Expected compressed WebP < 60KB, got ${size} for ${expr.src}`);
  }
});

test('resolveBearAgentState and getBearSequenceForState map speaking, thinking, listening, and saved to distinct asset sequences', () => {
  assert.equal(resolveBearAgentState('speaking'), 'speaking');
  assert.equal(resolveBearAgentState('saved'), 'saved');
  assert.equal(resolveBearAgentState('thinking'), 'thinking');
  assert.equal(resolveBearAgentState('responding'), 'thinking');
  assert.equal(resolveBearAgentState('connecting'), 'thinking');
  assert.equal(resolveBearAgentState('listening'), 'listening');
  assert.equal(resolveBearAgentState('muted'), 'listening');
  assert.equal(resolveBearAgentState('idle'), 'listening');

  const speakingSeq = getBearSequenceForState({ presence: 'speaking', tone: 'warm', agentLevel: 0.35 });
  const thinkingSeq = getBearSequenceForState({ presence: 'thinking', tone: 'warm', agentLevel: 0 });
  const listeningSeq = getBearSequenceForState({ presence: 'listening', tone: 'warm', agentLevel: 0 });
  const savedSeq = getBearSequenceForState({ presence: 'saved', tone: 'firm', agentLevel: 0 });

  assert.ok(speakingSeq.length > 0);
  assert.ok(thinkingSeq.includes('bear_24_denken'));
  assert.ok(listeningSeq.includes('bear_24_luisteren'));
  assert.ok(listeningSeq.includes('bear_24_geinteresseerd'));
  assert.equal(savedSeq[0], 'bear_24_opgeslagen');
  assert.notDeepEqual(speakingSeq, thinkingSeq);
  assert.notDeepEqual(thinkingSeq, listeningSeq);
});

test('every bear expression (all 125) is reachable from computeNextBearFrame across states and tones', () => {
  const seen = new Set<BearExpressionId>();
  const tones: BearToneCategory[] = ['warm', 'excited', 'questioning', 'firm', 'calm'];
  const presences: SpeakingPresenceState[] = ['speaking', 'listening', 'thinking', 'saved', 'muted', 'idle'];

  for (const presence of presences) {
    for (const tone of tones) {
      for (const agentLevel of [0.02, 0.18, 0.45]) {
        let prev: BearExpressionId = DEFAULT_BEAR_EXPRESSION_ID;
        for (let step = 0; step < 40; step++) {
          const next = computeNextBearFrame({
            presence,
            agentLevel,
            micLevel: 0.2,
            tone,
            step,
            previousId: prev,
          });
          seen.add(next.expressionId);
          prev = next.expressionId;
        }
      }
    }
  }

  for (const anchorId of ANCHOR_BEAR_FRAMES) {
    assert.ok(seen.has(anchorId), `Expected anchor frame ${anchorId} to be reachable`);
  }

  const missing = BEAR_EXPRESSIONS.map((e) => e.id).filter((id) => !seen.has(id));
  assert.deepEqual(missing, [], `Unreachable bear expressions: ${missing.join(', ')}`);
});

test('detectBearTone and computeNextBearFrame provide smooth transition durations, saved state, and natural blinks', () => {
  assert.equal(detectBearTone('Wat bedoel je precies?'), 'questioning');
  assert.equal(detectBearTone('Geweldig resultaat!'), 'excited');
  assert.equal(detectBearTone('Let op, dit is een groot risico.'), 'firm');
  assert.equal(detectBearTone('Even rustig ademhalen.'), 'calm');

  const savedStep = computeNextBearFrame({
    presence: 'saved',
    agentLevel: 0,
    micLevel: 0,
    tone: 'firm',
    step: 1,
    previousId: DEFAULT_BEAR_EXPRESSION_ID,
  });
  assert.equal(savedStep.expressionId, 'bear_24_opgeslagen');
  assert.ok(savedStep.transitionDurationMs >= 300);

  const blinkStep = computeNextBearFrame({
    presence: 'listening',
    agentLevel: 0,
    micLevel: 0,
    tone: 'firm',
    step: 6,
    previousId: 'bear_24_luisteren',
  });
  assert.equal(blinkStep.expressionId, 'bear_24_knipperen');
  assert.equal(blinkStep.delayMs, 260);
  assert.equal(blinkStep.transitionDurationMs, 150);

  const fastSpeaking = computeNextBearFrame({
    presence: 'speaking',
    agentLevel: 0.45,
    micLevel: 0,
    tone: 'excited',
    step: 1,
    previousId: DEFAULT_BEAR_EXPRESSION_ID,
  });
  const calmIdle = computeNextBearFrame({
    presence: 'idle',
    agentLevel: 0,
    micLevel: 0,
    tone: 'calm',
    step: 1,
    previousId: DEFAULT_BEAR_EXPRESSION_ID,
  });

  assert.notEqual(fastSpeaking.expressionId, DEFAULT_BEAR_EXPRESSION_ID);
  assert.ok(
    fastSpeaking.delayMs >= 600 && fastSpeaking.delayMs < 1100,
    `Expected composed speaking delay 600-1100ms, got ${fastSpeaking.delayMs}`
  );
  assert.ok(
    calmIdle.delayMs > 3000,
    `Expected calm idle delay > 3000ms, got ${calmIdle.delayMs}`
  );
  assert.ok(
    fastSpeaking.delayMs < calmIdle.delayMs,
    `Expected speaking (${fastSpeaking.delayMs}ms) faster than idle (${calmIdle.delayMs}ms)`
  );
});
