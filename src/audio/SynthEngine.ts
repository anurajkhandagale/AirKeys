import * as Tone from 'tone';
import type { ChordVoicingType, InstrumentPreset, NoteName, ScaleMode } from '../types';
import { buildGestureChord } from '../music/notes';

export class SynthEngine {
  private static instance: SynthEngine | null = null;
  private synth: Tone.PolySynth | null = null;
  private masterVolume: Tone.Volume | null = null;
  private reverb: Tone.Reverb | null = null;
  private filter: Tone.Filter | null = null;
  private delay: Tone.FeedbackDelay | null = null;
  private analyser: Tone.Analyser | null = null;
  private isInitialized = false;

  private currentNotes: string[] = [];
  private currentPreset: InstrumentPreset = 'soft-synth';

  private constructor() {}

  public static getInstance(): SynthEngine {
    if (!SynthEngine.instance) {
      SynthEngine.instance = new SynthEngine();
    }
    return SynthEngine.instance;
  }

  public async init(): Promise<void> {
    if (this.isInitialized) {
      if (Tone.context.state !== 'running') {
        await Tone.start();
      }
      return;
    }

    await Tone.start();

    // Master volume (smooth gain)
    this.masterVolume = new Tone.Volume(-2).toDestination();

    // Analyser node for real-time waveform visualizer
    this.analyser = new Tone.Analyser('waveform', 512);
    this.masterVolume.connect(this.analyser);

    // Reverb node (subtle ambient space)
    this.reverb = new Tone.Reverb({
      decay: 2.8,
      wet: 0.35,
      preDelay: 0.02,
    });
    await this.reverb.generate();

    // Delay node
    this.delay = new Tone.FeedbackDelay({
      delayTime: '8n',
      feedback: 0.25,
      wet: 0.15,
    });

    // Lowpass filter for Right Wrist Tone modulation
    this.filter = new Tone.Filter({
      frequency: 4500,
      type: 'lowpass',
      rolloff: -24,
      Q: 1.5,
    });

    // Build Synth Voice Chain
    this.createSynthInstance();

    this.isInitialized = true;
  }

  private createSynthInstance(): void {
    if (this.synth) {
      try {
        this.synth.releaseAll();
        this.synth.dispose();
      } catch (e) {}
    }

    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.08,
        decay: 0.3,
        sustain: 0.75,
        release: 1.2,
      },
    });

    // Chain: synth -> Filter -> Delay -> Reverb -> Master
    if (this.filter && this.delay && this.reverb && this.masterVolume) {
      this.synth.chain(this.filter, this.delay, this.reverb, this.masterVolume);
    }
  }

  public async resume(): Promise<void> {
    if (Tone.context.state !== 'running') {
      await Tone.start();
    }
  }

  public isReady(): boolean {
    return this.isInitialized && Tone.context.state === 'running';
  }

  /**
   * Plays a gesture chord without retriggering if notes haven't changed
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

    // Apply continuous parameters smoothly
    this.setLiveVolume(volumeNormalized);
    this.setLiveFilter(filterCutoffHz);

    // Check if chord notes changed
    const newNotesSorted = [...chordData.notes].sort().join(',');
    const currentNotesSorted = [...this.currentNotes].sort().join(',');

    if (newNotesSorted !== currentNotesSorted) {
      this.resume();
      if (this.synth && this.isInitialized) {
        try {
          if (this.currentNotes.length > 0) {
            this.synth.triggerRelease(this.currentNotes, Tone.now() + 0.01);
          }
          this.synth.triggerAttack(chordData.notes, Tone.now(), Math.max(0.2, volumeNormalized));
          this.currentNotes = chordData.notes;
        } catch (e) {
          console.warn('Synth trigger error:', e);
        }
      }
    }

    return chordData;
  }

  public releaseAll(): void {
    if (!this.synth) return;
    try {
      this.synth.releaseAll();
      this.currentNotes = [];
    } catch (e) {}
  }

  /**
   * Continuous volume modulation (Right Hand Height Y)
   */
  public setLiveVolume(normalizedVal: number): void {
    if (!this.masterVolume) return;
    const clamped = Math.max(0.01, Math.min(1.0, normalizedVal));
    const db = Tone.gainToDb(clamped);
    this.masterVolume.volume.rampTo(db, 0.04);
  }

  /**
   * Continuous tone/filter modulation (Right Wrist Tilt)
   */
  public setLiveFilter(freqHz: number): void {
    if (!this.filter) return;
    const clamped = Math.max(400, Math.min(14000, freqHz));
    this.filter.frequency.rampTo(clamped, 0.04);
  }

  public playDirectNotes(notes: string[], duration = '8n', velocity = 0.8): void {
    if (!this.synth || !this.isInitialized) return;
    try {
      this.resume();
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
          envelope: { attack: 0.08, decay: 0.3, sustain: 0.75, release: 1.2 },
        });
        break;
      case 'grand-piano':
        this.synth.set({
          oscillator: { type: 'sine' },
          envelope: { attack: 0.005, decay: 0.7, sustain: 0.15, release: 0.9 },
        });
        break;
      case 'warm-pad':
        this.synth.set({
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.45, decay: 1.0, sustain: 0.85, release: 2.2 },
        });
        break;
      case 'neon-lead':
        this.synth.set({
          oscillator: { type: 'sawtooth' },
          envelope: { attack: 0.02, decay: 0.25, sustain: 0.6, release: 0.6 },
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
