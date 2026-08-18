import * as Tone from 'tone';
import type { ChordVoicingType, InstrumentPreset, NoteName, ScaleMode } from '../types';
import { buildGestureChord } from '../music/notes';

export class SynthEngine {
  private static instance: SynthEngine | null = null;
  private synth: Tone.PolySynth | null = null;
  private masterVolumeNode: Tone.Volume | null = null;
  private limiter: Tone.Limiter | null = null;
  private reverb: Tone.Reverb | null = null;
  private filter: Tone.Filter | null = null;
  private delay: Tone.FeedbackDelay | null = null;
  private analyser: Tone.Analyser | null = null;
  private isInitialized = false;

  private currentNotes: string[] = [];
  private currentPreset: InstrumentPreset = 'soft-synth';
  private userMasterVolumeLevel = 100; // 0..200 scale
  private liveHandVolumeModulation = 0.8; // 0.1..1.0 from right hand height

  private constructor() {}

  public static getInstance(): SynthEngine {
    if (!SynthEngine.instance) {
      SynthEngine.instance = new SynthEngine();
    }
    return SynthEngine.instance;
  }

  public async init(): Promise<void> {
    if (this.isInitialized) {
      await this.ensureRunning();
      return;
    }

    // Explicit user-driven Tone.js startup
    await Tone.start();

    // 1. Brickwall Limiter to avoid any clipping / distortion even when boosted up to volume 200
    this.limiter = new Tone.Limiter(-0.5).toDestination();

    // 2. Master Volume Node
    this.masterVolumeNode = new Tone.Volume(0);
    this.masterVolumeNode.connect(this.limiter);

    // 3. Analyser node for real-time waveform visualizer
    this.analyser = new Tone.Analyser('waveform', 512);
    this.masterVolumeNode.connect(this.analyser);

    // 4. Reverb node (subtle ambient acoustic space)
    this.reverb = new Tone.Reverb({
      decay: 2.5,
      wet: 0.3,
      preDelay: 0.01,
    });
    // Generate reverb impulse response
    try {
      await this.reverb.generate();
    } catch (e) {
      console.warn('[AirKeys Synth] Reverb generate warning:', e);
    }

    // 5. Feedback Delay node
    this.delay = new Tone.FeedbackDelay({
      delayTime: '8n',
      feedback: 0.2,
      wet: 0.12,
    });

    // 6. Lowpass Filter for Tone / Expression modulation
    this.filter = new Tone.Filter({
      frequency: 4500,
      type: 'lowpass',
      rolloff: -24,
      Q: 1.2,
    });

    // 7. Persistent PolySynth with strictly bounded voices (8 max polyphony)
    this.createSynthInstance();

    this.isInitialized = true;
    this.applyMasterVolumeGain();
  }

  private createSynthInstance(): void {
    if (this.synth) {
      try {
        this.synth.releaseAll();
        this.synth.dispose();
      } catch (e) {}
    }

    // Bounded 8-voice polyphony prevents mobile CPU exhaustion
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.06,
        decay: 0.3,
        sustain: 0.7,
        release: 0.8,
      },
    });
    this.synth.maxPolyphony = 8;

    // Chain: Synth -> Filter -> Delay -> Reverb -> MasterVolume -> Limiter -> Destination
    if (this.filter && this.delay && this.reverb && this.masterVolumeNode) {
      this.synth.chain(this.filter, this.delay, this.reverb, this.masterVolumeNode);
    }
  }

  /**
   * Resumes AudioContext safely if suspended by mobile browser
   */
  public async ensureRunning(): Promise<void> {
    try {
      if (Tone.context.state !== 'running') {
        await Tone.context.resume();
        await Tone.start();
      }
    } catch (e) {
      console.warn('[AirKeys Synth] Error resuming AudioContext:', e);
    }
  }

  public isReady(): boolean {
    return this.isInitialized && Tone.context.state === 'running';
  }

  public getAudioContextState(): string {
    return Tone.context.state;
  }

  public getActiveVoiceCount(): number {
    if (!this.synth) return 0;
    return this.currentNotes.length;
  }

  /**
   * Master volume control with range 0..200
   * 0 = Silent
   * 100 = 0 dB (Nominal standard max)
   * 200 = +8 dB (Boosted output through brickwall limiter)
   */
  public setUserMasterVolume(vol: number): void {
    this.userMasterVolumeLevel = Math.max(0, Math.min(200, vol));
    this.applyMasterVolumeGain();
  }

  public getUserMasterVolume(): number {
    return this.userMasterVolumeLevel;
  }

  private applyMasterVolumeGain(): void {
    if (!this.masterVolumeNode) return;

    if (this.userMasterVolumeLevel <= 0) {
      this.masterVolumeNode.volume.value = -Infinity;
      return;
    }

    let targetDb: number;
    if (this.userMasterVolumeLevel <= 100) {
      // 1..100: -40dB to 0dB logarithmic
      const normalized = this.userMasterVolumeLevel / 100;
      targetDb = Tone.gainToDb(Math.max(0.01, normalized));
    } else {
      // 101..200: 0dB to +8dB headroom boost
      const boostRatio = (this.userMasterVolumeLevel - 100) / 100;
      targetDb = boostRatio * 8;
    }

    // Apply live right-hand height volume modulation (-6dB attenuation when low hand)
    const handModDb = Tone.gainToDb(Math.max(0.2, this.liveHandVolumeModulation));
    const combinedDb = Math.min(10, targetDb + handModDb);

    this.masterVolumeNode.volume.rampTo(combinedDb, 0.05);
  }

  /**
   * Continuous volume modulation (Right Hand Height Y)
   */
  public setLiveVolume(normalizedVal: number): void {
    const clamped = Math.max(0.1, Math.min(1.0, normalizedVal));
    if (Math.abs(this.liveHandVolumeModulation - clamped) > 0.03) {
      this.liveHandVolumeModulation = clamped;
      this.applyMasterVolumeGain();
    }
  }

  /**
   * Continuous tone/filter modulation (Right Wrist Tilt)
   */
  public setLiveFilter(freqHz: number): void {
    if (!this.filter) return;
    const clamped = Math.max(500, Math.min(13000, freqHz));
    this.filter.frequency.rampTo(clamped, 0.05);
  }

  /**
   * Updates chord without retriggering attack if chord notes have not changed
   */
  public updateGestureChord(
    rootKey: NoteName,
    mode: ScaleMode,
    scaleDegree: number,
    voicing: ChordVoicingType,
    volumeNormalized: number,
    filterCutoffHz: number
  ): { chordName: string; sargamLabel: string; notes: string[] } {
    const chordData = buildGestureChord(rootKey, mode, scaleDegree, voicing, 4);

    // Apply continuous modulation smoothly without voice recreation
    this.setLiveVolume(volumeNormalized);
    this.setLiveFilter(filterCutoffHz);

    // Check if chord notes changed
    const newNotesSorted = [...chordData.notes].sort().join(',');
    const currentNotesSorted = [...this.currentNotes].sort().join(',');

    if (newNotesSorted !== currentNotesSorted) {
      if (this.synth && this.isInitialized) {
        try {
          if (Tone.context.state !== 'running') {
            Tone.context.resume();
          }

          // Release previous notes cleanly
          if (this.currentNotes.length > 0) {
            this.synth.triggerRelease(this.currentNotes, Tone.now() + 0.01);
          }

          // Trigger new notes with velocity based on hand expression
          const velocity = Math.max(0.3, Math.min(1.0, volumeNormalized));
          this.synth.triggerAttack(chordData.notes, Tone.now() + 0.02, velocity);
          this.currentNotes = chordData.notes;
        } catch (e) {
          console.warn('[AirKeys Synth] Trigger error:', e);
        }
      }
    }

    return chordData;
  }

  public releaseAll(): void {
    if (!this.synth) return;
    try {
      if (this.currentNotes.length > 0) {
        this.synth.triggerRelease(this.currentNotes, Tone.now() + 0.02);
      } else {
        this.synth.releaseAll();
      }
      this.currentNotes = [];
    } catch (e) {
      console.warn('[AirKeys Synth] Release error:', e);
    }
  }

  public playDirectNotes(notes: string[], duration = '8n', velocity = 0.8): void {
    if (!this.synth || !this.isInitialized) return;
    try {
      this.ensureRunning();
      this.synth.triggerAttackRelease(notes, duration, Tone.now(), velocity);
    } catch (e) {}
  }

  public setPreset(p: InstrumentPreset): void {
    this.currentPreset = p;
    if (!this.synth) return;

    switch (p) {
      case 'soft-synth':
        this.synth.set({
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.06, decay: 0.3, sustain: 0.7, release: 0.8 },
        });
        break;
      case 'grand-piano':
        this.synth.set({
          oscillator: { type: 'sine' },
          envelope: { attack: 0.005, decay: 0.6, sustain: 0.15, release: 0.7 },
        });
        break;
      case 'warm-pad':
        this.synth.set({
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.35, decay: 0.8, sustain: 0.8, release: 1.5 },
        });
        break;
      case 'neon-lead':
        this.synth.set({
          oscillator: { type: 'sawtooth' },
          envelope: { attack: 0.02, decay: 0.25, sustain: 0.6, release: 0.5 },
        });
        break;
      case 'sub-bass':
        this.synth.set({
          oscillator: { type: 'square' },
          envelope: { attack: 0.01, decay: 0.25, sustain: 0.6, release: 0.4 },
        });
        break;
    }
  }

  public getWaveformData(): Float32Array {
    if (!this.analyser) return new Float32Array(512);
    return this.analyser.getValue() as Float32Array;
  }

  public getPreset(): InstrumentPreset {
    return this.currentPreset;
  }
}
