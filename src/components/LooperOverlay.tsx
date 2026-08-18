import React, { useState } from 'react';
import { Circle, Play, Square, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LooperOverlay: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    tracks,
    activeRecordingTrackId,
    isLooperPlaying,
    startRecordingTrack,
    stopRecordingTrack,
    togglePlayLooper,
    toggleMuteTrack,
    clearTrack,
  } = useApp();

  const [countIn, setCountIn] = useState<number | null>(null);

  if (activeTab !== 'looper') return null;

  const handleRecordClick = (trackId: number) => {
    if (activeRecordingTrackId === trackId) {
      stopRecordingTrack();
      return;
    }

    // 4-beat Metronome count-in
    setCountIn(4);
    let count = 4;
    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        setCountIn(count);
      } else {
        clearInterval(interval);
        setCountIn(null);
        startRecordingTrack(trackId);
      }
    }, 450);
  };

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-11/12 max-w-2xl glass-panel-glow p-4 rounded-3xl border border-cyan-400/40 bg-slate-950/92 backdrop-blur-xl shadow-2xl space-y-3 font-mono animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center space-x-2">
          <Circle className="w-4 h-4 text-cyan-400 animate-pulse fill-cyan-400" />
          <span className="text-xs font-bold text-slate-100 uppercase tracking-wider">
            AirKeys 4-Track Gesture Looper
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={togglePlayLooper}
            className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition ${
              isLooperPlaying
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                : 'bg-slate-900 text-slate-300 hover:text-cyan-300 border border-slate-700'
            }`}
          >
            {isLooperPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isLooperPlaying ? 'Stop Loop' : 'Play All Tracks'}</span>
          </button>

          <button
            onClick={() => setActiveTab('synth')}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Count-In Alert */}
      {countIn !== null && (
        <div className="p-2 rounded-xl bg-rose-950/70 border border-rose-500/50 text-center text-rose-300 text-xs font-bold animate-pulse">
          COUNT-IN: RECORDING IN {countIn}... GET HANDS READY!
        </div>
      )}

      {/* 4 Tracks Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {tracks.map((track) => {
          const isRecordingThis = activeRecordingTrackId === track.id;
          const hasEvents = track.events.length > 0;

          return (
            <div
              key={track.id}
              className={`p-2.5 rounded-2xl border transition flex items-center justify-between ${
                isRecordingThis
                  ? 'bg-rose-950/50 border-rose-500 shadow-md shadow-rose-500/20'
                  : hasEvents
                  ? 'bg-slate-900/80 border-indigo-500/30 text-slate-200'
                  : 'bg-slate-900/40 border-slate-800/80 text-slate-400'
              }`}
            >
              <div>
                <div className="font-bold text-[11px] text-slate-200">{track.name}</div>
                <div className="text-[10px] text-slate-400">
                  {isRecordingThis
                    ? '🔴 RECORDING LIVE...'
                    : hasEvents
                    ? `${track.events.length} events • ${(track.durationMs / 1000).toFixed(1)}s`
                    : 'Empty track'}
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                {/* Record Button */}
                <button
                  onClick={() => handleRecordClick(track.id)}
                  className={`p-1.5 rounded-xl border transition ${
                    isRecordingThis
                      ? 'bg-rose-500 text-slate-950 border-rose-400 animate-pulse'
                      : 'bg-slate-950 hover:bg-slate-800 text-rose-400 border-slate-800'
                  }`}
                  title={isRecordingThis ? 'Stop Recording' : 'Record Gesture Track'}
                >
                  <Circle className={`w-3.5 h-3.5 ${isRecordingThis ? 'fill-current' : ''}`} />
                </button>

                {/* Mute Button */}
                {hasEvents && (
                  <button
                    onClick={() => toggleMuteTrack(track.id)}
                    className={`p-1.5 rounded-xl border transition ${
                      track.isMuted
                        ? 'bg-slate-950 text-slate-500 border-slate-800'
                        : 'bg-slate-950 text-cyan-400 border-cyan-500/40'
                    }`}
                    title={track.isMuted ? 'Unmute' : 'Mute'}
                  >
                    {track.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                )}

                {/* Clear Track */}
                {hasEvents && (
                  <button
                    onClick={() => clearTrack(track.id)}
                    className="p-1.5 rounded-xl bg-slate-950 hover:bg-rose-950 text-slate-500 hover:text-rose-300 border border-slate-800 transition"
                    title="Clear Track"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
