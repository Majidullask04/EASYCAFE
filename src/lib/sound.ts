/** Two-tone kitchen chime, synthesised so there are no audio assets to ship. */

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('easycafe.muted', muted ? 'true' : 'false');
    }
  }

  isMuted() {
    if (typeof window === 'undefined') return this.muted;
    return localStorage.getItem('easycafe.muted') === 'true';
  }

  private context() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private play(notes: { freq: number; start: number; duration: number }[], gain = 0.05) {
    if (this.isMuted()) return;
    const ctx = this.context();
    if (!ctx) return;
    const now = ctx.currentTime;

    notes.forEach(({ freq, start, duration }) => {
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = freq;
      envelope.gain.setValueAtTime(0, now + start);
      envelope.gain.linearRampToValueAtTime(gain, now + start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      oscillator.connect(envelope).connect(ctx.destination);
      oscillator.start(now + start);
      oscillator.stop(now + start + duration + 0.02);
    });
  }

  newOrder() {
    this.play([
      { freq: 587.33, start: 0, duration: 0.22 },
      { freq: 880, start: 0.12, duration: 0.4 },
    ]);
  }

  ready() {
    this.play([
      { freq: 880, start: 0, duration: 0.16 },
      { freq: 1174.66, start: 0.1, duration: 0.3 },
    ]);
  }

  tap() {
    this.play([{ freq: 1_046.5, start: 0, duration: 0.06 }], 0.025);
  }
}

export const sound = new SoundManager();
