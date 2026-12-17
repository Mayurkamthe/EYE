from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, Literal


class BlinkClassificationResult(BaseModel):
    blink_detected: bool = False
    blink_type: Literal["none", "natural", "short", "long", "ambiguous", "hold"] = "none"
    blink_duration_ms: float = 0.0
    morse_symbol: Optional[str] = None
    confidence: float = 0.0
    method: str = "rule_based"


class BlinkMetrics(BaseModel):
    ear: float = Field(..., description="Average Eye Aspect Ratio")
    left_ear: float = Field(..., description="Left Eye Aspect Ratio")
    right_ear: float = Field(..., description="Right Eye Aspect Ratio")
    ear_velocity: float = Field(0.0, description="Rate of change of EAR")
    face_detected: bool = Field(..., description="Whether a face is present")
    eye_closed: bool = Field(..., description="Whether eyes are currently closed")
    confidence: float = Field(0.0, description="Face detection confidence score")
    timestamp_ms: float = Field(..., description="Unix timestamp in milliseconds")
    classification: Optional[BlinkClassificationResult] = None


class FramePayload(BaseModel):
    frame: str = Field(..., description="Base64 encoded JPEG/PNG frame or data URL")
    timestamp_ms: Optional[float] = None


class ConfigPayload(BaseModel):
    ear_threshold: Optional[float] = None
    short_blink_min: Optional[int] = None
    short_blink_max: Optional[int] = None
    long_blink_min: Optional[int] = None
    long_blink_max: Optional[int] = None


class HealthResponse(BaseModel):
    status: str = "healthy"
    model_loaded: bool = False
    mediapipe_ready: bool = False
    version: str = "1.0.0"

