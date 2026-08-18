import type { ChordVoicingType, FingerState, LeftHandState, RightHandState } from '../types';
import {
  LANDMARKS,
  isFingerExtended,
  isThumbExtended,
} from './HandGeometry';
import type { NormalizedLandmark } from './HandGeometry';
import { ROMAN_DEGREES, SARGAM_SWARAS } from '../music/notes';

export class GestureDetector {
  /**
   * Analyzes Left Hand landmarks (Scale Degree 1..8: Sa, Re, Ga, Ma, Pa, Dha, Ni, Sa')
   * User-customized mapping:
   * Sa (1): Index finger
   * Re (2): Index + Middle
   * Ga (3): Index + Middle + Ring
   * Ma (4): Four Fingers (Index + Mid + Ring + Pinky)
   * Pa (5): Open Palm (All 5 Fingers)
   * Dha (6): Index + 3rd finger (Ring)
   * Ni (7): Index + 4th finger (Pinky)
   * Sa' (8): Index + Thumb
   */
  public static analyzeLeftHand(
    landmarks: NormalizedLandmark[],
    isMirrored = true,
    wristMode: 'auto' | 'locked_major' | 'locked_minor' = 'auto',
    prevIsMinor = false
  ): LeftHandState {
    const thumbExt = isThumbExtended(landmarks);
    const indexExt = isFingerExtended(landmarks, LANDMARKS.INDEX_FINGER_TIP, LANDMARKS.INDEX_FINGER_PIP, LANDMARKS.INDEX_FINGER_MCP);
    const middleExt = isFingerExtended(landmarks, LANDMARKS.MIDDLE_FINGER_TIP, LANDMARKS.MIDDLE_FINGER_PIP, LANDMARKS.MIDDLE_FINGER_MCP);
    const ringExt = isFingerExtended(landmarks, LANDMARKS.RING_FINGER_TIP, LANDMARKS.RING_FINGER_PIP, LANDMARKS.RING_FINGER_MCP);
    const pinkyExt = isFingerExtended(landmarks, LANDMARKS.PINKY_TIP, LANDMARKS.PINKY_PIP, LANDMARKS.PINKY_MCP);

    const fingers: FingerState[] = [
      { name: 'thumb', fingerIndex: 0, isRaised: thumbExt.isExtended, confidence: thumbExt.confidence, tipX: landmarks[4]?.x || 0, tipY: landmarks[4]?.y || 0, tipZ: landmarks[4]?.z || 0 },
      { name: 'index', fingerIndex: 1, isRaised: indexExt.isExtended, confidence: indexExt.confidence, tipX: landmarks[8]?.x || 0, tipY: landmarks[8]?.y || 0, tipZ: landmarks[8]?.z || 0 },
      { name: 'middle', fingerIndex: 2, isRaised: middleExt.isExtended, confidence: middleExt.confidence, tipX: landmarks[12]?.x || 0, tipY: landmarks[12]?.y || 0, tipZ: landmarks[12]?.z || 0 },
      { name: 'ring', fingerIndex: 3, isRaised: ringExt.isExtended, confidence: ringExt.confidence, tipX: landmarks[16]?.x || 0, tipY: landmarks[16]?.y || 0, tipZ: landmarks[16]?.z || 0 },
      { name: 'pinky', fingerIndex: 4, isRaised: pinkyExt.isExtended, confidence: pinkyExt.confidence, tipX: landmarks[20]?.x || 0, tipY: landmarks[20]?.y || 0, tipZ: landmarks[20]?.z || 0 },
    ];

    const raisedCount = fingers.filter((f) => f.isRaised).length;

    let scaleDegree = 1;
    let activeFingerLabel = 'INDEX';

    // 1. Check Dha (Index + Ring), Ni (Index + Pinky), Sa' (Index + Thumb) first
    if (indexExt.isExtended && thumbExt.isExtended && !middleExt.isExtended && !ringExt.isExtended && !pinkyExt.isExtended) {
      // Index + Thumb -> 8 (High Sa')
      scaleDegree = 8;
      activeFingerLabel = 'INDEX + THUMB (Sa\')';
    } else if (indexExt.isExtended && pinkyExt.isExtended && !middleExt.isExtended && !ringExt.isExtended) {
      // Index + 4th Finger (Pinky) -> 7 (Ni)
      scaleDegree = 7;
      activeFingerLabel = 'INDEX + 4TH FINGER (Ni)';
    } else if (indexExt.isExtended && ringExt.isExtended && !middleExt.isExtended && !pinkyExt.isExtended) {
      // Index + 3rd Finger (Ring) -> 6 (Dha)
      scaleDegree = 6;
      activeFingerLabel = 'INDEX + 3RD FINGER (Dha)';
    } else if (raisedCount >= 5) {
      // All 5 Fingers -> 5 (Pa)
      scaleDegree = 5;
      activeFingerLabel = 'OPEN PALM (Pa)';
    } else if (raisedCount === 4) {
      // Four Fingers -> 4 (Ma)
      scaleDegree = 4;
      activeFingerLabel = 'FOUR FINGERS (Ma)';
    } else if (raisedCount === 3) {
      // Three Fingers (Index + Middle + Ring) -> 3 (Ga)
      scaleDegree = 3;
      activeFingerLabel = 'INDEX + MID + RING (Ga)';
    } else if (raisedCount === 2) {
      if (indexExt.isExtended && middleExt.isExtended) {
        // Index + Middle -> 2 (Re)
        scaleDegree = 2;
        activeFingerLabel = 'INDEX + MIDDLE (Re)';
      } else if (indexExt.isExtended && ringExt.isExtended) {
        scaleDegree = 6; // Dha
        activeFingerLabel = 'INDEX + 3RD FINGER (Dha)';
      } else if (indexExt.isExtended && pinkyExt.isExtended) {
        scaleDegree = 7; // Ni
        activeFingerLabel = 'INDEX + 4TH FINGER (Ni)';
      } else if (indexExt.isExtended && thumbExt.isExtended) {
        scaleDegree = 8; // Sa'
        activeFingerLabel = 'INDEX + THUMB (Sa\')';
      } else {
        scaleDegree = 2;
        activeFingerLabel = '2 FINGERS (Re)';
      }
    } else if (raisedCount === 1) {
      if (indexExt.isExtended) {
        scaleDegree = 1;
        activeFingerLabel = 'INDEX (Sa)';
      } else if (middleExt.isExtended) {
        scaleDegree = 2;
        activeFingerLabel = 'MIDDLE (Re)';
      } else if (ringExt.isExtended) {
        scaleDegree = 6;
        activeFingerLabel = '3RD FINGER (Dha)';
      } else if (pinkyExt.isExtended) {
        scaleDegree = 7;
        activeFingerLabel = '4TH FINGER (Ni)';
      } else if (thumbExt.isExtended) {
        scaleDegree = 8;
        activeFingerLabel = 'THUMB (Sa\')';
      }
    } else {
      scaleDegree = 1;
      activeFingerLabel = 'NONE';
    }

    // Wrist tilt angle (Orientation)
    const wrist = landmarks[LANDMARKS.WRIST] || { x: 0.5, y: 0.5 };
    const middleMcp = landmarks[LANDMARKS.MIDDLE_FINGER_MCP] || { x: 0.5, y: 0.5 };
    const dx = middleMcp.x - wrist.x;
    const dy = middleMcp.y - wrist.y;
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI; // -90 is straight up
    if (isMirrored) angleDeg = -angleDeg;

    // Major / Minor tilt with hysteresis
    let isMinor = false;
    if (wristMode === 'locked_major') {
      isMinor = false;
    } else if (wristMode === 'locked_minor') {
      isMinor = true;
    } else {
      if (prevIsMinor) {
        isMinor = angleDeg > -80;
      } else {
        isMinor = angleDeg > -70;
      }
    }

    const palmX = isMirrored ? 1 - (wrist.x + middleMcp.x) / 2 : (wrist.x + middleMcp.x) / 2;
    const palmY = (wrist.y + middleMcp.y) / 2;

    return {
      scaleDegree,
      degreeName: ROMAN_DEGREES[scaleDegree - 1] || 'I',
      sargamName: SARGAM_SWARAS[scaleDegree - 1] || 'Sa',
      activeFingerLabel,
      isMinor,
      wristTiltAngle: Math.round(angleDeg),
      wristTiltLabel: isMinor ? 'MINOR' : 'MAJOR',
      raisedCount,
      palmX,
      palmY,
      confidence: 0.9,
    };
  }

  /**
   * Analyzes Right Hand landmarks (Voicing, Vertical Height Expression, Volume Gestures, Wrist Tone)
   */
  public static analyzeRightHand(
    landmarks: NormalizedLandmark[],
    isMirrored = true
  ): RightHandState & { isThumbsUp: boolean; isThumbsDown: boolean } {
    const thumbExt = isThumbExtended(landmarks);
    const indexExt = isFingerExtended(landmarks, LANDMARKS.INDEX_FINGER_TIP, LANDMARKS.INDEX_FINGER_PIP, LANDMARKS.INDEX_FINGER_MCP);
    const middleExt = isFingerExtended(landmarks, LANDMARKS.MIDDLE_FINGER_TIP, LANDMARKS.MIDDLE_FINGER_PIP, LANDMARKS.MIDDLE_FINGER_MCP);
    const ringExt = isFingerExtended(landmarks, LANDMARKS.RING_FINGER_TIP, LANDMARKS.RING_FINGER_PIP, LANDMARKS.RING_FINGER_MCP);
    const pinkyExt = isFingerExtended(landmarks, LANDMARKS.PINKY_TIP, LANDMARKS.PINKY_PIP, LANDMARKS.PINKY_MCP);

    const fingers: FingerState[] = [
      { name: 'thumb', fingerIndex: 0, isRaised: thumbExt.isExtended, confidence: thumbExt.confidence, tipX: landmarks[4]?.x || 0, tipY: landmarks[4]?.y || 0, tipZ: landmarks[4]?.z || 0 },
      { name: 'index', fingerIndex: 1, isRaised: indexExt.isExtended, confidence: indexExt.confidence, tipX: landmarks[8]?.x || 0, tipY: landmarks[8]?.y || 0, tipZ: landmarks[8]?.z || 0 },
      { name: 'middle', fingerIndex: 2, isRaised: middleExt.isExtended, confidence: middleExt.confidence, tipX: landmarks[12]?.x || 0, tipY: landmarks[12]?.y || 0, tipZ: landmarks[12]?.z || 0 },
      { name: 'ring', fingerIndex: 3, isRaised: ringExt.isExtended, confidence: ringExt.confidence, tipX: landmarks[16]?.x || 0, tipY: landmarks[16]?.y || 0, tipZ: landmarks[16]?.z || 0 },
      { name: 'pinky', fingerIndex: 4, isRaised: pinkyExt.isExtended, confidence: pinkyExt.confidence, tipX: landmarks[20]?.x || 0, tipY: landmarks[20]?.y || 0, tipZ: landmarks[20]?.z || 0 },
    ];

    const raisedCount = fingers.filter((f) => f.isRaised).length;

    // Detect Thumbs Up / Thumbs Down Volume Gestures
    const thumbTip = landmarks[4] || { x: 0, y: 0 };
    const thumbMcp = landmarks[2] || { x: 0, y: 0 };
    const otherFingersClosed = !indexExt.isExtended && !middleExt.isExtended && !ringExt.isExtended && !pinkyExt.isExtended;

    const isThumbsUp = otherFingersClosed && (thumbTip.y < thumbMcp.y - 0.06);
    const isThumbsDown = otherFingersClosed && (thumbTip.y > thumbMcp.y + 0.06);

    // Voicing determination from finger count
    let voicing: ChordVoicingType = 'single';
    let voicingLabel = 'SINGLE';

    if (isThumbsUp) {
      voicing = 'single';
      voicingLabel = '👍 VOL UP';
    } else if (isThumbsDown) {
      voicing = 'single';
      voicingLabel = '👎 VOL DOWN';
    } else if (raisedCount === 1) {
      voicing = 'single';
      voicingLabel = 'SINGLE (SOLO)';
    } else if (raisedCount === 2) {
      voicing = 'interval';
      voicingLabel = '2-NOTE INTERVAL';
    } else if (raisedCount === 3) {
      voicing = 'triad';
      voicingLabel = 'TRIAD (1-3-5)';
    } else if (raisedCount === 4) {
      voicing = 'seventh';
      voicingLabel = '7TH EXTENDED';
    } else if (raisedCount >= 5) {
      voicing = 'full';
      voicingLabel = 'FULL ENSEMBLE';
    } else {
      voicing = 'single';
      voicingLabel = 'MUTE (FIST)';
    }

    const wrist = landmarks[LANDMARKS.WRIST] || { x: 0.5, y: 0.5 };
    const middleMcp = landmarks[LANDMARKS.MIDDLE_FINGER_MCP] || { x: 0.5, y: 0.5 };

    const palmX = isMirrored ? 1 - (wrist.x + middleMcp.x) / 2 : (wrist.x + middleMcp.x) / 2;
    const palmY = (wrist.y + middleMcp.y) / 2;

    // Vertical Hand Height expression: 0.85 (bottom) -> 0.15 (top)
    const verticalHeight = Math.max(0.1, Math.min(1.0, (0.85 - palmY) / 0.65));
    const volumePercent = Math.round(verticalHeight * 100);

    // Right Wrist Tilt Tone (Filter cutoff)
    const dx = middleMcp.x - wrist.x;
    const dy = middleMcp.y - wrist.y;
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (isMirrored) angleDeg = -angleDeg;

    // Map tilt angle (-130 deg to -50 deg) to filter cutoff 800 Hz .. 11000 Hz
    const normalizedTilt = Math.max(0, Math.min(1, (angleDeg - -130) / 80));
    const filterCutoffHz = Math.round(800 * Math.pow(14, normalizedTilt));

    let toneLabel = 'NEUTRAL';
    if (filterCutoffHz < 2200) toneLabel = 'WARM / DARK';
    else if (filterCutoffHz > 6000) toneLabel = 'BRIGHT / OPEN';

    return {
      voicing,
      voicingLabel,
      raisedCount,
      verticalHeight,
      volumePercent,
      wristTiltAngle: Math.round(angleDeg),
      filterCutoffHz,
      toneLabel,
      palmX,
      palmY,
      confidence: 0.9,
      isThumbsUp,
      isThumbsDown,
    };
  }
}
