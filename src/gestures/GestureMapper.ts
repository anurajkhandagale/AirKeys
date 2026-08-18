import type { LeftHandState, LiveMusicalState, NoteName, RightHandState, ScaleMode } from '../types';
import { SynthEngine } from '../audio/SynthEngine';

export interface GestureMapperCallbacks {
  onMusicalStateChange: (state: LiveMusicalState) => void;
  onLoopEvent?: (event: any) => void;
}

export class GestureMapper {
  private synthEngine: SynthEngine;
  private rootKey: NoteName = 'C';
  private lastDegree = -1;
  private lastMode: ScaleMode = 'major';
  private lastVoicing = '';
  private lastTriggerTime = 0;
  private cooldownMs = 120;
  private isCurrentlyPlaying = false;

  constructor() {
    this.synthEngine = SynthEngine.getInstance();
  }

  public setRootKey(k: NoteName): void {
    this.rootKey = k;
  }

  public processHands(
    leftHand: LeftHandState | null,
    rightHand: RightHandState | null,
    callbacks: GestureMapperCallbacks
  ): void {
    const now = performance.now();

    // If Right hand has 0 fingers raised or no right hand -> silence
    if (!rightHand || rightHand.raisedCount === 0) {
      if (this.isCurrentlyPlaying) {
        this.synthEngine.releaseAll();
        this.isCurrentlyPlaying = false;
        callbacks.onMusicalStateChange({
          rootKey: this.rootKey,
          mode: leftHand?.isMinor ? 'minor' : 'major',
          scaleDegree: leftHand?.scaleDegree || 1,
          chordName: 'Silent (No Right Hand)',
          chordNotes: [],
          sargamLabel: '--',
          activeFinger: leftHand?.activeFingerLabel || 'NONE',
          volume: 0,
          filterCutoff: 4500,
          isPlaying: false,
        });
      }
      return;
    }

    // Default Left Hand to I (Root) and Major if only Right hand is visible
    const degree = leftHand ? leftHand.scaleDegree : 1;
    const mode: ScaleMode = leftHand && leftHand.isMinor ? 'minor' : 'major';
    const voicing = rightHand.voicing;
    const volume = rightHand.verticalHeight;
    const filterCutoff = rightHand.filterCutoffHz;

    // Check if chord structure changed
    const chordSignature = `${degree}-${mode}-${voicing}`;
    const shouldRetrigger =
      !this.isCurrentlyPlaying ||
      chordSignature !== `${this.lastDegree}-${this.lastMode}-${this.lastVoicing}`;

    if (shouldRetrigger && now - this.lastTriggerTime > this.cooldownMs) {
      this.lastDegree = degree;
      this.lastMode = mode;
      this.lastVoicing = voicing;
      this.lastTriggerTime = now;
      this.isCurrentlyPlaying = true;
    }

    // Update Tone.js sound (continuous parameters volume & filter apply without retrigger stutter)
    const result = this.synthEngine.updateGestureChord(
      this.rootKey,
      mode,
      degree,
      voicing,
      volume,
      filterCutoff
    );

    const liveState: LiveMusicalState = {
      rootKey: this.rootKey,
      mode,
      scaleDegree: degree,
      chordName: result.chordName,
      chordNotes: result.notes,
      sargamLabel: result.sargamLabel,
      activeFinger: leftHand ? leftHand.activeFingerLabel : 'NONE',
      volume,
      filterCutoff,
      isPlaying: true,
    };

    callbacks.onMusicalStateChange(liveState);

    if (callbacks.onLoopEvent) {
      callbacks.onLoopEvent({
        type: 'chord',
        notes: result.notes,
        volume,
        filterCutoff,
      });
    }
  }

  public release(): void {
    this.synthEngine.releaseAll();
    this.isCurrentlyPlaying = false;
  }
}
