export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export const LANDMARKS = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_FINGER_MCP: 5,
  INDEX_FINGER_PIP: 6,
  INDEX_FINGER_DIP: 7,
  INDEX_FINGER_TIP: 8,
  MIDDLE_FINGER_MCP: 9,
  MIDDLE_FINGER_PIP: 10,
  MIDDLE_FINGER_DIP: 11,
  MIDDLE_FINGER_TIP: 12,
  RING_FINGER_MCP: 13,
  RING_FINGER_PIP: 14,
  RING_FINGER_DIP: 15,
  RING_FINGER_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
};

export const HAND_CONNECTIONS: [number, number][] = [
  // Palm perimeter
  [0, 1], [1, 2], [2, 5], [5, 9], [9, 13], [13, 17], [17, 0],
  // Thumb
  [2, 3], [3, 4],
  // Index
  [5, 6], [6, 7], [7, 8],
  // Middle
  [9, 10], [10, 11], [11, 12],
  // Ring
  [13, 14], [14, 15], [15, 16],
  // Pinky
  [17, 18], [18, 19], [19, 20],
];

/**
 * 2D/3D Euclidean distance between two landmarks
 */
export function euclideanDistance(a: NormalizedLandmark, b: NormalizedLandmark): number {
  if (!a || !b) return 0;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz * 0.5);
}

/**
 * Checks if a finger (Index, Middle, Ring, Pinky) is extended
 * Uses 3D Euclidean distances and MCP-to-TIP expansion ratios
 */
export function isFingerExtended(
  landmarks: NormalizedLandmark[],
  tipIdx: number,
  pipIdx: number,
  mcpIdx: number,
  wristIdx: number = 0
): { isExtended: boolean; confidence: number } {
  const tip = landmarks[tipIdx];
  const pip = landmarks[pipIdx];
  const mcp = landmarks[mcpIdx];
  const wrist = landmarks[wristIdx];

  if (!tip || !pip || !mcp || !wrist) {
    return { isExtended: false, confidence: 0 };
  }

  // 1. Tip distance to Wrist vs MCP/PIP distance to Wrist
  const distTipWrist = euclideanDistance(tip, wrist);
  const distPipWrist = euclideanDistance(pip, wrist);
  const distMcpWrist = euclideanDistance(mcp, wrist);

  // 2. Tip distance to MCP (uncurled span)
  const distTipMcp = euclideanDistance(tip, mcp);
  const distPipMcp = euclideanDistance(pip, mcp);

  // An extended finger has Tip further from Wrist than PIP, and Tip further from MCP than PIP is from MCP
  const isExtendedRatio = distTipWrist > distPipWrist && distTipMcp > distPipMcp * 1.4;
  const isUncurled = distTipWrist > distMcpWrist * 1.25;

  const isExtended = isExtendedRatio && isUncurled;
  const ratio = distTipWrist / (distPipWrist + 0.0001);
  const confidence = Math.min(1, Math.max(0, (ratio - 1.0) / 0.45));

  return { isExtended, confidence };
}

/**
 * Checks if the Thumb is extended outwards
 */
export function isThumbExtended(
  landmarks: NormalizedLandmark[]
): { isExtended: boolean; confidence: number } {
  const tip = landmarks[LANDMARKS.THUMB_TIP];
  const ip = landmarks[LANDMARKS.THUMB_IP];
  const indexMcp = landmarks[LANDMARKS.INDEX_FINGER_MCP];
  const pinkyMcp = landmarks[LANDMARKS.PINKY_MCP];
  const wrist = landmarks[LANDMARKS.WRIST];

  if (!tip || !ip || !indexMcp || !pinkyMcp || !wrist) {
    return { isExtended: false, confidence: 0 };
  }

  const distTipWrist = euclideanDistance(tip, wrist);
  const distIpWrist = euclideanDistance(ip, wrist);
  const distTipPinky = euclideanDistance(tip, pinkyMcp);
  const distIpPinky = euclideanDistance(ip, pinkyMcp);
  const distTipIndex = euclideanDistance(tip, indexMcp);

  // Thumb is extended if its tip is further from pinky/wrist than its IP joint
  const isExtended = distTipPinky > distIpPinky && distTipWrist > distIpWrist * 1.08 && distTipIndex > 0.1;
  const confidence = Math.min(1, Math.max(0, distTipIndex / 0.22));

  return { isExtended, confidence };
}
