import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Activity, ChevronDown, ChevronUp } from 'lucide-react';

export const DebugMonitor: React.FC = () => {
  // Only render in development mode
  if (!import.meta.env.DEV) return null;

  const {
    trackingFps,
    numHandsDetected,
    cameraStatus,
    isCameraActive,
    synthEngine,
    masterVolume,
  } = useApp();

  const [isExpanded, setIsExpanded] = useState(false);

  const audioContextState = synthEngine.getAudioContextState()?.toUpperCase() || 'UNKNOWN';
  const activeVoices = synthEngine.getActiveVoiceCount();
  const latencyStatus = trackingFps >= 24 ? 'EXCELLENT' : trackingFps >= 15 ? 'GOOD' : 'SLOW';

  return (
    <div className="fixed top-14 left-3 z-50 select-none font-mono text-[10px] pointer-events-auto">
      <div className="glass-panel-glow border border-cyan-500/40 bg-slate-950/90 rounded-xl p-2 shadow-2xl backdrop-blur-md text-slate-300">
        <div
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center space-x-1.5 cursor-pointer font-bold text-cyan-400"
        >
          <Activity className="w-3 h-3 text-cyan-400 animate-pulse" />
          <span>AIRKEYS DEBUG</span>
          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </div>

        {isExpanded && (
          <div className="mt-2 space-y-1 border-t border-slate-800 pt-1.5 text-[9px] min-w-[140px]">
            <div className="flex justify-between">
              <span className="text-slate-500">FPS</span>
              <span className={`font-bold ${trackingFps > 20 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {trackingFps}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">HANDS</span>
              <span className="font-bold text-cyan-300">{numHandsDetected}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">AUDIO</span>
              <span
                className={`font-bold ${
                  audioContextState === 'RUNNING' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {audioContextState}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">VOICES</span>
              <span className="font-bold text-purple-300">{activeVoices}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">LATENCY</span>
              <span className="font-bold text-emerald-400">{latencyStatus}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">CAMERA</span>
              <span
                className={`font-bold ${
                  isCameraActive && cameraStatus === 'ready' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {isCameraActive ? 'ACTIVE' : cameraStatus.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">VOL (0-200)</span>
              <span className="font-bold text-amber-300">{masterVolume}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
