import type { ChordVoicingType, NoteName, ScaleMode } from '../types';

export const NOTE_NAMES: NoteName[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// 8 Indian Sargam Swaras (Sa is tonic, Sa' is high octave tonic)
export const SARGAM_SWARAS = ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', "Sa'"] as const;
export const ROMAN_DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', "I'"] as const;

// Finger mappings for Left Hand
export const FINGER_MAPPING_LABELS: Record<number, string> = {
  1: 'INDEX',
  2: 'INDEX + MIDDLE',
  3: 'INDEX + MID + RING',
  4: 'FOUR FINGERS',
  5: 'OPEN PALM',
  6: 'THUMB + INDEX',
  7: 'THUMB + MID + RING',
  8: 'FULL HAND HIGH',
};

// Semitone offsets from root in Major and Natural Minor scales
export const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12];
export const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10, 12];

export function getMidiFromNote(noteStr: string): number {
  const match = noteStr.match(/^([A-G]#?)(-?\d+)$/);
  if (!match) return 60;
  const noteName = match[1] as NoteName;
  const octave = parseInt(match[2], 10);
  const noteIndex = NOTE_NAMES.indexOf(noteName);
  return (octave + 1) * 12 + noteIndex;
}

export function getNoteFromMidi(midi: number): { noteName: NoteName; octave: number; note: string } {
  const noteIndex = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const noteName = NOTE_NAMES[noteIndex];
  return {
    noteName,
    octave,
    note: `${noteName}${octave}`,
  };
}

/**
 * Returns the 8 movable scale notes for a given Root Key and Mode (e.g. C -> [C, D, E, F, G, A, B, C])
 */
export function getScaleNotesForRoot(rootKey: NoteName, mode: ScaleMode = 'major'): { sargam: string; noteName: NoteName; degree: number; roman: string }[] {
  const rootIndex = NOTE_NAMES.indexOf(rootKey);
  const intervals = mode === 'major' ? MAJOR_INTERVALS : MINOR_INTERVALS;

  return SARGAM_SWARAS.map((swara, idx) => {
    const semitones = intervals[idx] || 0;
    const noteIdx = (rootIndex + semitones) % 12;
    return {
      sargam: swara,
      noteName: NOTE_NAMES[noteIdx],
      degree: idx + 1,
      roman: ROMAN_DEGREES[idx] || `${idx + 1}`,
    };
  });
}

/**
 * Builds scale-degree chords based on Left Hand degree (1..8), Mode (major/minor), and Right Hand voicing
 */
export function buildGestureChord(
  rootKey: NoteName,
  mode: ScaleMode,
  scaleDegree: number, // 1..8 (I..I')
  voicing: ChordVoicingType,
  baseOctave = 4
): {
  chordName: string;
  sargamLabel: string;
  notes: string[];
  rootNote: string;
} {
  const rootIndex = NOTE_NAMES.indexOf(rootKey);
  const intervals = mode === 'major' ? MAJOR_INTERVALS : MINOR_INTERVALS;
  const degreeIdx = Math.max(0, Math.min(7, scaleDegree - 1));

  // Calculate degree root semitone offset
  const degreeSemitones = intervals[degreeIdx];
  const degreeMidi = (baseOctave + 1) * 12 + rootIndex + degreeSemitones;
  const rootNoteObj = getNoteFromMidi(degreeMidi);

  const roman = ROMAN_DEGREES[degreeIdx] || `${scaleDegree}`;
  const sargam = SARGAM_SWARAS[degreeIdx] || 'Sa';
  const modeLabel = mode === 'major' ? 'Maj' : 'Min';

  // Build chord notes according to scale degrees (stacked 3rds in scale)
  const chordDegreeOffsets = [
    intervals[degreeIdx % 7], // Root (1st)
    intervals[(degreeIdx + 2) % 7] + ((degreeIdx + 2) >= 7 ? 12 : 0), // 3rd
    intervals[(degreeIdx + 4) % 7] + ((degreeIdx + 4) >= 7 ? 12 : 0), // 5th
    intervals[(degreeIdx + 6) % 7] + ((degreeIdx + 6) >= 7 ? 12 : 0), // 7th
    intervals[(degreeIdx + 1) % 7] + 12, // 9th extension
  ];

  const baseMidiRoot = (baseOctave + 1) * 12 + rootIndex;
  const note1 = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[0]).note;
  const note3 = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[1]).note;
  const note5 = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[2]).note;
  const note7 = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[3]).note;
  const note9 = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[4]).note;

  // Bass note (1 octave below root)
  const bassNote = getNoteFromMidi(baseMidiRoot + chordDegreeOffsets[0] - 12).note;

  let notes: string[] = [note1];
  let chordName = `${rootNoteObj.noteName} (${roman})`;
  let sargamLabel = `${sargam}`;

  switch (voicing) {
    case 'single':
      notes = [note1];
      chordName = `${rootNoteObj.noteName} (${roman} Solo)`;
      sargamLabel = `${sargam} (Swara)`;
      break;

    case 'interval':
      notes = [bassNote, note5];
      chordName = `${rootNoteObj.noteName}5 (${roman} Power 5th)`;
      sargamLabel = `${sargam}-Pa Interval`;
      break;

    case 'triad':
      notes = [bassNote, note1, note3, note5];
      chordName = `${rootNoteObj.noteName} ${modeLabel} (${roman} Triad)`;
      sargamLabel = `${sargam} Triad`;
      break;

    case 'seventh':
      notes = [bassNote, note1, note3, note5, note7];
      chordName = `${rootNoteObj.noteName} ${modeLabel}7 (${roman} 7th)`;
      sargamLabel = `${sargam}7 Extended`;
      break;

    case 'full':
      notes = [bassNote, note1, note3, note5, note7, note9];
      chordName = `${rootNoteObj.noteName} ${modeLabel}9 (${roman} Full)`;
      sargamLabel = `${sargam} Full Ensemble`;
      break;
  }

  return {
    chordName,
    sargamLabel,
    notes,
    rootNote: note1,
  };
}
