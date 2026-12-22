import { EQ_BANDS } from "../data/presets";

export class RadioAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private gainNode: GainNode | null = null;
  private splitterNode: ChannelSplitterNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private mainAnalyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private audioEl: HTMLAudioElement;
  private leftBuffer = new Uint8Array(64);
  private rightBuffer = new Uint8Array(64);
  private spectrumBuffer = new Uint8Array(64);
  private isConnected = false;

  constructor(audioEl: HTMLAudioElement) {
    this.audioEl = audioEl;
  }

  public ensureInitialized(): boolean {
    if (this.isConnected && this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return true;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audioEl);

      // 5-band Equalizer
      const filters = EQ_BANDS.map((band, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.frequency.value = band.freq;
        filter.gain.value = 0;
        if (idx === 0) {
          filter.type = "lowshelf";
        } else if (idx === EQ_BANDS.length - 1) {
          filter.type = "highshelf";
        } else {
          filter.type = "peaking";
          filter.Q.value = 1.1;
        }
        return filter;
      });

      const gainNode = ctx.createGain();
      gainNode.gain.value = 0.85;

      const mainAnalyser = ctx.createAnalyser();
      mainAnalyser.fftSize = 128;
      mainAnalyser.smoothingTimeConstant = 0.78;

      const splitter = ctx.createChannelSplitter(2);
      const leftAnalyser = ctx.createAnalyser();
      leftAnalyser.fftSize = 128;
      leftAnalyser.smoothingTimeConstant = 0.8;

      const rightAnalyser = ctx.createAnalyser();
      rightAnalyser.fftSize = 128;
      rightAnalyser.smoothingTimeConstant = 0.8;

      const recordDest = ctx.createMediaStreamDestination();

      // Wire graph: source -> EQ chain -> (tape/line-out recorder) + gain -> mainAnalyser -> speakers + splitter
      let current: AudioNode = source;
      for (const f of filters) {
        current.connect(f);
        current = f;
      }
      current.connect(recordDest);
      current.connect(gainNode);
      gainNode.connect(mainAnalyser);
      mainAnalyser.connect(ctx.destination);
      mainAnalyser.connect(splitter);
      splitter.connect(leftAnalyser, 0);
      splitter.connect(rightAnalyser, 1);

      this.ctx = ctx;
      this.sourceNode = source;
      this.eqFilters = filters;
      this.gainNode = gainNode;
      this.splitterNode = splitter;
      this.leftAnalyser = leftAnalyser;
      this.rightAnalyser = rightAnalyser;
      this.mainAnalyser = mainAnalyser;
      this.recordDest = recordDest;

      this.leftBuffer = new Uint8Array(leftAnalyser.frequencyBinCount);
      this.rightBuffer = new Uint8Array(rightAnalyser.frequencyBinCount);
      this.spectrumBuffer = new Uint8Array(mainAnalyser.frequencyBinCount);
      this.isConnected = true;
      return true;
    } catch {
      return false;
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public setVolume(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.audioEl.volume = 1; // let gainNode control volume when WebAudio is active
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.03);
    } else {
      this.audioEl.volume = clamped;
    }
  }

  public fadeOutForSwitch(durationMs = 140): void {
    if (this.gainNode && this.ctx) {
      const tau = Math.max(0.015, durationMs / 1000 / 3);
      this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
      this.gainNode.gain.setTargetAtTime(0.0001, this.ctx.currentTime, tau);
    } else {
      this.audioEl.volume = 0.05;
    }
  }

  public restoreVolumeAfterSwitch(value: number, fadeMs = 120): void {
    const clamped = Math.max(0, Math.min(1, value));
    if (this.gainNode && this.ctx) {
      const tau = Math.max(0.015, fadeMs / 1000 / 3);
      this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
      this.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, tau);
    } else {
      this.audioEl.volume = clamped;
    }
  }

  public setEqGains(gains: [number, number, number, number, number]): void {
    if (!this.ctx || !this.eqFilters.length) return;
    gains.forEach((g, idx) => {
      const node = this.eqFilters[idx];
      if (node && this.ctx) {
        node.gain.setTargetAtTime(Math.max(-12, Math.min(12, g)), this.ctx.currentTime, 0.04);
      }
    });
  }

  public getLevels(): { left: number; right: number; bars: number[] } {
    if (!this.leftAnalyser || !this.rightAnalyser || !this.mainAnalyser) {
      return { left: 0, right: 0, bars: new Array(16).fill(0) };
    }

    this.leftAnalyser.getByteTimeDomainData(this.leftBuffer);
    this.rightAnalyser.getByteTimeDomainData(this.rightBuffer);
    this.mainAnalyser.getByteFrequencyData(this.spectrumBuffer);

    const calcRms = (buf: Uint8Array): number => {
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / buf.length) * 3.1);
    };

    const left = calcRms(this.leftBuffer);
    const right = calcRms(this.rightBuffer);

    const bars: number[] = [];
    const step = Math.max(1, Math.floor(this.spectrumBuffer.length / 16));
    for (let i = 0; i < 16; i++) {
      let acc = 0;
      for (let j = 0; j < step; j++) {
        acc += this.spectrumBuffer[Math.min(this.spectrumBuffer.length - 1, i * step + j)];
      }
      bars.push(Math.min(1, acc / (step * 255)));
    }

    return { left, right, bars };
  }

  public getRecordStream(): MediaStream | null {
    this.ensureInitialized();
    return this.recordDest?.stream ?? null;
  }

  public dispose(): void {
    try {
      this.sourceNode?.disconnect();
      this.eqFilters.forEach((f) => f.disconnect());
      this.gainNode?.disconnect();
      this.mainAnalyser?.disconnect();
      this.splitterNode?.disconnect();
      this.leftAnalyser?.disconnect();
      this.rightAnalyser?.disconnect();
      this.recordDest?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.isConnected = false;
  }
}

export function pickSupportedAudioMimeType(): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  if (typeof MediaRecorder === "undefined") return "";
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}
