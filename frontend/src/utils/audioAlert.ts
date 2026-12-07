/**
 * Motor de audio HDMI mediante Web Audio API.
 * Emite una alarma clara de 3 pulsos cuando ocurre una situación grave,
 * sin archivos externos ni consumo apreciable de CPU en Raspberry Pi 4.
 */
class HdmiAudioAlertEngine {
  private ctx: AudioContext | null = null;
  private lastPlayedAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Se desbloquea automáticamente con cualquier clic/tecla o --autoplay-policy en Kiosco
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Emite una secuencia clara de alerta grave (3 tonos: 880 Hz -> 1175 Hz -> 880 Hz).
   */
  public playCriticalChime(muted: boolean, forceImmediate = false): boolean {
    if (muted) return false;
    const nowMs = Date.now();
    if (!forceImmediate && nowMs - this.lastPlayedAt < 3500) return false;

    const ctx = this.ensureContext();
    if (!ctx) return false;

    const trigger = () => {
      this.lastPlayedAt = Date.now();
      const t0 = ctx.currentTime + 0.02;
      this.scheduleTone(ctx, 880, t0, 0.14, 0.22);
      this.scheduleTone(ctx, 1174.66, t0 + 0.17, 0.16, 0.24);
      this.scheduleTone(ctx, 880, t0 + 0.37, 0.22, 0.22);
    };

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') trigger();
        })
        .catch(() => {});
      return true;
    }

    if (ctx.state !== 'running') return false;
    trigger();
    return true;
  }

  private scheduleTone(
    ctx: AudioContext,
    freqHz: number,
    startTime: number,
    durationSec: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }
}

export const hdmiAudio = new HdmiAudioAlertEngine();
