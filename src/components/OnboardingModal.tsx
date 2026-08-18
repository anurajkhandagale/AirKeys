import React, { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Hand, Music, Sparkles, Volume2, Wand2, X, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const OnboardingModal: React.FC = () => {
  const { isOnboardingOpen, setIsOnboardingOpen, initAudio, isAudioReady } = useApp();
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOnboardingOpen) return null;

  const steps = [
    {
      title: 'STEP 1 • Camera & Sound',
      icon: <Camera className="w-8 h-8 text-cyan-400" />,
      description: 'AirKeys transforms the space in front of your camera into a full musical instrument. Allow camera access and tap below to unlock the audio synthesizer.',
      actionText: isAudioReady ? 'Audio Unlocked ✓' : 'Unlock Audio',
      action: initAudio,
    },
    {
      title: 'STEP 2 • Left Hand = Music Scale Degrees',
      icon: <Hand className="w-8 h-8 text-purple-400" />,
      description: 'Your LEFT hand selects the harmonic root and scale degree using raised fingers: 1 finger = I (Sa), 2 fingers = II (Re), 3 fingers = III (Ga), 4 fingers = IV (Ma), 5 fingers = V (Pa).',
    },
    {
      title: 'STEP 3 • Left Wrist = Major / Minor',
      icon: <Sparkles className="w-8 h-8 text-pink-400" />,
      description: 'Tilt your LEFT wrist left/neutral for bright Major chords, or tilt to the opposite side to switch into emotive Minor mode with smooth hysteresis.',
    },
    {
      title: 'STEP 4 • Right Hand = Volume & Expression',
      icon: <Volume2 className="w-8 h-8 text-sky-400" />,
      description: 'Your RIGHT hand vertical position controls sound dynamics: Raise your hand HIGH for powerful volume, or lower your hand for soft, gentle expression.',
    },
    {
      title: 'STEP 5 • Right Fingers = Chord Voicing',
      icon: <Zap className="w-8 h-8 text-amber-400" />,
      description: 'The number of raised fingers on your RIGHT hand changes chord structure: 1 finger = Single Solo Note, 2 fingers = 2-Note Interval, 3 fingers = Full Triad, 4 fingers = 7th Extended, 5 fingers = Full Ensemble.',
    },
    {
      title: 'STEP 6 • Right Wrist = Tone Filter',
      icon: <Wand2 className="w-8 h-8 text-emerald-400" />,
      description: 'Tilt your RIGHT wrist to shape the synthesizer timbre: tilt left for a warm, dark resonance, or tilt right for a crisp, bright tone.',
    },
    {
      title: 'STEP 7 • Start Playing!',
      icon: <Music className="w-8 h-8 text-cyan-300 animate-pulse" />,
      description: 'Combine both hands in front of your camera: Left hand sets the harmony, Right hand shapes and triggers the music. Stand back and play beyond the keys!',
    },
  ];

  const step = steps[currentStep];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setIsOnboardingOpen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fadeIn font-mono select-none">
      <div className="w-full max-w-xl glass-panel-glow p-6 rounded-3xl border border-cyan-500/40 bg-slate-950/95 shadow-2xl space-y-5 text-center relative overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2 text-left">
            <div className="text-xs font-bold text-cyan-400 uppercase">AirKeys Interactive Guide</div>
            <div className="text-[10px] text-slate-500">
              Step {currentStep + 1} of {steps.length}
            </div>
          </div>

          <button
            onClick={() => setIsOnboardingOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Icon */}
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto shadow-lg">
          {step.icon}
        </div>

        {/* Title & Description */}
        <div className="space-y-2">
          <h3 className="text-lg font-black text-slate-100">{step.title}</h3>
          <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">{step.description}</p>
        </div>

        {/* Optional Action (Audio Unlock in Step 1) */}
        {step.action && (
          <button
            onClick={step.action}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/25"
          >
            {step.actionText}
          </button>
        )}

        {/* Dots progress indicator */}
        <div className="flex items-center justify-center space-x-1.5 pt-2">
          {steps.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                i === currentStep ? 'w-6 bg-cyan-400' : 'w-2 bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <button
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            disabled={currentStep === 0}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold disabled:opacity-30 transition flex items-center space-x-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <button
            onClick={handleNext}
            className="px-6 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-600 hover:from-cyan-400 text-slate-950 font-black text-xs tracking-wider shadow-lg shadow-cyan-500/25 transition flex items-center space-x-1"
          >
            <span>{currentStep === steps.length - 1 ? "Let's Play!" : 'Next Step'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
