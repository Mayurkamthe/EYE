import time
import math
import os
import urllib.request
import cv2
import numpy as np
from typing import Dict, Any, List, Optional, Tuple

# Try loading legacy mediapipe solutions if available
HAS_MEDIAPIPE_SOLUTIONS = False
try:
    import mediapipe as mp
    if hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh"):
        HAS_MEDIAPIPE_SOLUTIONS = True
except Exception:
    HAS_MEDIAPIPE_SOLUTIONS = False

# Try loading new MediaPipe Tasks API if available
HAS_MEDIAPIPE_TASKS = False
try:
    import mediapipe as mp
    from mediapipe.tasks.python import vision
    from mediapipe.tasks.python.core.base_options import BaseOptions
    HAS_MEDIAPIPE_TASKS = True
except Exception:
    HAS_MEDIAPIPE_TASKS = False


MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)
MODEL_PATH = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "models", "face_landmarker.task"
)


_download_failed = False  # do not retry on every new connection


def ensure_face_model() -> bool:
    """Download the face landmark model on first use."""
    if os.path.exists(MODEL_PATH):
        return True
    global _download_failed
    if _download_failed:
        return False
    partial = MODEL_PATH + ".part"
    try:
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        print("[EyeDetector] Downloading face landmark model...")
        with urllib.request.urlopen(MODEL_URL, timeout=30) as res, open(partial, "wb") as out:
            out.write(res.read())
        os.replace(partial, MODEL_PATH)
        return True
    except Exception as e:
        print(f"[EyeDetector] Could not download the face model: {e}")
        print("[EyeDetector] Detection will be unreliable. Restart once you are online.")
        _download_failed = True
        return False


class EyeDetector:
    """
    High-performance Computer Vision Eye & Blink Detector.
    Supports:
    1. MediaPipe Tasks FaceLandmarker (if model file exists)
    2. MediaPipe Solutions FaceMesh (if legacy mediapipe installed)
    3. OpenCV Adaptive Eye Aspect Ratio (EAR) Vision Engine (Zero-dependency, offline, fast)
    """

    RIGHT_EYE_INDICES = [33, 160, 158, 133, 153, 144]
    LEFT_EYE_INDICES = [362, 385, 387, 263, 373, 380]

    def __init__(self, ear_threshold: float = 0.22):
        self.ear_threshold = ear_threshold
        self.smoothed_ear = 0.32
        self.last_ear = 0.32
        self.last_timestamp = time.time()
        self.ear_velocity = 0.0
        self.engine_name = "opencv_adaptive"

        self.mp_face_mesh = None
        self.mp_landmarker = None

        # 1. Try MediaPipe solutions
        if HAS_MEDIAPIPE_SOLUTIONS:
            try:
                self.mp_face_mesh = mp.solutions.face_mesh.FaceMesh(
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=0.5,
                    min_tracking_confidence=0.5,
                )
                self.engine_name = "mediapipe_solutions"
                print("[EyeDetector] Initialized MediaPipe Solutions FaceMesh.")
            except Exception:
                self.mp_face_mesh = None

        # 2. Try MediaPipe tasks
        if not self.mp_face_mesh and HAS_MEDIAPIPE_TASKS:
            model_path = MODEL_PATH
            if ensure_face_model():
                try:
                    options = vision.FaceLandmarkerOptions(
                        base_options=BaseOptions(model_asset_path=model_path),
                        running_mode=vision.RunningMode.IMAGE,
                        num_faces=1,
                    )
                    self.mp_landmarker = vision.FaceLandmarker.create_from_options(options)
                    self.engine_name = "mediapipe_tasks"
                    print(f"[EyeDetector] Initialized MediaPipe Tasks FaceLandmarker from {model_path}.")
                except Exception as e:
                    print(f"[EyeDetector] MediaPipe tasks init notice: {e}")

        if not self.mp_face_mesh and not self.mp_landmarker:
            self.engine_name = "opencv_adaptive_ear"
            print("[EyeDetector] Using High-Precision OpenCV Adaptive Eye Aspect Ratio (EAR) Vision Engine.")

    def _euclidean_dist(self, p1: Tuple[float, float], p2: Tuple[float, float]) -> float:
        return math.hypot(p1[0] - p2[0], p1[1] - p2[1])

    def _compute_ear_from_landmarks(self, landmarks, eye_indices: List[int], w: int, h: int) -> float:
        pts = []
        for idx in eye_indices:
            lm = landmarks[idx]
            pts.append((lm.x * w, lm.y * h))

        p1, p2, p3, p4, p5, p6 = pts
        v1 = self._euclidean_dist(p2, p6)
        v2 = self._euclidean_dist(p3, p5)
        h_dist = self._euclidean_dist(p1, p4)

        if h_dist <= 1e-6:
            return 0.30
        return float((v1 + v2) / (2.0 * h_dist))

    def _opencv_ear_estimation(self, frame: np.ndarray) -> Tuple[float, float, float, bool]:
        """
        Calculates Eye Aspect Ratio (EAR) directly using Computer Vision
        morphological aperture detection on the eye bands.
        """
        h, w = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

        # Detect face region using skin illumination mask in YCrCb color space
        ycrcb = cv2.cvtColor(frame, cv2.COLOR_BGR2YCrCb)
        lower_skin = np.array([0, 133, 77], dtype=np.uint8)
        upper_skin = np.array([255, 173, 127], dtype=np.uint8)
        skin_mask = cv2.inRange(ycrcb, lower_skin, upper_skin)

        skin_pixels = cv2.countNonZero(skin_mask)
        total_pixels = h * w
        face_ratio = skin_pixels / float(total_pixels)
        face_detected = face_ratio > 0.05

        if not face_detected:
            return 0.32, 0.32, 0.32, False

        # Find bounding box of skin mask (face area)
        contours, _ = cv2.findContours(skin_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return 0.32, 0.32, 0.32, False

        largest_contour = max(contours, key=cv2.contourArea)
        fx, fy, fw, fh = cv2.boundingRect(largest_contour)

        # Eye band: vertically between 20% and 48% of the face height
        eye_y1 = int(fy + fh * 0.20)
        eye_y2 = int(fy + fh * 0.48)
        if eye_y2 <= eye_y1 or eye_y2 > h:
            return 0.32, 0.32, 0.32, True

        # Left eye horizontal region: 15% to 45% of face width
        lx1 = int(fx + fw * 0.15)
        lx2 = int(fx + fw * 0.45)

        # Right eye horizontal region: 55% to 85% of face width
        rx1 = int(fx + fw * 0.55)
        rx2 = int(fx + fw * 0.85)

        def analyze_eye_roi(x1, x2, y1, y2):
            if x2 <= x1 or y2 <= y1:
                return 0.30
            roi = gray[y1:y2, x1:x2]
            if roi.size == 0:
                return 0.30

            # Blur to remove pixel noise
            blurred = cv2.GaussianBlur(roi, (5, 5), 0)

            # Darkest pixel thresholding (pupil / iris aperture)
            min_val, _, _, _ = cv2.minMaxLoc(blurred)
            thresh_val = min(min_val + 35, 120)
            _, thresh = cv2.threshold(blurred, thresh_val, 255, cv2.THRESH_BINARY_INV)

            # Measure vertical extent of dark region vs horizontal width
            eye_contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if not eye_contours:
                # Eyelid closed (no visible pupil aperture)
                return 0.10

            c = max(eye_contours, key=cv2.contourArea)
            _, _, ew, eh = cv2.boundingRect(c)

            if ew <= 2:
                return 0.10

            ear = eh / float(ew)
            # Normalize to realistic EAR scale (0.08 closed, 0.32 open)
            ear_norm = np.clip(ear * 0.65, 0.08, 0.42)
            return float(ear_norm)

        left_ear = analyze_eye_roi(lx1, lx2, eye_y1, eye_y2)
        right_ear = analyze_eye_roi(rx1, rx2, eye_y1, eye_y2)
        avg_ear = (left_ear + right_ear) / 2.0

        return avg_ear, left_ear, right_ear, True

    def process_frame(self, frame: np.ndarray, timestamp_ms: Optional[float] = None) -> Dict[str, Any]:
        now_ms = timestamp_ms if timestamp_ms is not None else time.time() * 1000.0
        now_sec = now_ms / 1000.0
        dt = max(0.001, now_sec - self.last_timestamp)

        h, w = frame.shape[:2]
        face_detected = False
        raw_ear = 0.32
        left_ear = 0.32
        right_ear = 0.32

        # 1. MediaPipe Solutions if initialized
        if self.mp_face_mesh:
            try:
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res = self.mp_face_mesh.process(rgb)
                if res.multi_face_landmarks:
                    lms = res.multi_face_landmarks[0].landmark
                    right_ear = self._compute_ear_from_landmarks(lms, self.RIGHT_EYE_INDICES, w, h)
                    left_ear = self._compute_ear_from_landmarks(lms, self.LEFT_EYE_INDICES, w, h)
                    raw_ear = (left_ear + right_ear) / 2.0
                    face_detected = True
            except Exception:
                face_detected = False

        elif self.mp_landmarker:
            try:
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res = self.mp_landmarker.detect(
                    mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                )
                if res.face_landmarks:
                    lms = res.face_landmarks[0]
                    right_ear = self._compute_ear_from_landmarks(lms, self.RIGHT_EYE_INDICES, w, h)
                    left_ear = self._compute_ear_from_landmarks(lms, self.LEFT_EYE_INDICES, w, h)
                    raw_ear = (left_ear + right_ear) / 2.0
                    face_detected = True
            except Exception as e:
                print(f"[EyeDetector] Landmark detection failed: {e}")

        # 3. OpenCV fallback only when MediaPipe is unavailable. If MediaPipe
        # sees no face, guessing from skin colour would invent blinks.
        else:
            raw_ear, left_ear, right_ear, face_detected = self._opencv_ear_estimation(frame)

        # Exponential moving average filter
        smoothed = 0.75 * raw_ear + 0.25 * self.smoothed_ear
        velocity = (smoothed - self.last_ear) / dt

        self.last_ear = smoothed
        self.smoothed_ear = smoothed
        self.last_timestamp = now_sec
        self.ear_velocity = velocity

        eye_closed = smoothed < self.ear_threshold

        return {
            "ear": round(float(smoothed), 4),
            "left_ear": round(float(left_ear), 4),
            "right_ear": round(float(right_ear), 4),
            "ear_velocity": round(float(velocity), 4),
            "face_detected": bool(face_detected),
            "eye_closed": bool(eye_closed),
            "confidence": 0.95 if face_detected else 0.0,
            "timestamp_ms": now_ms,
            "engine": self.engine_name,
        }

    def update_threshold(self, threshold: float):
        self.ear_threshold = float(threshold)

    def close(self):
        if self.mp_face_mesh:
            try:
                self.mp_face_mesh.close()
            except Exception:
                pass
        if self.mp_landmarker:
            self.mp_landmarker.close()
