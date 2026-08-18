import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { NormalizedLandmark } from './HandGeometry';

export interface HandLandmarksResult {
  landmarks: NormalizedLandmark[][];
  handedness: Array<{ index: number; score: number; categoryName: string; displayName: string }[]>;
  timestamp: number;
}

export type TrackerStatus = 'uninitialized' | 'loading' | 'ready' | 'error';

export class HandTrackerService {
  private static instance: HandTrackerService | null = null;
  private handLandmarker: HandLandmarker | null = null;
  private status: TrackerStatus = 'uninitialized';
  private errorMessage: string | null = null;
  private lastVideoTime = -1;
  private frameCount = 0;
  private lastFpsCalculation = performance.now();
  private currentFps = 0;

  private constructor() {}

  public static getInstance(): HandTrackerService {
    if (!HandTrackerService.instance) {
      HandTrackerService.instance = new HandTrackerService();
    }
    return HandTrackerService.instance;
  }

  public getStatus(): TrackerStatus {
    return this.status;
  }

  public getErrorMessage(): string | null {
    return this.errorMessage;
  }

  public getFps(): number {
    return this.currentFps;
  }

  public getFrameCount(): number {
    return this.frameCount;
  }

  /**
   * Initializes MediaPipe HandLandmarker with GPU delegate and CPU fallback
   */
  public async init(): Promise<boolean> {
    if (this.status === 'ready' && this.handLandmarker) {
      return true;
    }

    if (this.status === 'loading') {
      // Wait if already loading
      while (this.status === 'loading') {
        await new Promise((r) => setTimeout(r, 100));
      }
      return this.status === 'ready';
    }

    this.status = 'loading';
    this.errorMessage = null;
    console.log('[AirKeys] MediaPipe HandLandmarker loading...');

    try {
      // 1. Load Vision WASM assets from CDN
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      console.log('[AirKeys] FilesetResolver loaded successfully');

      const modelAssetPath =
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

      // 2. Try initializing with GPU delegate first
      try {
        this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
        console.log('[AirKeys] HandLandmarker initialized with GPU delegate');
      } catch (gpuError) {
        console.warn('[AirKeys] GPU delegate failed, falling back to CPU delegate:', gpuError);
        this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
        console.log('[AirKeys] HandLandmarker initialized with CPU delegate');
      }

      this.status = 'ready';
      console.log('[AirKeys] MediaPipe HandLandmarker loaded & ready!');
      return true;
    } catch (err: any) {
      console.error('[AirKeys] Failed to load MediaPipe HandLandmarker:', err);
      this.status = 'error';
      this.errorMessage = err?.message || 'Failed to download or initialize hand tracking model';
      return false;
    }
  }

  private lastDetectionTime = 0;

  /**
   * Process a single video frame with intelligent throttling for mobile efficiency
   */
  public detectVideoFrame(videoElement: HTMLVideoElement): HandLandmarksResult | null {
    if (!this.handLandmarker || this.status !== 'ready') return null;
    if (videoElement.readyState < 2 || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) return null;

    const now = performance.now();
    // Throttle ML inference to max 35 FPS (28ms) to keep mobile main thread completely free
    if (now - this.lastDetectionTime < 28) {
      return null;
    }

    const currentTime = videoElement.currentTime;
    if (currentTime === this.lastVideoTime) {
      return null; // Same video frame, skip
    }
    this.lastVideoTime = currentTime;
    this.lastDetectionTime = now;

    this.frameCount++;
    if (now - this.lastFpsCalculation >= 1000) {
      this.currentFps = Math.round((this.frameCount * 1000) / (now - this.lastFpsCalculation));
      this.frameCount = 0;
      this.lastFpsCalculation = now;
    }

    try {
      const results = this.handLandmarker.detectForVideo(videoElement, now);
      return {
        landmarks: results.landmarks as NormalizedLandmark[][],
        handedness: results.handedness,
        timestamp: now,
      };
    } catch (err) {
      console.warn('[AirKeys] Error detecting video frame:', err);
      return null;
    }
  }

  public dispose(): void {
    if (this.handLandmarker) {
      try {
        this.handLandmarker.close();
      } catch (e) {}
      this.handLandmarker = null;
    }
    this.status = 'uninitialized';
  }
}
