export type NoteName = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export type ScaleMode = 'major' | 'minor';

export type LeftWristMode = 'auto' | 'locked_major' | 'locked_minor';

export type CameraStatus = 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable' | 'in_use' | 'insecure';

export type LearnModeLevel = 'beginner' | 'practice' | 'performance';

export interface FingerState {
  name: 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
  fingerIndex: number;
  isRaised: boolean;
  confidence: number;
  tipX: number;
  tipY: number;
  tipZ: number;
}

export type ChordVoicingType = 'single' | 'interval' | 'triad' | 'seventh' | 'full';

export interface LeftHandState {
  scaleDegree: number; // 1..8 (Sa..Sa')
  degreeName: string; // "I", "II", "III", etc.
  sargamName: string; // "Sa", "Re", "Ga", "Ma", "Pa", "Dha", "Ni", "Sa'"
  activeFingerLabel: string; // "INDEX", "MIDDLE", "THUMB", etc.
  isMinor: boolean;
  wristTiltAngle: number; // in degrees
  wristTiltLabel: 'MAJOR' | 'MINOR';
  raisedCount: number;
  palmX: number;
  palmY: number;
  confidence: number;
}

export interface RightHandState {
  voicing: ChordVoicingType;
  voicingLabel: string; // "SINGLE", "INTERVAL", "TRIAD", "7TH", "FULL", "VOL UP", "VOL DOWN"
  raisedCount: number;
  verticalHeight: number; // 0.0 (bottom) .. 1.0 (top)
  volumePercent: number; // 0 .. 100
  wristTiltAngle: number; // in degrees
  filterCutoffHz: number; // 400 .. 12000 Hz
  toneLabel: string; // "WARM", "NEUTRAL", "BRIGHT"
  palmX: number;
  palmY: number;
  confidence: number;
  isThumbsUp?: boolean;
  isThumbsDown?: boolean;
}

export interface LiveMusicalState {
  rootKey: NoteName;
  mode: ScaleMode;
  scaleDegree: number; // 1..8
  chordName: string; // e.g. "C Major", "F Minor Triad"
  chordNotes: string[]; // ["C4", "E4", "G4"]
  sargamLabel: string; // "Sa Triad"
  activeFinger: string; // "INDEX", "MIDDLE", etc.
  volume: number; // 0..1
  filterCutoff: number; // Hz
  isPlaying: boolean;
}

export interface LooperEvent {
  timestampMs: number;
  type: 'note_on' | 'note_off' | 'volume' | 'filter';
  notes?: string[];
  volume?: number;
  filterCutoff?: number;
}

export interface LooperTrack {
  id: number;
  name: string;
  isRecording: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  events: LooperEvent[];
  durationMs: number;
}

export type InstrumentPreset =
  | 'soft-synth'
  | 'grand-piano'
  | 'warm-pad'
  | 'neon-lead'
  | 'sub-bass';

export type NotationSystem = 'sargam' | 'western';

export type ActiveTab = 'synth' | 'learn' | 'looper';

export interface IndianSongNote {
  sargam: string;
  degree: number; // 1..8 (1=Sa, 2=Re, 3=Ga, 4=Ma, 5=Pa, 6=Dha, 7=Ni, 8=Sa')
  duration: number;
  lyric?: string;
}

export interface IndianSongDefinition {
  id: string;
  title: string;
  hindiTitle: string;
  difficulty: 'Easy' | 'Medium' | 'Advanced';
  recommendedKey: NoteName;
  notes: IndianSongNote[];
  description: string;
  culturalNote: string;
}
