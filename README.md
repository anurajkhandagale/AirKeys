# 🎹 AirKeys — Spatial Gesture Synthesizer & Indian Sargam Instrument

> **"Play beyond the keys."**  
> *Made with ❤️ by Foxy*

AirKeys transforms the space in front of your camera into a full-screen, interactive musical instrument using real-time computer vision (MediaPipe Tasks Vision) and browser-based polyphonic audio synthesis (Tone.js).

---

## ✨ Features

- **Full-Screen Camera Interface**: The camera is your primary musical canvas with zero mouse/keyboard piano crutches.
- **Left Hand Scale & Swara Control**:
  - $Sa$ (Degree 1): ☝️ **Index finger alone**
  - $Re$ (Degree 2): ✌️ **Index + Middle fingers**
  - $Ga$ (Degree 3): 🤟 **Index + Middle + Ring fingers**
  - $Ma$ (Degree 4): 🖖 **Four fingers (no thumb)**
  - $Pa$ (Degree 5): 🖐️ **Open Palm (All 5 fingers)**
  - $Dha$ (Degree 6): 🤞 **Index + 3rd finger (Ring)**
  - $Ni$ (Degree 7): 🤘 **Index + 4th finger (Pinky)**
  - $Sa'$ (Degree 8): 👌 **Index + Thumb**
- **Left Wrist Major / Minor Switching**:
  - Neutral / Left tilt $\to$ **MAJOR**
  - Right tilt $\to$ **MINOR** (with hysteresis to prevent flickering).
- **Right Hand Expression, Voicing & Tone**:
  - **Height $Y$**: Vertical position modulates volume & expression dynamically ($20\% \dots 100\%$).
  - **Voicing**: 1 finger (Solo), 2 fingers (Interval), 3 fingers (Triad), 4 fingers (7th), 5 fingers (Full).
  - **Right Wrist**: Tilt left for warm/dark tone, tilt right for crisp/bright open LP filter cutoff.
  - **Volume Gestures**: 👍 Thumbs Up (+5% volume), 👎 Thumbs Down (-5% volume), ✊ Fist (Instant Mute).
- **Central 60% Translucent Key Overlay**: Floating musical key guide with live active key glow and pointer tracking the controlling finger.
- **4-Track Gesture Looper**: Record, play, mute, and sync 4 independent loop layers (Harmony, Bass, Melody, FX).
- **🇮🇳 Learn Indian Melodies Mode**:
  - Includes *Test Melody (Sa → Re → Ga → Re → Sa)*, *Saare Jahan Se Achha*, *Vande Mataram*, *Raghupati Raghav Raja Ram*, *Vaishnava Jana To*, and *Jana Gana Mana*.
  - Beginner, Practice, and Performance modes.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Modern browser with webcam support (Chrome, Edge, Safari, Firefox)

### Installation
```bash
git clone https://github.com/anurajkhandagale/AirKeys.git
cd AirKeys
npm install
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

---

## 🛠️ Technology Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS
- **Computer Vision**: `@mediapipe/tasks-vision` (WebAssembly & GPU delegate)
- **Audio Engine**: `Tone.js` (Polyphonic Synthesis, Effects Chain, Web Audio Analyser)
- **Icons & FX**: `lucide-react`, `canvas-confetti`

---

## 📄 License
MIT License. Created by Foxy.
