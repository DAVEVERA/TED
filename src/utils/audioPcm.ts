export function resampleFloat32To16k(
  samples: Float32Array,
  sourceSampleRate: number
): Float32Array {
  if (!Number.isFinite(sourceSampleRate) || sourceSampleRate <= 0 || sourceSampleRate === 16000) {
    return samples;
  }
  const ratio = sourceSampleRate / 16000;
  const targetLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(targetLength);

  if (ratio > 1) {
    // Anti-aliased windowed average downsampling
    for (let i = 0; i < targetLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(samples.length, Math.ceil((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        sum += samples[j];
        count++;
      }
      result[i] = count > 0 ? sum / count : 0;
    }
    return result;
  }

  for (let i = 0; i < targetLength; i++) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(samples.length - 1, low + 1);
    const frac = srcIndex - low;
    result[i] = samples[low] * (1 - frac) + samples[high] * frac;
  }
  return result;
}

export function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768.0;
  }
  return float32;
}

export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sumSquares / samples.length) * 3.5);
}

export class GaplessPcmPlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timeDomainBuffer: Float32Array<ArrayBuffer> | null = null;
  private nextStartTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private onPlaybackChange?: (isPlaying: boolean) => void;
  private playbackRate = 1;

  constructor(onPlaybackChange?: (isPlaying: boolean) => void, initialRate = 1) {
    this.onPlaybackChange = onPlaybackChange;
    this.playbackRate = Math.max(0.85, Math.min(1.2, initialRate));
  }

  setPlaybackRate(rate: number): void {
    const clamped = Number.isFinite(rate)
      ? Math.max(0.85, Math.min(1.2, Math.round(rate * 100) / 100))
      : 1;
    this.playbackRate = clamped;
    for (const source of this.activeSources) {
      try {
        source.playbackRate.value = clamped;
      } catch {
        // ignore ended sources
      }
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext({ sampleRate: 24000 });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.connect(this.ctx.destination);
      this.timeDomainBuffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async warmup(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  getOutputLevel(): number {
    if (
      this.activeSources.length === 0 ||
      !this.analyser ||
      !this.timeDomainBuffer
    ) {
      return 0;
    }
    this.analyser.getFloatTimeDomainData(this.timeDomainBuffer);
    return computeRmsLevel(this.timeDomainBuffer);
  }

  enqueueBase64(base64: string, onLevel?: (level: number) => void): void {
    const ctx = this.ensureContext();
    const float32 = pcm16Base64ToFloat32(base64);
    if (float32.length === 0) return;

    if (onLevel) {
      onLevel(computeRmsLevel(float32));
    }

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.playbackRate;
    if (this.analyser) {
      source.connect(this.analyser);
    } else {
      source.connect(ctx.destination);
    }

    const startTime = Math.max(ctx.currentTime + 0.02, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + buffer.duration / this.playbackRate;

    const wasEmpty = this.activeSources.length === 0;
    this.activeSources.push(source);
    if (wasEmpty) {
      this.onPlaybackChange?.(true);
    }

    source.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== source);
      if (this.activeSources.length === 0) {
        onLevel?.(0);
        this.onPlaybackChange?.(false);
      }
    };
  }

  interrupt(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // ignore already-stopped sources
      }
    }
    this.activeSources = [];
    this.onPlaybackChange?.(false);
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
  }

  async dispose(): Promise<void> {
    this.interrupt();
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // ignore
      }
      this.analyser = null;
    }
    this.timeDomainBuffer = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      await this.ctx.close();
    }
    this.ctx = null;
  }
}
