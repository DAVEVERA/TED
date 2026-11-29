export interface DeepVoiceFilterHandle {
  dispose: () => void;
}

function buildDeepVoiceChain(ctx: AudioContext): {
  input: AudioNode;
  output: AudioNode;
} {
  const lowShelf = ctx.createBiquadFilter();
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 140;
  lowShelf.gain.value = 8;

  const baritoneBody = ctx.createBiquadFilter();
  baritoneBody.type = 'peaking';
  baritoneBody.frequency.value = 230;
  baritoneBody.Q.value = 0.9;
  baritoneBody.gain.value = 3.5;

  const upperMidCut = ctx.createBiquadFilter();
  upperMidCut.type = 'peaking';
  upperMidCut.frequency.value = 2400;
  upperMidCut.Q.value = 0.9;
  upperMidCut.gain.value = -4;

  const highShelf = ctx.createBiquadFilter();
  highShelf.type = 'highshelf';
  highShelf.frequency.value = 4000;
  highShelf.gain.value = -6;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 12;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.12;

  lowShelf.connect(baritoneBody);
  baritoneBody.connect(upperMidCut);
  upperMidCut.connect(highShelf);
  highShelf.connect(compressor);

  return { input: lowShelf, output: compressor };
}

export function attachDeepVoiceFilterToElement(
  audio: HTMLAudioElement
): DeepVoiceFilterHandle {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { dispose: () => {} };

  const pitchAudio = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  pitchAudio.preservesPitch = false;
  pitchAudio.webkitPreservesPitch = false;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audio);
    const chain = buildDeepVoiceChain(ctx);
    source.connect(chain.input);
    chain.output.connect(ctx.destination);
    void ctx.resume().catch(() => {});
  } catch {
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    dispose: () => {
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
      ctx = null;
    },
  };
}

export function attachDeepVoiceFilterToElevenLabsOutput(): DeepVoiceFilterHandle {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { dispose: () => {} };

  let disposed = false;
  let activeAudioEl: HTMLAudioElement | null = null;
  let activeCtx: AudioContext | null = null;
  let observer: MutationObserver | null = null;

  const detachCurrent = () => {
    if (activeAudioEl) {
      activeAudioEl.muted = false;
      activeAudioEl = null;
    }
    if (activeCtx && activeCtx.state !== 'closed') {
      void activeCtx.close().catch(() => {});
    }
    activeCtx = null;
  };

  const tryAttach = (el: HTMLAudioElement) => {
    if (disposed || activeAudioEl === el) return;
    if (el.style.display !== 'none') return;
    const stream = el.srcObject;
    if (!(stream instanceof MediaStream)) return;

    detachCurrent();
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const chain = buildDeepVoiceChain(ctx);
      source.connect(chain.input);
      chain.output.connect(ctx.destination);

      el.muted = true;
      activeAudioEl = el;
      activeCtx = ctx;

      void ctx.resume().catch(() => {
        if (!disposed && activeAudioEl === el) {
          detachCurrent();
        }
      });
    } catch {
      el.muted = false;
    }
  };

  const scan = () => {
    if (disposed) return;
    const audios = document.body.querySelectorAll('audio');
    audios.forEach((node) => {
      if (node instanceof HTMLAudioElement) {
        tryAttach(node);
      }
    });
  };

  scan();

  observer = new MutationObserver(() => {
    scan();
  });
  observer.observe(document.body, { childList: true, subtree: false });

  const pollId = window.setInterval(scan, 250);

  return {
    dispose: () => {
      disposed = true;
      window.clearInterval(pollId);
      observer?.disconnect();
      observer = null;
      detachCurrent();
    },
  };
}
