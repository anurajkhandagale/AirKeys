import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getScaleNotesForRoot } from '../music/notes';

export const GESTURE_GUIDE_MAP: Record<number, { name: string; emoji: string; desc: string; alt: string }> = {
  1: { name: 'Sa', emoji: '☝️', desc: 'Index finger alone', alt: 'Index' },
  2: { name: 'Re', emoji: '✌️', desc: 'Index + Middle fingers', alt: 'Index + Middle' },
  3: { name: 'Ga', emoji: '🤟', desc: 'Index + Middle + Ring', alt: 'Index + Mid + Ring' },
  4: { name: 'Ma', emoji: '🖖', desc: 'Four fingers (no thumb)', alt: 'Four Fingers' },
  5: { name: 'Pa', emoji: '🖐️', desc: 'Open Palm (All 5 fingers)', alt: 'All 5 Fingers' },
  6: { name: 'Dha', emoji: '🤞', desc: 'Index + 3rd finger (Ring)', alt: 'Index + 3rd' },
  7: { name: 'Ni', emoji: '🤘', desc: 'Index + 4th finger (Pinky)', alt: 'Index + 4th' },
  8: { name: "Sa'", emoji: '👌', desc: 'Index + Thumb', alt: 'Index + Thumb' },
};

export const CenterKeyOverlay: React.FC = () => {
  const { rootKey, liveState } = useApp();
  const [selectedInfoDegree, setSelectedInfoDegree] = useState<number | null>(null);
  const [showCheatSheet, setShowCheatSheet] = useState(false);

  const scaleNotes = getScaleNotesForRoot(rootKey, liveState.mode);
  const activeDegree = liveState.isPlaying ? liveState.scaleDegree : null;
  const activeFingerName = liveState.isPlaying ? liveState.activeFinger : '';

  return (
    <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 select-none flex flex-col items-center animate-fadeIn">
      {/* Active Finger Pointer Indicator */}
      <div className="h-7 flex items-center justify-center transition-all duration-200 pointer-events-none">
        {activeDegree && activeFingerName && activeFingerName !== 'NONE' ? (
          <div className="flex flex-col items-center animate-bounce">
            <div className="px-2.5 py-0.5 rounded-md bg-cyan-500/95 text-slate-950 text-[10px] font-black font-mono tracking-wider uppercase shadow-lg shadow-cyan-500/40">
              ✦ {activeFingerName}
            </div>
            <div className="w-0.5 h-1.5 bg-cyan-400" />
          </div>
        ) : (
          <button
            onClick={() => setShowCheatSheet(true)}
            className="pointer-events-auto flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-slate-700/60 text-[10px] font-mono text-cyan-300 hover:text-cyan-200 hover:bg-slate-800 transition"
          >
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Tap for Finger Gestures Guide (Sa..Sa')</span>
          </button>
        )}
      </div>

      {/* 60% Translucent Central Musical Guide Panel */}
      <div className="glass-panel-glow px-3 sm:px-5 py-2 sm:py-2.5 rounded-2xl sm:rounded-3xl border border-cyan-500/30 bg-slate-950/60 backdrop-blur-lg shadow-2xl shadow-cyan-950/40 flex items-center space-x-1 sm:space-x-2.5">
        {scaleNotes.map((note) => {
          const isActive = activeDegree === note.degree;
          const guide = GESTURE_GUIDE_MAP[note.degree];

          return (
            <button
              key={note.degree}
              onClick={() => setSelectedInfoDegree(selectedInfoDegree === note.degree ? null : note.degree)}
              className={`relative flex flex-col items-center justify-center px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl transition-all duration-200 border cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-b from-cyan-400/30 to-indigo-600/40 border-cyan-300 text-cyan-200 scale-110 shadow-lg shadow-cyan-400/50 -translate-y-1 ring-1 ring-cyan-300/60'
                  : 'bg-slate-900/40 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-900/80'
              }`}
              title={`${note.sargam}: ${guide?.desc}`}
            >
              {/* Sargam Swara (Sa, Re, Ga, Ma, Pa, Dha, Ni, Sa') */}
              <span
                className={`font-black font-mono text-xs sm:text-base tracking-tight ${
                  isActive ? 'text-cyan-100 drop-shadow-[0_0_8px_rgba(6,182,212,0.9)]' : 'text-slate-200'
                }`}
              >
                {note.sargam}
              </span>

              {/* Dynamic Western Note Name (C, D, E, F, G, A, B, C) */}
              <span
                className={`font-mono text-[9px] sm:text-[10px] font-bold ${
                  isActive ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {note.noteName}
              </span>

              {/* Subtle bottom active indicator */}
              {isActive && (
                <div className="absolute -bottom-1 w-2.5 sm:w-4 h-0.5 sm:h-1 rounded-full bg-cyan-400 shadow-sm shadow-cyan-300" />
              )}
            </button>
          );
        })}
      </div>

      {/* Mini Tooltip for Selected Swara Key */}
      {selectedInfoDegree && GESTURE_GUIDE_MAP[selectedInfoDegree] && (
        <div className="mt-2 p-2.5 rounded-xl bg-slate-950/95 border border-cyan-500/50 text-xs font-mono text-center shadow-2xl flex items-center space-x-2 animate-fadeIn">
          <span className="text-lg">{GESTURE_GUIDE_MAP[selectedInfoDegree].emoji}</span>
          <div className="text-left">
            <div className="font-bold text-cyan-300">
              {GESTURE_GUIDE_MAP[selectedInfoDegree].name}: {GESTURE_GUIDE_MAP[selectedInfoDegree].desc}
            </div>
            <div className="text-[10px] text-slate-400">Left Hand Gesture ({GESTURE_GUIDE_MAP[selectedInfoDegree].alt})</div>
          </div>
          <button
            onClick={() => setSelectedInfoDegree(null)}
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Full Sargam Gestures Modal */}
      {showCheatSheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-lg glass-panel-glow p-5 rounded-3xl border border-cyan-500/40 bg-slate-950/95 shadow-2xl space-y-4 font-mono">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center space-x-2 text-cyan-300 font-bold text-sm">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>AirKeys Left Hand Sargam Gestures (Sa..Sa')</span>
              </div>
              <button
                onClick={() => setShowCheatSheet(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {Object.entries(GESTURE_GUIDE_MAP).map(([degree, info]) => (
                <div
                  key={degree}
                  className="p-2.5 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col items-center text-center space-y-1"
                >
                  <span className="text-2xl">{info.emoji}</span>
                  <div className="font-black text-amber-300 text-sm">{info.name}</div>
                  <div className="text-[10px] font-bold text-slate-300">{info.desc}</div>
                  <div className="text-[9px] text-slate-500 uppercase">{info.alt}</div>
                </div>
              ))}
            </div>

            <div className="p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-[11px] text-slate-300 text-center">
              💡 <strong>Tip:</strong> Left hand selects Swara ($Sa \dots Sa'$), Right hand shapes Voicing & Tone!
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
