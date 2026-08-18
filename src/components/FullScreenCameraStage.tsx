import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Heart, HelpCircle, Lock, Music, Radio, RefreshCw, Settings, ShieldAlert, VideoOff, Volume2, VolumeX } from 'lucide-react';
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
    activeTab,
    setActiveTab,
    setIsSettingsOpen,
    setIsOnboardingOpen,
    recordLooperEvent,
    synthEngine,
  } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const trackerService = useRef<HandTrackerService>(HandTrackerService.getInstance());
  const gestureMapper = useRef<GestureMapper>(new GestureMapper());
  const streamRef = useRef<MediaStream | null>(null);

  const [prevLeftIsMinor, setPrevLeftIsMinor] = useState(false);
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const [volumeFeedback, setVolumeFeedback] = useState<{ text: string; val: number } | null>(null);
  const [currentMasterVolume, setCurrentMasterVolume] = useState(80);

  const lastVolAdjustTimeRef = useRef<number>(0);

  useEffect(() => {
    gestureMapper.current.setRootKey(rootKey);
  }, [rootKey]);

  // Cleanly stop any existing stream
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
    // Check if navigator.mediaDevices exists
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

      // Mobile-friendly constraints without strict min dimensions
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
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
        // Fallback for strict camera constraints on certain mobile phones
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

  // Resize canvas to window size
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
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

  // Process Both Hands & Render Clean Glowing Landmarks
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
    let detectedRight: (RightHandState & { isThumbsUp?: boolean; isThumbsDown?: boolean }) | null = null;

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

        // Draw Clean Futuristic Glowing Skeleton
        ctx.lineWidth = 3.5;
        HAND_CONNECTIONS.forEach(([i, j]) => {
          const p1 = landmarks[i];
          const p2 = landmarks[j];
          if (!p1 || !p2) return;

          const x1 = isMirrored ? (1 - p1.x) * width : p1.x * width;
          const y1 = p1.y * height;
          const x2 = isMirrored ? (1 - p2.x) * width : p2.x * width;
          const y2 = p2.y * height;

          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          if (actualHandedness === 'Left') {
            grad.addColorStop(0, 'rgba(168, 85, 247, 0.85)');
            grad.addColorStop(1, 'rgba(236, 72, 153, 0.85)');
          } else {
            grad.addColorStop(0, 'rgba(6, 182, 212, 0.85)');
            grad.addColorStop(1, 'rgba(56, 189, 248, 0.85)');
          }

          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        });

        // Glowing Joints
        landmarks.forEach((p, idx) => {
          const x = isMirrored ? (1 - p.x) * width : p.x * width;
          const y = p.y * height;

          ctx.beginPath();
          ctx.arc(x, y, idx === 8 || idx === 12 || idx === 4 ? 6 : 3.5, 0, 2 * Math.PI);
          ctx.fillStyle = actualHandedness === 'Left' ? '#ec4899' : '#06b6d4';
          ctx.shadowColor = actualHandedness === 'Left' ? '#ec4899' : '#06b6d4';
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.shadowBlur = 0;
        });

        // Floating Real-Time Hand HUD Tags
        const palmX = isMirrored ? (1 - landmarks[0].x) * width : landmarks[0].x * width;
        const palmY = landmarks[0].y * height;

        if (actualHandedness === 'Left' && detectedLeft) {
          drawHandTag(
            ctx,
            palmX,
            palmY + 40,
            `LEFT: ${detectedLeft.sargamName} (${detectedLeft.degreeName}) • ${detectedLeft.wristTiltLabel}`,
            '#a855f7'
          );
        } else if (actualHandedness === 'Right' && detectedRight) {
          drawHandTag(
            ctx,
            palmX,
            palmY + 40,
            `RIGHT: ${detectedRight.voicingLabel} • ${detectedRight.volumePercent}% VOL • ${detectedRight.toneLabel}`,
            '#06b6d4'
          );
        }
      });
    }

    // Handle Thumbs Up / Down Volume Gesture Adjustments
    if (detectedRight) {
      const now = performance.now();
      const rHand: RightHandState = detectedRight;
      if (rHand.isThumbsUp && now - lastVolAdjustTimeRef.current > 200) {
        lastVolAdjustTimeRef.current = now;
        const nextVol = Math.min(100, currentMasterVolume + 5);
        setCurrentMasterVolume(nextVol);
        synthEngine.setLiveVolume(nextVol / 100);
        setVolumeFeedback({ text: '👍 VOLUME UP', val: nextVol });
      } else if (rHand.isThumbsDown && now - lastVolAdjustTimeRef.current > 200) {
        lastVolAdjustTimeRef.current = now;
        const nextVol = Math.max(0, currentMasterVolume - 5);
        setCurrentMasterVolume(nextVol);
        synthEngine.setLiveVolume(nextVol / 100);
        setVolumeFeedback({ text: '👎 VOLUME DOWN', val: nextVol });
      }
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
    ctx.font = '700 11px JetBrains Mono, monospace';
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(6, 8, 16, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(x - textWidth / 2 - 10, y - 10, textWidth + 20, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 5);
  };

  return (
    <div className="fixed inset-0 w-screen h-screen bg-[#040508] overflow-hidden select-none">
      {/* Full-Screen Video Element */}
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

      {/* CENTER 60% TRANSLUCENT SARGAM KEY OVERLAY */}
      <CenterKeyOverlay />

      {/* FLOATING LIVE VOLUME GESTURE TOAST */}
      {volumeFeedback && (
        <div className="absolute top-36 right-6 z-30 pointer-events-none glass-panel-glow px-4 py-2 rounded-2xl border border-cyan-400/50 bg-slate-950/90 text-cyan-300 font-mono text-xs shadow-2xl flex items-center space-x-2 animate-fadeIn">
          {volumeFeedback.val === 0 ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          <span className="font-bold">{volumeFeedback.text}: {volumeFeedback.val}%</span>
        </div>
      )}

      {/* TOP FLOATING MINIMAL HUD */}
      <header className="absolute top-0 left-0 right-0 z-30 p-3 sm:p-4 flex items-center justify-between pointer-events-auto bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        {/* Brand & Key Selector */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-0.5 shadow-lg shadow-cyan-500/25">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Music className="w-4 h-4 text-cyan-300 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-black text-sm tracking-wider font-mono bg-gradient-to-r from-cyan-300 to-indigo-200 bg-clip-text text-transparent">
                  AIRKEYS
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-950/80 text-pink-300 border border-pink-500/30 flex items-center space-x-1">
                  <span>🦊</span>
                  <span className="font-bold">Made by Foxy</span>
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono hidden sm:block">Play beyond the keys.</div>
            </div>
          </div>

          {/* Root Key Selector */}
          <div className="glass-panel px-2.5 py-1 rounded-xl border border-slate-700/60 bg-slate-950/80 flex items-center space-x-1 text-xs">
            <span className="text-slate-400 text-[10px] font-mono">KEY:</span>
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

        {/* Top Right Navigation & Settings */}
        <div className="flex items-center space-x-2">
          {/* Learn Indian Songs Tab */}
          <button
            onClick={() => setActiveTab(activeTab === 'learn' ? 'synth' : 'learn')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono transition flex items-center space-x-1.5 ${
              activeTab === 'learn'
                ? 'bg-amber-500/40 text-amber-200 border-amber-300 shadow-lg shadow-amber-500/40 ring-1 ring-amber-400/50'
                : 'glass-panel border-slate-700/60 text-slate-300 hover:text-amber-300 bg-slate-950/80'
            }`}
          >
            <span>🇮🇳</span>
            <span>Learn Songs</span>
          </button>

          {/* Looper Tab */}
          <button
            onClick={() => setActiveTab(activeTab === 'looper' ? 'synth' : 'looper')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono transition flex items-center space-x-1.5 ${
              activeTab === 'looper'
                ? 'bg-cyan-500/30 text-cyan-300 border-cyan-400 shadow-md shadow-cyan-500/30'
                : 'glass-panel border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">4-Track Looper</span>
          </button>

          {/* Onboarding Guide */}
          <button
            onClick={() => setIsOnboardingOpen(true)}
            className="p-2 rounded-xl glass-panel border border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80 transition"
            title="How AirKeys Works"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* Settings */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-xl glass-panel border border-slate-700/60 text-slate-300 hover:text-cyan-300 bg-slate-950/80 transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* BOTTOM FLOATING BRAND BADGE */}
      <footer className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center space-x-2 text-[10px] font-mono text-slate-500 bg-slate-950/60 px-3 py-1 rounded-full border border-slate-800/60 backdrop-blur-sm">
        <span>AirKeys Spatial Synthesizer</span>
        <span>•</span>
        <span className="text-pink-400 font-bold flex items-center space-x-1">
          <span>Made with</span>
          <Heart className="w-2.5 h-2.5 text-rose-500 fill-current inline mx-0.5" />
          <span>by Foxy 🦊</span>
        </span>
      </footer>

      {/* CAMERA OFFLINE / PERMISSION ERROR OVERLAYS */}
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
                Mobile browsers (Chrome & Safari) block camera permissions over plain HTTP network IPs (<code className="text-pink-300">http://192.168.x.x</code>).<br /><br />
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
