import React from 'react';
import { Camera, Hand, Music, RotateCcw, Settings, Sparkles, SwitchCamera, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NOTE_NAMES } from '../music/notes';
import type { InstrumentPreset, LeftWristMode, NoteName } from '../types';

export const SettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    rootKey,
    setRootKey,
    leftWristMode,
    setLeftWristMode,
    notationSystem,
    setNotationSystem,
    preset,
    setPreset,
    masterVolume,
    setMasterVolume,
    isMirrored,
    setIsMirrored,
    facingMode,
    setFacingMode,
  } = useApp();

  if (!isSettingsOpen) return null;

  const presets: { id: InstrumentPreset; label: string; icon: string }[] = [
    { id: 'soft-synth', label: 'Soft Synth', icon: '🌌' },
    { id: 'grand-piano', label: 'Grand Piano', icon: '🎹' },
    { id: 'warm-pad', label: 'Warm Pad', icon: '✨' },
    { id: 'neon-lead', label: 'Neon Lead', icon: '⚡' },
    { id: 'sub-bass', label: 'Sub Bass', icon: '🔊' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fadeIn font-mono select-none">
      <div className="w-full max-w-xl glass-panel-glow p-6 rounded-3xl border border-cyan-500/40 bg-slate-950/95 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 uppercase tracking-wider">
                AIRKEYS PREFERENCES
              </h2>
              <p className="text-xs text-slate-400">Configure harmonic root, wrist mode & instrument sound</p>
            </div>
          </div>

          <button
            onClick={() => setIsSettingsOpen(false)}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Root Key & Notation */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-amber-400 flex items-center space-x-1.5">
            <Sparkles className="w-4 h-4" />
            <span>Root Key & Notation</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1">Harmonic Root Key</span>
              <select
                value={rootKey}
                onChange={(e) => setRootKey(e.target.value as NoteName)}
                className="w-full bg-slate-950 border border-slate-800 text-cyan-300 text-xs font-bold p-1.5 rounded-xl cursor-pointer"
              >
                {NOTE_NAMES.map((k) => (
                  <option key={k} value={k}>
                    Key of {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1">Notation Display</span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => setNotationSystem('western')}
                  className={`py-1 rounded-xl text-xs font-bold border transition ${
                    notationSystem === 'western'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Western
                </button>
                <button
                  onClick={() => setNotationSystem('sargam')}
                  className={`py-1 rounded-xl text-xs font-bold border transition ${
                    notationSystem === 'sargam'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  🇮🇳 Sargam
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Left Wrist Mode (Major / Minor) */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <label className="text-xs font-bold uppercase text-purple-400 flex items-center space-x-1.5">
            <Hand className="w-4 h-4" />
            <span>Left Wrist Mode (Major / Minor)</span>
          </label>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'auto', label: 'Auto Tilt', desc: 'Wrist tilt switches mode' },
              { id: 'locked_major', label: 'Locked Major', desc: 'Always Major chords' },
              { id: 'locked_minor', label: 'Locked Minor', desc: 'Always Minor chords' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setLeftWristMode(m.id as LeftWristMode)}
                className={`p-2.5 rounded-2xl border text-left transition ${
                  leftWristMode === m.id
                    ? 'bg-purple-950/50 border-purple-400 text-purple-200 shadow-md shadow-purple-500/20'
                    : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:bg-slate-900'
                }`}
              >
                <div className="text-xs font-bold">{m.label}</div>
                <div className="text-[9px] text-slate-500 mt-0.5">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 3. Instrument Sound Preset */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <label className="text-xs font-bold uppercase text-cyan-400 flex items-center space-x-1.5">
            <Music className="w-4 h-4" />
            <span>Synthesizer Sound Preset</span>
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`p-2.5 rounded-2xl border text-left transition flex items-center space-x-2 ${
                  preset === p.id
                    ? 'bg-cyan-950/50 border-cyan-400 text-cyan-200 shadow-md shadow-cyan-500/20'
                    : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:bg-slate-900'
                }`}
              >
                <span className="text-base">{p.icon}</span>
                <span className="text-xs font-bold">{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 4. Master Volume Range (0..200) */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase text-amber-400 flex items-center space-x-1.5">
              <span>🔊</span>
              <span>Master Output Volume</span>
            </label>
            <span className={`text-xs font-bold font-mono ${masterVolume > 100 ? 'text-amber-300' : 'text-cyan-300'}`}>
              {masterVolume} / 200
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1.5">
            <input
              type="range"
              min="0"
              max="200"
              step="1"
              value={masterVolume}
              onChange={(e) => setMasterVolume(Number(e.target.value))}
              className="w-full h-2 rounded-lg bg-slate-800 accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>0 (Silent)</span>
              <span className="text-cyan-400 font-bold">100 (Standard Max)</span>
              <span className="text-amber-400 font-bold">200 (Headroom Boost)</span>
            </div>
          </div>
        </div>

        {/* 4. Camera Options */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <label className="text-xs font-bold uppercase text-slate-300 flex items-center space-x-1.5">
            <Camera className="w-4 h-4" />
            <span>Camera Setup</span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/60 border border-slate-800 cursor-pointer">
              <span className="text-xs text-slate-300">Mirror Camera View</span>
              <input
                type="checkbox"
                checked={isMirrored}
                onChange={(e) => setIsMirrored(e.target.checked)}
                className="rounded accent-cyan-400 w-4 h-4 cursor-pointer"
              />
            </label>

            <button
              onClick={() => setFacingMode(facingMode === 'user' ? 'environment' : 'user')}
              className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300"
            >
              <span>Facing: {facingMode === 'user' ? 'Front Camera' : 'Rear Camera'}</span>
              <SwitchCamera className="w-4 h-4 text-cyan-400" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <button
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            onClick={() => setIsSettingsOpen(false)}
            className="px-6 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/25"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
