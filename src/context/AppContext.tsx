import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import type {
  ActiveTab,
  CameraStatus,
  InstrumentPreset,
  LearnModeLevel,
  LeftWristMode,
  LiveMusicalState,
  LooperTrack,
  NotationSystem,
  NoteName,
} from '../types';
import { SynthEngine } from '../audio/SynthEngine';

interface AppContextType {
  // Navigation
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  hasStarted: boolean;
  setHasStarted: (started: boolean) => void;

  // Root Key & Notation
  rootKey: NoteName;
  setRootKey: (key: NoteName) => void;
  leftWristMode: LeftWristMode;
  setLeftWristMode: (mode: LeftWristMode) => void;
  notationSystem: NotationSystem;
  setNotationSystem: (notation: NotationSystem) => void;

  // Live Musical State
  liveState: LiveMusicalState;
  setLiveState: (state: LiveMusicalState) => void;

  // Audio Engine & Master Volume (0..200)
  synthEngine: SynthEngine;
  preset: InstrumentPreset;
  setPreset: (p: InstrumentPreset) => void;
  masterVolume: number;
  setMasterVolume: (vol: number) => void;
  isAudioReady: boolean;
  initAudio: () => Promise<void>;

  // Camera & Tracking State
  cameraStatus: CameraStatus;
  setCameraStatus: (status: CameraStatus) => void;
  isCameraActive: boolean;
  setIsCameraActive: (active: boolean) => void;
  isMirrored: boolean;
  setIsMirrored: (mirror: boolean | ((prev: boolean) => boolean)) => void;
  facingMode: 'user' | 'environment';
  setFacingMode: (mode: 'user' | 'environment' | ((prev: 'user' | 'environment') => 'user' | 'environment')) => void;
  trackingFps: number;
  setTrackingFps: (fps: number) => void;
  numHandsDetected: number;
  setNumHandsDetected: (n: number) => void;

  // Multi-Track Looper
  tracks: LooperTrack[];
  activeRecordingTrackId: number | null;
  isLooperPlaying: boolean;
  startRecordingTrack: (trackId: number) => void;
  stopRecordingTrack: () => void;
  togglePlayLooper: () => void;
  toggleMuteTrack: (trackId: number) => void;
  clearTrack: (trackId: number) => void;
  recordLooperEvent: (event: any) => void;

  // Learn Mode Level
  learnLevel: LearnModeLevel;
  setLearnLevel: (lvl: LearnModeLevel) => void;
  isLearnDebugOpen: boolean;
  setIsLearnDebugOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const synthEngine = useMemo(() => SynthEngine.getInstance(), []);

  // UI state
  const [activeTab, setActiveTab] = useState<ActiveTab>('synth');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [learnLevel, setLearnLevel] = useState<LearnModeLevel>('beginner');
  const [isLearnDebugOpen, setIsLearnDebugOpen] = useState(false);

  // Musical preferences
  const [rootKey, setRootKeyState] = useState<NoteName>(() => {
    return (localStorage.getItem('ak_rootKey') as NoteName) || 'C';
  });
  const [leftWristMode, setLeftWristModeState] = useState<LeftWristMode>(() => {
    return (localStorage.getItem('ak_wristMode') as LeftWristMode) || 'auto';
  });
  const [notationSystem, setNotationSystemState] = useState<NotationSystem>(() => {
    return (localStorage.getItem('ak_notation') as NotationSystem) || 'western';
  });
  const [preset, setPresetState] = useState<InstrumentPreset>(() => {
    return (localStorage.getItem('ak_preset') as InstrumentPreset) || 'soft-synth';
  });

  // User Master Volume (0..200)
  const [masterVolume, setMasterVolumeState] = useState<number>(() => {
    const saved = localStorage.getItem('ak_masterVolume');
    return saved !== null ? Math.max(0, Math.min(200, Number(saved))) : 100;
  });

  // Live state
  const [liveState, setLiveState] = useState<LiveMusicalState>({
    rootKey: 'C',
    mode: 'major',
    scaleDegree: 1,
    chordName: 'Ready • Raise hands in camera',
    chordNotes: [],
    sargamLabel: 'Sa',
    activeFinger: 'INDEX',
    volume: 0.8,
    filterCutoff: 4500,
    isPlaying: false,
  });

  // Camera & Tracking state
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isMirrored, setIsMirrored] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [trackingFps, setTrackingFpsState] = useState(0);
  const [numHandsDetected, setNumHandsDetectedState] = useState(0);
  const [isAudioReady, setIsAudioReady] = useState(false);

  // Throttled metric updates to prevent React from re-rendering at 60 FPS
  const lastFpsUpdateRef = useRef<number>(0);
  const setTrackingFps = useCallback((fps: number) => {
    const now = performance.now();
    if (now - lastFpsUpdateRef.current > 600) {
      lastFpsUpdateRef.current = now;
      setTrackingFpsState(fps);
    }
  }, []);

  const lastHandsRef = useRef<number>(0);
  const setNumHandsDetected = useCallback((n: number) => {
    if (lastHandsRef.current !== n) {
      lastHandsRef.current = n;
      setNumHandsDetectedState(n);
    }
  }, []);

  // Multi-Track Looper
  const [tracks, setTracks] = useState<LooperTrack[]>([
    { id: 1, name: 'Track 1 • Harmony', isRecording: false, isPlaying: false, isMuted: false, events: [], durationMs: 0 },
    { id: 2, name: 'Track 2 • Bass', isRecording: false, isPlaying: false, isMuted: false, events: [], durationMs: 0 },
    { id: 3, name: 'Track 3 • Melody', isRecording: false, isPlaying: false, isMuted: false, events: [], durationMs: 0 },
    { id: 4, name: 'Track 4 • FX Layer', isRecording: false, isPlaying: false, isMuted: false, events: [], durationMs: 0 },
  ]);
  const [activeRecordingTrackId, setActiveRecordingTrackId] = useState<number | null>(null);
  const [isLooperPlaying, setIsLooperPlaying] = useState(false);
  const recordingStartTimeRef = useRef<number>(0);
  const looperIntervalRef = useRef<any>(null);

  const setRootKey = useCallback((k: NoteName) => {
    setRootKeyState(k);
    localStorage.setItem('ak_rootKey', k);
  }, []);

  const setLeftWristMode = useCallback((m: LeftWristMode) => {
    setLeftWristModeState(m);
    localStorage.setItem('ak_wristMode', m);
  }, []);

  const setNotationSystem = useCallback((n: NotationSystem) => {
    setNotationSystemState(n);
    localStorage.setItem('ak_notation', n);
  }, []);

  const setPreset = useCallback((p: InstrumentPreset) => {
    setPresetState(p);
    synthEngine.setPreset(p);
    localStorage.setItem('ak_preset', p);
  }, [synthEngine]);

  const setMasterVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(200, vol));
    setMasterVolumeState(clamped);
    synthEngine.setUserMasterVolume(clamped);
    localStorage.setItem('ak_masterVolume', clamped.toString());
  }, [synthEngine]);

  const initAudio = useCallback(async () => {
    try {
      await synthEngine.init();
      synthEngine.setPreset(preset);
      synthEngine.setUserMasterVolume(masterVolume);
      setIsAudioReady(true);
    } catch (e) {
      console.error('[AirKeys] Audio init error:', e);
    }
  }, [synthEngine, preset, masterVolume]);

  // Handle mobile interruptions (tab switch, lock screen, orientation change)
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && isAudioReady) {
        await synthEngine.ensureRunning();
      }
    };

    const handleFocus = async () => {
      if (isAudioReady) {
        await synthEngine.ensureRunning();
      }
    };

    const handleTouchOrInteraction = async () => {
      if (isAudioReady && !synthEngine.isReady()) {
        await synthEngine.ensureRunning();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('touchstart', handleTouchOrInteraction, { passive: true });
    window.addEventListener('click', handleTouchOrInteraction, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('touchstart', handleTouchOrInteraction);
      window.removeEventListener('click', handleTouchOrInteraction);
    };
  }, [isAudioReady, synthEngine]);

  // Looper Functions
  const startRecordingTrack = useCallback((trackId: number) => {
    setActiveRecordingTrackId(trackId);
    recordingStartTimeRef.current = performance.now();
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, isRecording: true, events: [], durationMs: 0 } : t))
    );
  }, []);

  const stopRecordingTrack = useCallback(() => {
    if (activeRecordingTrackId === null) return;
    const duration = performance.now() - recordingStartTimeRef.current;
    setTracks((prev) =>
      prev.map((t) =>
        t.id === activeRecordingTrackId ? { ...t, isRecording: false, durationMs: duration } : t
      )
    );
    setActiveRecordingTrackId(null);
  }, [activeRecordingTrackId]);

  const recordLooperEvent = useCallback(
    (event: any) => {
      if (activeRecordingTrackId === null) return;
      const timeOffset = performance.now() - recordingStartTimeRef.current;
      setTracks((prev) =>
        prev.map((t) =>
          t.id === activeRecordingTrackId
            ? { ...t, events: [...t.events, { ...event, timestampMs: timeOffset }] }
            : t
        )
      );
    },
    [activeRecordingTrackId]
  );

  const togglePlayLooper = useCallback(() => {
    setIsLooperPlaying((prev) => !prev);
  }, []);

  const toggleMuteTrack = useCallback((trackId: number) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, isMuted: !t.isMuted } : t)));
  }, []);

  const clearTrack = useCallback((trackId: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, events: [], durationMs: 0, isRecording: false } : t))
    );
  }, []);

  // Looper playback loop
  useEffect(() => {
    if (!isLooperPlaying) {
      if (looperIntervalRef.current) clearInterval(looperIntervalRef.current);
      return;
    }

    const startPlaybackTime = performance.now();
    looperIntervalRef.current = setInterval(() => {
      const elapsed = performance.now() - startPlaybackTime;
      tracks.forEach((track) => {
        if (track.isMuted || track.events.length === 0 || track.durationMs === 0) return;
        const loopTime = elapsed % track.durationMs;
        const activeEvents = track.events.filter(
          (e) => Math.abs(e.timestampMs - loopTime) < 30
        );
        activeEvents.forEach((ev) => {
          if (ev.notes && ev.notes.length > 0) {
            synthEngine.playDirectNotes(ev.notes, '8n', ev.volume || 0.7);
          }
        });
      });
    }, 25);

    return () => {
      if (looperIntervalRef.current) clearInterval(looperIntervalRef.current);
    };
  }, [isLooperPlaying, tracks, synthEngine]);

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        isSettingsOpen,
        setIsSettingsOpen,
        isOnboardingOpen,
        setIsOnboardingOpen,
        hasStarted,
        setHasStarted,
        rootKey,
        setRootKey,
        leftWristMode,
        setLeftWristMode,
        notationSystem,
        setNotationSystem,
        liveState,
        setLiveState,
        synthEngine,
        preset,
        setPreset,
        masterVolume,
        setMasterVolume,
        isAudioReady,
        initAudio,
        cameraStatus,
        setCameraStatus,
        isCameraActive,
        setIsCameraActive,
        isMirrored,
        setIsMirrored,
        facingMode,
        setFacingMode,
        trackingFps,
        setTrackingFps,
        numHandsDetected,
        setNumHandsDetected,
        tracks,
        activeRecordingTrackId,
        isLooperPlaying,
        startRecordingTrack,
        stopRecordingTrack,
        togglePlayLooper,
        toggleMuteTrack,
        clearTrack,
        recordLooperEvent,
        learnLevel,
        setLearnLevel,
        isLearnDebugOpen,
        setIsLearnDebugOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
