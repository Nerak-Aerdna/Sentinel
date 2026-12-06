/**
 * Motor de audio HDMI ligero mediante Web Audio API.
 * Diseñado para emitir un tono NOC discreto de doble pulso ante eventos `critical` nuevos,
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
        // En navegadores sin --autoplay-policy se desbloquea tras interacción por teclado/ratón
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Emite un aviso discreto de dos pulsos (880 Hz -> 660 Hz) a volumen controlado.
   */
  public playCriticalChime(muted: boolean): boolean {
    if (muted) return false;
    const nowMs = Date.now();
    // Anti-rebote de 4 segundos para evitar saturar el altavoz HDMI
    if (nowMs - this.lastPlayedAt < 4000) return false;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return false;

    this.lastPlayedAt = nowMs;
    const t0 = ctx.currentTime + 0.02;

    this.scheduleTone(ctx, 880, t0, 0.14, 0.12);
    this.scheduleTone(ctx, 660, t0 + 0.19, 0.22, 0.14);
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
