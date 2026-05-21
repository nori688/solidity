let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function tone(freq, duration, type = 'sine', volume = 0.12, delay = 0) {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    /* без звука — не критично */
  }
}

export function unlockAudio() {
  getCtx();
}

export function playClick() {
  tone(520, 0.04, 'sine', 0.08);
}

export function playMint() {
  tone(392, 0.08, 'triangle', 0.1);
  tone(523, 0.1, 'sine', 0.1, 0.07);
  tone(659, 0.14, 'sine', 0.09, 0.14);
}

export function playBrew() {
  tone(180, 0.25, 'triangle', 0.07);
  tone(240, 0.2, 'sine', 0.06, 0.12);
}

export function playSuccess() {
  tone(523, 0.1, 'sine', 0.11);
  tone(659, 0.1, 'sine', 0.11, 0.1);
  tone(784, 0.18, 'sine', 0.1, 0.2);
  tone(1047, 0.22, 'triangle', 0.08, 0.32);
}

export function playError() {
  tone(220, 0.15, 'sawtooth', 0.06);
  tone(165, 0.2, 'sawtooth', 0.05, 0.12);
}
