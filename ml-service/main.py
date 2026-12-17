import asyncio
import hmac
import os
import json
import time
from contextlib import asynccontextmanager
from typing import Dict, Any

from fastapi import Depends, FastAPI, Header, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from app.models import HealthResponse, FramePayload, ConfigPayload, BlinkMetrics
from app.frame_processor import preprocess_frame
from app.eye_detector import EyeDetector
from app.blink_classifier import BlinkClassifier

TOKEN = os.getenv("ML_TOKEN", "")

# Engines for the HTTP endpoints
detector: EyeDetector = None
classifier: BlinkClassifier = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global detector, classifier
    print("\n[ML Service] Starting EyeBlink Morse ML Service...")
    detector = EyeDetector(ear_threshold=0.22)
    classifier = BlinkClassifier()
    print("[ML Service] Ready to process eye blink frames.\n")
    yield
    print("[ML Service] Shutting down...")
    if detector:
        detector.close()


app = FastAPI(
    title="EyeBlink Morse ML Service",
    description="Real-Time Eye Blink Detection & Morse Code Classification Service",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for local app development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_token(x_token: str = Header("")):
    if TOKEN and not hmac.compare_digest(x_token.encode(), TOKEN.encode()):
        raise HTTPException(status_code=401, detail="Invalid token")


@app.get("/health", response_model=HealthResponse)
def health():
    return HealthResponse(
        status="healthy",
        model_loaded=(classifier is not None and classifier.ml_model is not None),
        mediapipe_ready=(detector is not None and detector.engine_name.startswith("mediapipe")),
        version="1.0.0",
    )


@app.post("/config", dependencies=[Depends(require_token)])
def update_config(payload: ConfigPayload):
    if detector and payload.ear_threshold is not None:
        detector.update_threshold(payload.ear_threshold)
    if classifier:
        classifier.update_config(
            short_blink_min=payload.short_blink_min,
            short_blink_max=payload.short_blink_max,
            long_blink_min=payload.long_blink_min,
            long_blink_max=payload.long_blink_max,
        )
    return {"status": "updated", "config": payload.dict(exclude_none=True)}


@app.post("/detect/frame", dependencies=[Depends(require_token)])
def detect_frame(payload: FramePayload):
    """
    HTTP POST endpoint for single frame detection.
    """
    if detector is None or classifier is None:
        raise HTTPException(status_code=503, detail="ML Service initializing")

    frame = preprocess_frame(payload.frame, max_dim=480)
    if frame is None:
        raise HTTPException(status_code=400, detail="Invalid base64 image data")

    metrics = detector.process_frame(frame, timestamp_ms=payload.timestamp_ms)
    classification = classifier.process(metrics)
    metrics["classification"] = classification

    return metrics


@app.websocket("/ws/blink")
async def websocket_blink_stream(websocket: WebSocket):
    """
    High-performance real-time WebSocket connection for frame streaming.
    Client sends frames -> Server returns EAR metrics and blink events.
    """
    # When ML_TOKEN is set, clients must connect with ?token=<value>
    if TOKEN and not hmac.compare_digest(websocket.query_params.get("token", "").encode(), TOKEN.encode()):
        await websocket.close(code=1008)
        return

    await websocket.accept()
    # Blink state is per connection so that clients do not affect each other
    detector = EyeDetector(ear_threshold=0.22)
    classifier = BlinkClassifier()
    client = websocket.client
    print(f"[WebSocket] Connected client: {client.host}:{client.port}")

    try:
        while True:
            text_data = await websocket.receive_text()
            try:
                msg = json.loads(text_data)
            except Exception:
                continue

            msg_type = msg.get("type", "FRAME")

            if msg_type == "PING":
                await websocket.send_text(json.dumps({"type": "PONG", "timestamp": time.time()}))
                continue

            elif msg_type == "CONFIG":
                ear_thresh = msg.get("earThreshold")
                if ear_thresh is not None and detector:
                    detector.update_threshold(float(ear_thresh))
                if classifier:
                    classifier.update_config(
                        short_blink_min=msg.get("shortBlinkMin"),
                        short_blink_max=msg.get("shortBlinkMax"),
                        long_blink_min=msg.get("longBlinkMin"),
                        long_blink_max=msg.get("longBlinkMax"),
                    )
                await websocket.send_text(json.dumps({"type": "CONFIG_ACK", "status": "ok"}))
                continue

            elif msg_type == "FRAME":
                b64_frame = msg.get("frame")
                if not b64_frame:
                    continue

                ts = msg.get("timestampMs", time.time() * 1000.0)
                frame = preprocess_frame(b64_frame, max_dim=480)

                if frame is None:
                    continue

                # Run computer vision detection
                # Off the event loop, so one slow frame does not stall other clients
                metrics = await asyncio.to_thread(detector.process_frame, frame, ts)

                # Run blink classification
                classification = classifier.process(metrics)

                # Format response for React Native app
                response = {
                    "type": "METRICS",
                    "ear": metrics["ear"],
                    "leftEar": metrics["left_ear"],
                    "rightEar": metrics["right_ear"],
                    "earVelocity": metrics["ear_velocity"],
                    "faceDetected": metrics["face_detected"],
                    "eyeClosed": metrics["eye_closed"],
                    "confidence": metrics["confidence"],
                    "timestampMs": metrics["timestamp_ms"],
                    "classification": {
                        "blinkDetected": classification["blink_detected"],
                        "blinkType": classification["blink_type"],
                        "blinkDurationMs": classification["blink_duration_ms"],
                        "morseSymbol": classification["morse_symbol"],
                        "confidence": classification["confidence"],
                        "method": classification["method"],
                    },
                }

                await websocket.send_text(json.dumps(response))

    except WebSocketDisconnect:
        print(f"[WebSocket] Client disconnected: {client.host}:{client.port}")
    except Exception as e:
        print(f"[WebSocket] Error during session: {e}")
    finally:
        detector.close()


if __name__ == "__main__":
    # Local only by default. For a phone on the same Wi-Fi, set ML_HOST=0.0.0.0 and ML_TOKEN.
    host = os.getenv("ML_HOST", "127.0.0.1")
    if host != "127.0.0.1" and not TOKEN:
        raise SystemExit("Set ML_TOKEN before exposing the service on the network.")
    uvicorn.run("main:app", host=host, port=8765)

