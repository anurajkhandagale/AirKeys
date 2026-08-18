import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Camera,
  Heart,
  HelpCircle,
  Lock,
  Music,
  Radio,
  RefreshCw,
  Settings,
  ShieldAlert,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CenterKeyOverlay } from './CenterKeyOverlay';
import { GestureDetector } from '../gestures/GestureDetector';
import type { LeftHandState, RightHandState } from '../types';
import { GestureMapper } from '../gestures/GestureMapper';
import { HAND_CONNECTIONS } from '../gestures/HandGeometry';
import type { NormalizedLandmark } from '../gestures/HandGeometry';
import { HandTrackerService } from '../gestures/HandTrackerService';
import { NOTE_NAMES } from '../music/notes';
import type { NoteName } from '../types';

export const FullScreenCameraStage: React.FC = () => {
  const {
    rootKey,
    setRootKey,
    leftWristMode,
    setLiveState,
    cameraStatus,
    setCameraStatus,
    isCameraActive,
    setIsCameraActive,
    isMirrored,
    facingMode,
    setTrackingFps,
    setNumHandsDetected,
    isAudioReady,
    initAudio,
    masterVolume,
    setMasterVolume,
    activeTab,
    setActiveTab,
    setIsSettingsOpen,
    setIsOnboardingOpen,
    recordLooperEvent,
  } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const trackerService = useRef<HandTrackerService>(HandTrackerService.getInstance());
  const gestureMapper = useRef<GestureMapper>(new GestureMapper());
  const streamRef = useRef<MediaStream | null>(null);

  const [prevLeftIsMinor, setPrevLeftIsMinor] = useState(false);
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [lastNonZeroVol, setLastNonZeroVol] = useState(100);

  // Auto-hide floating controls after 3.5 seconds of inactivity
  const [areControlsVisible, setAreControlsVisible] = useState(true);
  const hideControlsTimerRef = useRef<any>(null);

  const resetControlsTimer = useCallback(() => {
    setAreControlsVisible(true);
    if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
    hideControlsTimerRef.current = setTimeout(() => {
      setAreControlsVisible(false);
    }, 3500);
  }, []);

  useEffect(() => {
    resetControlsTimer();
    const handleActivity = () => resetControlsTimer();
    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('click', handleActivity, { passive: true });

    return () => {
      if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('click', handleActivity);
    };
  }, [resetControlsTimer]);

  useEffect(() => {
    gestureMapper.current.setRootKey(rootKey);
  }, [rootKey]);

  // Cleanly stop existing stream
  const releaseCameraStream = () => {
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    gestureMapper.current.release();
  };

  // Robust Camera Startup for Mobile & Desktop
  const startCamera = async (mode = facingMode) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (!window.isSecureContext && !isLocal) {
        setCameraStatus('insecure');
        return;
      }
      setCameraStatus('unavailable');
      return;
    }

    releaseCameraStream();
    setCameraStatus('requesting');

    try {
      if (!isAudioReady) await initAudio();
      await trackerService.current.init();

      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768;

      // Mobile-friendly lightweight constraints (640x480 max 30fps is 4x faster ML on mobile)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: isMobile ? { ideal: 640, max: 960 } : { ideal: 1280 },
          height: isMobile ? { ideal: 480, max: 720 } : { ideal: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = async () => {
          try {
            await videoRef.current?.play();
            const videoTrack = stream.getVideoTracks()[0];
            if (videoTrack && videoTrack.readyState === 'live') {
              setIsCameraActive(true);
              setCameraStatus('ready');

              if (canvasRef.current && videoRef.current) {
                canvasRef.current.width = window.innerWidth;
                canvasRef.current.height = window.innerHeight;
              }

              if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
              animFrameIdRef.current = requestAnimationFrame(loop);
            } else {
              throw new Error('Video track not in live readyState');
            }
          } catch (playErr: any) {
            console.error('[AirKeys] Video play error:', playErr);
            setCameraStatus('in_use');
          }
        };
      }
    } catch (err: any) {
      console.error('[AirKeys] Camera start error:', err);
      const name = err.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraStatus('denied');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraStatus('unavailable');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraStatus('in_use');
      } else if (name === 'OverconstrainedError') {
        try {
          const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          streamRef.current = fallbackStream;
          if (videoRef.current) {
            videoRef.current.srcObject = fallbackStream;
            await videoRef.current.play();
            setIsCameraActive(true);
            setCameraStatus('ready');
            if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
            animFrameIdRef.current = requestAnimationFrame(loop);
          }
        } catch (fallbackErr) {
          setCameraStatus('unavailable');
        }
      } else {
        setCameraStatus('denied');
      }
      setIsCameraActive(false);
    }
  };

  // Resize canvas smoothly on orientation change or window resize without restarting stream/audio
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Frame Processing Loop
  const loop = () => {
    if (!videoRef.current || !trackerService.current) return;
    if (videoRef.current.readyState >= 2 && videoRef.current.videoWidth > 0) {
      const result = trackerService.current.detectVideoFrame(videoRef.current);
      if (result) {
        setTrackingFps(trackerService.current.getFps());
        processAndRenderHands(result.landmarks, result.handedness);
      }
    }
    animFrameIdRef.current = requestAnimationFrame(loop);
  };

  // Process Both Hands & Render Clean Glowing Landmarks (Optimized for 60 FPS without GPU lag)
  const processAndRenderHands = (landmarksList: NormalizedLandmark[][], handednessList: any[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const numHands = landmarksList ? landmarksList.length : 0;
    setNumHandsDetected(numHands);

    let detectedLeft: LeftHandState | null = null;
    let detectedRight: RightHandState | null = null;

    if (landmarksList && landmarksList.length > 0) {
      landmarksList.forEach((landmarks, index) => {
        const handednessCategory = handednessList && handednessList[index] && handednessList[index][0];
        const rawHandedness = (handednessCategory ? handednessCategory.categoryName : index === 0 ? 'Right' : 'Left') as 'Left' | 'Right';
        const actualHandedness = isMirrored ? (rawHandedness === 'Right' ? 'Left' : 'Right') : rawHandedness;

        if (actualHandedness === 'Left') {
          detectedLeft = GestureDetector.analyzeLeftHand(landmarks, isMirrored, leftWristMode, prevLeftIsMinor);
          setPrevLeftIsMinor(detectedLeft.isMinor);
        } else {
          detectedRight = GestureDetector.analyzeRightHand(landmarks, isMirrored);
        }

        const handColor = actualHandedness === 'Left' ? '#ec4899' : '#06b6d4';
        const boneColor = actualHandedness === 'Left' ? 'rgba(168, 85, 247, 0.8)' : 'rgba(6, 182, 212, 0.8)';

        // 1. Fast Batched Bone Connections (Single Path Stroke)
        ctx.lineWidth = 3;
        ctx.strokeStyle = boneColor;
        ctx.beginPath();
        HAND_CONNECTIONS.forEach(([i, j]) => {
          const p1 = landmarks[i];
          const p2 = landmarks[j];
          if (!p1 || !p2) return;

          const x1 = isMirrored ? (1 - p1.x) * width : p1.x * width;
          const y1 = p1.y * height;
          const x2 = isMirrored ? (1 - p2.x) * width : p2.x * width;
          const y2 = p2.y * height;

          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        });
        ctx.stroke();

        // 2. Fast Batched Joints (No expensive shadowBlur)
        ctx.fillStyle = handColor;
        ctx.beginPath();
        landmarks.forEach((p, idx) => {
          const x = isMirrored ? (1 - p.x) * width : p.x * width;
          const y = p.y * height;
          const radius = idx === 8 || idx === 12 || idx === 4 ? 5 : 3;
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, 2 * Math.PI);
        });
        ctx.fill();

        // 3. Fast Hand HUD Tag
        const palmX = isMirrored ? (1 - landmarks[0].x) * width : landmarks[0].x * width;
        const palmY = landmarks[0].y * height;

        if (actualHandedness === 'Left' && detectedLeft) {
          drawHandTag(
            ctx,
            palmX,
            palmY + 34,
            `LEFT: ${detectedLeft.sargamName} (${detectedLeft.degreeName}) • ${detectedLeft.wristTiltLabel}`,
            '#a855f7'
          );
        } else if (actualHandedness === 'Right' && detectedRight) {
          drawHandTag(
            ctx,
            palmX,
            palmY + 34,
            `RIGHT: ${detectedRight.voicingLabel} • ${detectedRight.volumePercent}% EXPR`,
            '#06b6d4'
          );
        }
      });
    }

    // Update Musical State & Synthesizer
    gestureMapper.current.processHands(detectedLeft, detectedRight, {
      onMusicalStateChange: (state) => {
        setLiveState(state);
      },
      onLoopEvent: (event) => {
        recordLooperEvent(event);
      },
    });
  };

  const drawHandTag = (ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) => {
    ctx.font = '700 10px JetBrains Mono, monospace';
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(6, 8, 16, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(x - textWidth / 2 - 8, y - 9, textWidth + 16, 19, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 4);
  };

  const toggleMute = () => {
    if (masterVolume > 0) {
      setLastNonZeroVol(masterVolume);
      setMasterVolume(0);
    } else {
      setMasterVolume(lastNonZeroVol || 100);
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen bg-[#040508] overflow-hidden select-none">
      {/* Full-Screen Edge-to-Edge Video Element */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
          isMirrored ? '-scale-x-100' : ''
        } ${isCameraActive ? 'opacity-85 brightness-95 contrast-105' : 'opacity-0'}`}
      />

      {/* Full-Screen Transparent Overlay Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
      />

      {/* CENTER 60% TRANSLUCENT SARGAM KEY OVERLAY (Always visible) */}
      <CenterKeyOverlay />

      {/* TOP FLOATING MINIMAL HUD (Safe-Area Inset Aware) */}
      <header
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
        className={`absolute top-0 left-0 right-0 z-30 px-3 sm:px-4 pb-2 flex items-center justify-between pointer-events-auto bg-gradient-to-b from-black/80 via-black/40 to-transparent transition-opacity duration-500 ${
          areControlsVisible ? 'opacity-100' : 'opacity-40 hover:opacity-100'
        }`}
      >
        {/* Brand & Key Selector */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <div className="flex items-center space-x-1.5 sm:space-x-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-0.5 shadow-lg shadow-cyan-500/25">
              <div className="w-full h-full bg-slate-950 rounded-[9px] flex items-center justify-center">
                <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-1 sm:space-x-1.5">
                <span className="font-black text-xs sm:text-sm tracking-wider font-mono bg-gradient-to-r from-cyan-300 to-indigo-200 bg-clip-text text-transparent">
                  AIRKEYS
                </span>
                <span className="text-[8px] sm:text-[9px] font-mono px-1 py-0.2 rounded bg-indigo-950/80 text-pink-300 border border-pink-500/30 flex items-center space-x-0.5">
                  <span>🦊</span>
                  <span className="font-bold">Foxy</span>
                </span>
              </div>
              <div className="text-[9px] text-slate-400 font-mono hidden md:block">Play beyond the keys.</div>
            </div>
          </div>

          {/* Root Key Selector */}
          <div className="glass-panel px-2 py-0.5 sm:py-1 rounded-xl border border-slate-700/60 bg-slate-950/80 flex items-center space-x-1 text-[11px] sm:text-xs">
            <span className="text-slate-400 text-[9px] sm:text-[10px] font-mono">KEY:</span>
            <select
              value={rootKey}
              onChange={(e) => setRootKey(e.target.value as NoteName)}
              className="bg-transparent text-cyan-300 font-bold font-mono focus:outline-none cursor-pointer"
            >
              {NOTE_NAMES.map((k) => (
                <option key={k} value={k} className="bg-slate-900 text-slate-200">
                  {k}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Top Right Quick Controls: Dedicated Volume Slider + Settings */}
        <div className="flex items-center space-x-1.5 sm:space-x-2.5">
          {/* Dedicated Inline Volume Slider (Desktop & Tablet) */}
          <div className="hidden sm:flex items-center space-x-2 glass-panel px-3 py-1.5 rounded-xl border border-slate-700/60 bg-slate-950/85">
            <button
              onClick={toggleMute}
              className="text-slate-400 hover:text-cyan-300 transition"
              title={masterVolume === 0 ? 'Unmute' : 'Mute'}
            >
              {masterVolume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="200"
              step="1"
              value={masterVolume}
              onChange={(e) => setMasterVolume(Number(e.target.value))}
              className="w-20 md:w-28 h-1.5 rounded-lg bg-slate-800 accent-cyan-400 cursor-pointer"
            />
            <span className={`font-mono text-[10px] font-bold w-12 text-right ${masterVolume > 100 ? 'text-amber-300' : 'text-cyan-300'}`}>
              {masterVolume}/200
            </span>
          </div>

          {/* Mobile Volume Control Popover Trigger */}
          <div className="relative sm:hidden">
            <button
              onClick={() => setShowVolumeSlider(!showVolumeSlider)}
              className={`px-2 py-1 rounded-xl border text-[11px] font-bold font-mono transition flex items-center space-x-1 ${
                showVolumeSlider || masterVolume > 100
                  ? 'bg-amber-500/25 border-amber-400/60 text-amber-300'
                  : 'glass-panel border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80'
              }`}
              title="Volume Control (0 - 200)"
            >
              {masterVolume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              )}
              <span className="font-mono text-[10px]">{masterVolume}</span>
            </button>

            {/* Mobile Popover Volume Slider */}
            {showVolumeSlider && (
              <div className="absolute top-10 right-0 z-50 w-56 p-3 rounded-2xl glass-panel-glow border border-cyan-500/40 bg-slate-950/95 shadow-2xl space-y-2 animate-fadeIn font-mono">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center space-x-1.5">
                    <button onClick={toggleMute} className="text-cyan-400">
                      {masterVolume === 0 ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <span className="text-slate-400 font-bold">VOLUME</span>
                  </div>
                  <span className={`font-bold ${masterVolume > 100 ? 'text-amber-300' : 'text-cyan-300'}`}>
                    {masterVolume} / 200
                  </span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="200"
                  step="1"
                  value={masterVolume}
                  onChange={(e) => setMasterVolume(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-slate-800 accent-cyan-400 cursor-pointer"
                />

                <div className="flex justify-between text-[9px] text-slate-500">
                  <span>0 (Mute)</span>
                  <span className="text-cyan-400 font-semibold">100</span>
                  <span className="text-amber-400 font-semibold">200 (Boost)</span>
                </div>
              </div>
            )}
          </div>

          {/* Onboarding Guide */}
          <button
            onClick={() => setIsOnboardingOpen(true)}
            className="p-1.5 sm:p-2 rounded-xl glass-panel border border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80 transition"
            title="How AirKeys Works"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          {/* Settings */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-1.5 sm:p-2 rounded-xl glass-panel border border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80 transition"
            title="Settings"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </header>

      {/* BOTTOM FLOATING CONTROLS (Safe-Area Inset Aware with 3.5s Auto-Hide) */}
      <nav
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        className={`absolute bottom-0 left-0 right-0 z-30 px-3 flex flex-col items-center pointer-events-auto transition-all duration-500 ${
          areControlsVisible ? 'opacity-100 translate-y-0' : 'opacity-30 hover:opacity-100 translate-y-1'
        }`}
      >
        <div className="flex items-center space-x-2 sm:space-x-3 mb-2">
          {/* Learn Indian Songs Pill */}
          <button
            onClick={() => setActiveTab(activeTab === 'learn' ? 'synth' : 'learn')}
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl border text-xs font-bold font-mono transition shadow-lg flex items-center space-x-1.5 ${
              activeTab === 'learn'
                ? 'bg-amber-500/40 text-amber-200 border-amber-300 shadow-amber-500/30 ring-1 ring-amber-400/50'
                : 'glass-panel border-slate-700/60 text-slate-300 hover:text-amber-300 bg-slate-950/85 backdrop-blur-md'
            }`}
          >
            <span>🇮🇳</span>
            <span>Learn Songs</span>
          </button>

          {/* 4-Track Looper Pill */}
          <button
            onClick={() => setActiveTab(activeTab === 'looper' ? 'synth' : 'looper')}
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl border text-xs font-bold font-mono transition shadow-lg flex items-center space-x-1.5 ${
              activeTab === 'looper'
                ? 'bg-cyan-500/35 text-cyan-300 border-cyan-400 shadow-cyan-500/30 ring-1 ring-cyan-400/50'
                : 'glass-panel border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/85 backdrop-blur-md'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>4-Track Looper</span>
          </button>
        </div>

        {/* Minimal Footer Brand */}
        <div className="text-[9px] font-mono text-slate-500 bg-slate-950/60 px-3 py-0.5 rounded-full border border-slate-800/60 backdrop-blur-sm flex items-center space-x-1">
          <span>AirKeys</span>
          <span>•</span>
          <span className="text-pink-400 font-bold flex items-center space-x-0.5">
            <span>Made with</span>
            <Heart className="w-2 h-2 text-rose-500 fill-current inline mx-0.5" />
            <span>by Foxy 🦊</span>
          </span>
        </div>
      </nav>

      {/* CAMERA OFFLINE / PERMISSION / INSECURE OVERLAYS */}
      {(!isCameraActive || cameraStatus !== 'ready') && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-slate-950/95 backdrop-blur-xl animate-fadeIn">
          {cameraStatus === 'requesting' ? (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center mx-auto animate-pulse">
                <Camera className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-100 font-mono">CAMERA ACCESS</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Allow camera access in your browser to play AirKeys.<br />Opening camera...
              </p>
            </div>
          ) : cameraStatus === 'denied' ? (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-rose-300 font-mono">CAMERA ACCESS BLOCKED</h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                AirKeys needs camera access to detect your hands in real time. Please tap the lock/camera icon in your mobile browser address bar to allow camera access.
              </p>
              <div className="flex items-center justify-center space-x-3 pt-2">
                <button
                  onClick={() => startCamera(facingMode)}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wider shadow-lg shadow-cyan-500/30 flex items-center space-x-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>TRY AGAIN</span>
                </button>
                <button
                  onClick={() => setShowPermissionGuide(!showPermissionGuide)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 text-slate-300 hover:text-slate-100 border border-slate-700 text-xs font-bold"
                >
                  HOW TO ENABLE
                </button>
              </div>
              {showPermissionGuide && (
                <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-300 text-left max-w-sm mx-auto space-y-1">
                  <div className="font-bold text-cyan-300">How to allow on Mobile:</div>
                  <div>1. Tap the <strong>🔒 Lock / Page Settings</strong> icon next to the URL.</div>
                  <div>2. Tap <strong>Permissions</strong> → <strong>Camera</strong> → <strong>Allow</strong>.</div>
                  <div>3. Tap <strong>Try Again</strong> above.</div>
                </div>
              )}
            </div>
          ) : cameraStatus === 'unavailable' ? (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center mx-auto">
                <VideoOff className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-amber-300 font-mono">CAMERA NOT AVAILABLE</h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                No compatible camera was detected. Please make sure your camera is connected and enabled.
              </p>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
              >
                RETRY
              </button>
            </div>
          ) : cameraStatus === 'in_use' ? (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-amber-300 font-mono">CAMERA BUSY</h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Another app may be using your camera. Please close other camera apps and retry.
              </p>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
              >
                RETRY
              </button>
            </div>
          ) : cameraStatus === 'insecure' ? (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-rose-300 font-mono">HTTPS REQUIRED ON MOBILE</h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Mobile browsers block camera permissions over plain HTTP network IPs (<code className="text-pink-300">http://192.168.x.x</code>).<br /><br />
                Please open the URL using <strong>https://</strong> (e.g. <code className="text-cyan-300">https://192.168.x.x:5173</code>) and accept the local certificate to allow camera access.
              </p>
              <button
                onClick={() => {
                  if (window.location.protocol === 'http:' && window.location.hostname !== 'localhost') {
                    window.location.href = window.location.href.replace('http:', 'https:');
                  } else {
                    startCamera(facingMode);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-slate-950 font-bold text-xs"
              >
                SWITCH TO HTTPS & RETRY
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/20">
                <Camera className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-100 font-mono">Welcome to AirKeys</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Stand in front of your camera and shape music with your hands.
              </p>
              <div className="text-[11px] font-mono text-pink-300 font-bold">Made with ❤️ by Foxy 🦊</div>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-600 hover:from-cyan-400 text-slate-950 font-black text-sm tracking-wider shadow-xl shadow-cyan-500/30 transition transform active:scale-95"
              >
                START PLAYING & ENABLE CAMERA
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
