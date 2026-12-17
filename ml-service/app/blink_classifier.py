import os
import time
from typing import Dict, Any, Optional
import numpy as np

try:
    import joblib
    JOBLIB_AVAILABLE = True
except ImportError:
    JOBLIB_AVAILABLE = False


class BlinkClassifier:
    """
    Classifies blinks into Morse dots/dashes using a combination of
    temporal state machine analysis and optional scikit-learn ML model.
    """

    def __init__(
        self,
        short_min: int = 100,
        short_max: int = 350,
        long_min: int = 500,
        long_max: int = 1200,
        model_path: Optional[str] = None,
    ):
        self.short_min = short_min
        self.short_max = short_max
        self.long_min = long_min
        self.long_max = long_max

        # State tracking
        self.is_eye_closed = False
        self.close_start_time: Optional[float] = None
        self.min_ear_during_blink = 1.0
        self.ear_drop = 0.0
        self.baseline_open_ear = 0.32

        # Optional ML model
        self.ml_model = None
        default_model_path = os.path.join(
            os.path.dirname(os.path.dirname(__file__)), "models", "blink_model.joblib"
        )
        target_path = model_path or default_model_path
        if JOBLIB_AVAILABLE:
            self.ml_model = self._load_or_train(target_path)

    @staticmethod
    def _load_or_train(path: str):
        """
        Saved models only load with the scikit-learn version that wrote them,
        so train one locally when it is missing or unreadable.
        """
        try:
            return joblib.load(path)
        except Exception as e:
            print(f"[BlinkClassifier] No usable model ({e}). Training one...")
        try:
            from train.train_classifier import train_and_save

            train_and_save()
            return joblib.load(path)
        except Exception as e:
            print(f"[BlinkClassifier] Training failed, using timing rules: {e}")
            return None

    def update_config(self, **kwargs):
        if "short_blink_min" in kwargs and kwargs["short_blink_min"] is not None:
            self.short_min = kwargs["short_blink_min"]
        if "short_blink_max" in kwargs and kwargs["short_blink_max"] is not None:
            self.short_max = kwargs["short_blink_max"]
        if "long_blink_min" in kwargs and kwargs["long_blink_min"] is not None:
            self.long_min = kwargs["long_blink_min"]
        if "long_blink_max" in kwargs and kwargs["long_blink_max"] is not None:
            self.long_max = kwargs["long_blink_max"]

    def process(self, metrics: Dict[str, Any]) -> Dict[str, Any]:
        """
        Takes current frame metrics (ear, eye_closed, timestamp_ms, etc.)
        and returns blink classification event if a blink just completed.
        """
        now_ms = metrics.get("timestamp_ms", time.time() * 1000.0)
        ear = metrics.get("ear", 0.32)
        eye_closed = metrics.get("eye_closed", False)
        ear_velocity = metrics.get("ear_velocity", 0.0)

        # Default result: no blink completed on this frame
        result = {
            "blink_detected": False,
            "blink_type": "none",
            "blink_duration_ms": 0.0,
            "morse_symbol": None,
            "confidence": 0.0,
            "method": "rule_based" if self.ml_model is None else "hybrid_ml",
        }

        # Transition: Open -> Closed
        if eye_closed and not self.is_eye_closed:
            self.is_eye_closed = True
            self.close_start_time = now_ms
            self.min_ear_during_blink = ear
            self.ear_drop = max(0.0, self.baseline_open_ear - ear)

        # In-flight closed state: track minimum EAR
        elif eye_closed and self.is_eye_closed:
            if ear < self.min_ear_during_blink:
                self.min_ear_during_blink = ear
                self.ear_drop = max(0.0, self.baseline_open_ear - ear)

        # Transition: Closed -> Open (A blink completed!)
        elif not eye_closed and self.is_eye_closed:
            self.is_eye_closed = False
            duration_ms = (
                now_ms - self.close_start_time if self.close_start_time else 0.0
            )
            self.close_start_time = None

            # Classify using rule-based and/or ML model
            blink_type, morse_symbol, confidence, method = self._classify_blink(
                duration_ms=duration_ms,
                ear_min=self.min_ear_during_blink,
                ear_drop=self.ear_drop,
                ear_velocity=ear_velocity,
            )

            result = {
                "blink_detected": blink_type in ("short", "long"),
                "blink_type": blink_type,
                "blink_duration_ms": round(duration_ms, 1),
                "morse_symbol": morse_symbol,
                "confidence": round(confidence, 3),
                "method": method,
            }

        # Resting open state: maintain moving baseline for open EAR
        else:
            self.baseline_open_ear = 0.95 * self.baseline_open_ear + 0.05 * ear

        return result

    def _classify_blink(
        self, duration_ms: float, ear_min: float, ear_drop: float, ear_velocity: float
    ):
        """
        Hybrid classifier: utilizes trained RandomForest if present,
        with validated fallback to timing boundaries.
        """
        # If ML model is loaded, evaluate ML prediction
        if self.ml_model is not None:
            try:
                features = np.array(
                    [[duration_ms, ear_min, ear_drop, abs(ear_velocity)]]
                )
                pred = self.ml_model.predict(features)[0]
                proba = np.max(self.ml_model.predict_proba(features)[0])

                morse_map = {"short": ".", "long": "-"}
                return (
                    pred,
                    morse_map.get(pred, None),
                    float(proba),
                    "random_forest_ml",
                )
            except Exception as e:
                print(f"[BlinkClassifier] ML inference failed: {e}")

        # Deterministic Rule-Based Thresholds
        if duration_ms < self.short_min:
            return "natural", None, 0.90, "timing_rules"
        elif self.short_min <= duration_ms <= self.short_max:
            return "short", ".", 0.95, "timing_rules"
        elif self.short_max < duration_ms < self.long_min:
            return "ambiguous", None, 0.75, "timing_rules"
        elif self.long_min <= duration_ms <= self.long_max:
            return "long", "-", 0.95, "timing_rules"
        else:
            return "hold", None, 0.85, "timing_rules"

