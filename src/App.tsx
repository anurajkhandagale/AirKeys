import React from 'react';
import { FullScreenCameraStage } from './components/FullScreenCameraStage';
import { LooperOverlay } from './components/LooperOverlay';
import { IndianLearnOverlay } from './components/IndianLearnOverlay';
import { OnboardingModal } from './components/OnboardingModal';
import { SettingsModal } from './components/SettingsModal';

export const App: React.FC = () => {
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040508] text-slate-100 select-none">
      {/* Full-Screen Camera Main Stage */}
      <FullScreenCameraStage />

      {/* Floating Overlays */}
      <LooperOverlay />
      <IndianLearnOverlay />

      {/* Modals */}
      <OnboardingModal />
      <SettingsModal />
    </div>
  );
};
export default App;
