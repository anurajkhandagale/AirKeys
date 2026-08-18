import React, { useEffect, useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Award, Bug, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INDIAN_MELODIES } from '../music/indianSongs';
import { GESTURE_GUIDE_MAP } from './CenterKeyOverlay';
import type { IndianSongDefinition, LearnModeLevel } from '../types';

export const IndianLearnOverlay: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    liveState,
    setRootKey,
    learnLevel,
    setLearnLevel,
    isLearnDebugOpen,
    setIsLearnDebugOpen,
    synthEngine,
  } = useApp();

  const [selectedSong, setSelectedSong] = useState<IndianSongDefinition>(INDIAN_MELODIES[0]);
  const [currentNoteIndex, setCurrentNoteIndex] = useState(0);
  const [completedNotes, setCompletedNotes] = useState<number[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [feedbackState, setFeedbackState] = useState<'neutral' | 'correct' | 'try_again'>('neutral');
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [streak, setStreak] = useState(0);

  const lastAttemptTimeRef = useRef<number>(0);

  if (activeTab !== 'learn') return null;

  const currentTargetNote = selectedSong.notes[currentNoteIndex];
  const nextTargetNote = selectedSong.notes[currentNoteIndex + 1];
  const upcomingNotes = selectedSong.notes.slice(currentNoteIndex + 1, currentNoteIndex + 4);
  const currentGestureGuide = currentTargetNote ? GESTURE_GUIDE_MAP[currentTargetNote.degree] : null;

  const handleSelectSong = (song: IndianSongDefinition) => {
    setSelectedSong(song);
    setRootKey(song.recommendedKey);
    resetSong();
  };

  const resetSong = () => {
    setCurrentNoteIndex(0);
    setCompletedNotes([]);
    setIsFinished(false);
    setFeedbackState('neutral');
    setTotalAttempts(0);
    setCorrectAttempts(0);
    setStreak(0);
  };

  // Real-time gesture evaluation engine
  useEffect(() => {
    if (isFinished || !currentTargetNote || !liveState.isPlaying) return;

    const now = performance.now();
    if (now - lastAttemptTimeRef.current < 250) return; // Debounce attempts

    const detectedDegree = liveState.scaleDegree;
    const isMatch = detectedDegree === currentTargetNote.degree;

    if (isMatch) {
      lastAttemptTimeRef.current = now;
      setFeedbackState('correct');
      setTotalAttempts((p) => p + 1);
      setCorrectAttempts((p) => p + 1);
      setStreak((p) => p + 1);

      // Play subtle confirmation chime
      synthEngine.playDirectNotes(['C6', 'G6'], '16n', 0.5);

      const nextIndex = currentNoteIndex + 1;
      setCompletedNotes((prev) => [...prev, currentNoteIndex]);

      if (nextIndex >= selectedSong.notes.length) {
        setIsFinished(true);
        confetti({ particleCount: 150, spread: 85, origin: { y: 0.6 } });
      } else {
        setTimeout(() => {
          setCurrentNoteIndex(nextIndex);
          setFeedbackState('neutral');
        }, 180);
      }
    } else {
      // User played a note but it didn't match expected degree
      if (liveState.isPlaying) {
        setFeedbackState('try_again');
      }
    }
  }, [liveState, currentTargetNote, currentNoteIndex, selectedSong, isFinished, synthEngine]);

  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;
  const progressPercent = Math.round((completedNotes.length / selectedSong.notes.length) * 100);

  return (
    <div className="fixed inset-x-0 top-16 sm:top-20 z-50 flex justify-center p-3 pointer-events-none select-none animate-fadeIn font-mono">
      <div className="w-full max-w-2xl pointer-events-auto glass-panel-glow p-4 sm:p-5 rounded-3xl border border-amber-400/50 bg-slate-950/95 backdrop-blur-xl shadow-2xl space-y-3.5">
        {/* Header & Song Switcher */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
          <div className="flex items-center space-x-2">
            <span className="text-xl">🇮🇳</span>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-100 uppercase tracking-wider">
                {selectedSong.title}
              </h3>
              <p className="text-[10px] text-slate-400">{selectedSong.culturalNote}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Song Selector */}
            <select
              value={selectedSong.id}
              onChange={(e) => {
                const s = INDIAN_MELODIES.find((m) => m.id === e.target.value);
                if (s) handleSelectSong(s);
              }}
              className="bg-slate-900 border border-slate-700 text-amber-300 text-xs font-bold px-2.5 py-1 rounded-xl cursor-pointer"
            >
              {INDIAN_MELODIES.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-900 text-slate-200">
                  {m.title} ({m.difficulty})
                </option>
              ))}
            </select>

            {/* Difficulty Tier Tabs */}
            <div className="flex items-center bg-slate-900 p-0.5 rounded-xl border border-slate-800 text-[10px]">
              {(['beginner', 'practice', 'performance'] as LearnModeLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLearnLevel(lvl)}
                  className={`px-2 py-0.5 rounded-lg capitalize font-bold transition ${
                    learnLevel === lvl ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-slate-400'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              onClick={resetSong}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 border border-slate-700 transition"
              title="Restart Melody"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setIsLearnDebugOpen(!isLearnDebugOpen)}
              className={`p-1.5 rounded-xl border transition ${
                isLearnDebugOpen ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-slate-900 text-slate-400 border-slate-800'
              }`}
              title="Toggle Live Gesture Debug"
            >
              <Bug className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setActiveTab('synth')}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Learn Mode Guidance Cards (CURRENT / NEXT / UPCOMING) */}
        {!isFinished ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              {/* CURRENT NOTE CARD */}
              <div
                className={`p-3 rounded-2xl border transition-all duration-200 ${
                  feedbackState === 'correct'
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200 shadow-lg shadow-emerald-500/30 scale-105'
                    : feedbackState === 'try_again'
                    ? 'bg-amber-950/60 border-amber-400 text-amber-200'
                    : 'bg-slate-900/80 border-indigo-500/30 text-slate-200'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider text-slate-400">CURRENT TARGET</div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 mt-1 flex items-center justify-center space-x-1.5">
                  <span>{currentGestureGuide?.emoji}</span>
                  <span>{currentTargetNote?.sargam}</span>
                </div>
                {currentTargetNote?.lyric && (
                  <div className="text-[11px] text-slate-300 font-serif italic mt-0.5">
                    "{currentTargetNote.lyric}"
                  </div>
                )}
                <div className="text-[9px] text-slate-400 mt-1 font-mono">
                  {currentGestureGuide?.desc}
                </div>
              </div>

              {/* NEXT NOTE CARD */}
              {learnLevel !== 'performance' && (
                <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800 text-slate-400">
                  <div className="text-[10px] uppercase tracking-wider">NEXT NOTE</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-slate-200 mt-1">
                    {nextTargetNote ? nextTargetNote.sargam : 'End of Song'}
                  </div>
                  {nextTargetNote?.lyric && (
                    <div className="text-[11px] text-slate-400 font-serif italic mt-0.5">
                      "{nextTargetNote.lyric}"
                    </div>
                  )}
                </div>
              )}

              {/* UPCOMING NOTES HIGHWAY (Practice Mode) */}
              {learnLevel === 'practice' && (
                <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800 text-slate-400">
                  <div className="text-[10px] uppercase tracking-wider">UPCOMING SEQUENCE</div>
                  <div className="text-xs font-mono text-cyan-300 mt-2 flex items-center justify-center space-x-1">
                    {upcomingNotes.length > 0
                      ? upcomingNotes.map((n, i) => <span key={i}>[{n.sargam}]</span>)
                      : 'Final Swaras'}
                  </div>
                </div>
              )}
            </div>

            {/* Target Hand Instructions & Feedback */}
            <div
              className={`p-2.5 rounded-2xl border text-xs flex items-center justify-between transition ${
                feedbackState === 'correct'
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                  : feedbackState === 'try_again'
                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                  : 'bg-slate-900/60 border-slate-800 text-slate-300'
              }`}
            >
              <div>
                {feedbackState === 'correct' ? (
                  <span className="font-bold">✓ Correct! Swara played cleanly!</span>
                ) : feedbackState === 'try_again' ? (
                  <span>
                    Try again: {currentGestureGuide?.emoji} <strong>{currentGestureGuide?.desc}</strong> for{' '}
                    <strong>{currentTargetNote?.sargam}</strong>
                  </span>
                ) : (
                  <span>
                    {currentGestureGuide?.emoji} Raise <strong>{currentGestureGuide?.desc}</strong> on Left Hand
                  </span>
                )}
              </div>
              <div className="text-[11px] font-bold text-cyan-300">
                Streak: {streak} 🔥 • Accuracy: {accuracy}%
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
              <div
                className="bg-gradient-to-r from-amber-500 to-emerald-400 h-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        ) : (
          /* Completion Celebration */
          <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-500/60 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center mx-auto">
              <Award className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-black text-emerald-200">
                Melody Completed! You performed {selectedSong.title}! 🎉
              </h4>
              <p className="text-xs text-slate-300">
                Final Accuracy: {accuracy}% • Total Swaras: {selectedSong.notes.length}
              </p>
            </div>
            <button
              onClick={resetSong}
              className="px-6 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/25"
            >
              Play Again
            </button>
          </div>
        )}

        {/* Live Hand Debug Panel */}
        {isLearnDebugOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-cyan-500/40 text-[11px] font-mono space-y-1 text-slate-300">
            <div className="text-cyan-300 font-bold uppercase">HAND DEBUG INSPECTOR</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[10px]">
              <div>Left Hand: <span className="text-emerald-400">✓ Detected</span></div>
              <div>Active Finger: <span className="text-cyan-400">{liveState.activeFinger}</span></div>
              <div>Scale Degree: <span className="text-amber-400">{liveState.scaleDegree}</span></div>
              <div>Detected Swara: <span className="text-purple-400">{liveState.sargamLabel}</span></div>
              <div>Expected Swara: <span className="text-emerald-400">{currentTargetNote?.sargam}</span></div>
              <div>
                Match State:{' '}
                <span
                  className={
                    liveState.scaleDegree === currentTargetNote?.degree
                      ? 'text-emerald-400 font-bold'
                      : 'text-amber-400'
                  }
                >
                  {liveState.scaleDegree === currentTargetNote?.degree ? '✓ MATCH' : 'WAITING'}
                </span>
              </div>
              <div>Progress: <span className="text-sky-400">{currentNoteIndex + 1} / {selectedSong.notes.length}</span></div>
              <div>Accuracy: <span className="text-cyan-400">{accuracy}%</span></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
