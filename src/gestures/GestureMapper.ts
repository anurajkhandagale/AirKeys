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
  private cooldownMs = 90; // Responsive triggering with minimum jitter debounce
  private isCurrentlyPlaying = false;

  // State change caching to avoid unnecessary React re-renders
  private lastDispatchedState: string = '';
  private lastDispatchTime = 0;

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

    // If Right hand has 0 fingers raised or no right hand -> Silence
    if (!rightHand || rightHand.raisedCount === 0) {
      if (this.isCurrentlyPlaying) {
        this.synthEngine.releaseAll();
        this.isCurrentlyPlaying = false;
        this.lastDegree = -1;

        const silentState: LiveMusicalState = {
          rootKey: this.rootKey,
          mode: leftHand?.isMinor ? 'minor' : 'major',
          scaleDegree: leftHand?.scaleDegree || 1,
          chordName: 'Ready • Raise hands in camera',
          chordNotes: [],
          sargamLabel: '--',
          activeFinger: leftHand?.activeFingerLabel || 'NONE',
          volume: 0,
          filterCutoff: 4500,
          isPlaying: false,
        };

        this.lastDispatchedState = JSON.stringify({ isPlaying: false, scaleDegree: silentState.scaleDegree });
        callbacks.onMusicalStateChange(silentState);
      }
      return;
    }

    // Left hand defines scale degree (1..8 / Sa..Sa') & mode (Major/Minor)
    const degree = leftHand ? leftHand.scaleDegree : 1;
    const mode: ScaleMode = leftHand && leftHand.isMinor ? 'minor' : 'major';
    const voicing = rightHand.voicing;
    const volume = rightHand.verticalHeight;
    const filterCutoff = rightHand.filterCutoffHz;

    // Check if musical note/chord state changed
    const chordSignature = `${degree}-${mode}-${voicing}`;
    const isNewChord =
      !this.isCurrentlyPlaying ||
      chordSignature !== `${this.lastDegree}-${this.lastMode}-${this.lastVoicing}`;

    if (isNewChord && now - this.lastTriggerTime > this.cooldownMs) {
      this.lastDegree = degree;
      this.lastMode = mode;
      this.lastVoicing = voicing;
      this.lastTriggerTime = now;
      this.isCurrentlyPlaying = true;
    }

    // Continuous audio updates without resetting voices
    const result = this.synthEngine.updateGestureChord(
      this.rootKey,
      mode,
      degree,
      voicing,
      volume,
      filterCutoff
    );

    // Only dispatch React state update if key musical properties changed or on throttled interval (250ms)
    const stateKey = `${this.rootKey}_${mode}_${degree}_${result.chordName}_${leftHand?.activeFingerLabel}_${this.isCurrentlyPlaying}`;
    const timeSinceLastDispatch = now - this.lastDispatchTime;

    if (stateKey !== this.lastDispatchedState || timeSinceLastDispatch > 250) {
      this.lastDispatchedState = stateKey;
      this.lastDispatchTime = now;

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
    }

    if (callbacks.onLoopEvent && isNewChord) {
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
    this.lastDegree = -1;
    this.lastDispatchedState = '';
  }
}
