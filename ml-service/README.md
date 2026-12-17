# EyeBlink Morse - Python ML Computer Vision Service

Real-time Eye Blink Detection & Morse Code Classification service powered by **FastAPI**, **MediaPipe Face Mesh**, and **scikit-learn Random Forest Classifier**.

---

## Architecture Overview

```
                   [ React Native App / Expo ]
                               |
              (WebSocket: ws://<host>:8765/ws/blink)
                               |
                               v
                     [ FastAPI Server ]
                               |
       +-----------------------+-----------------------+
       |                                               |
       v                                               v
[ MediaPipe Face Mesh ]                    [ Random Forest Model ]
- Eye Landmarks (Left & Right)             - Trained on timing & drop
- 6-point Euclidean EAR computation         - Classifies: short (dot •),
- Velocity & Exponential Smoothing           long (dash —), natural flutter
```

---

## Quick Start (Windows)

### 1. Run Setup Script
Double-click `setup.bat` or run:
```cmd
cd ml-service
python -m venv venv
call venv\Scripts\activate.bat
pip install -r requirements.txt
python train\train_classifier.py
```

### 2. Start the Service
Double-click `start.bat` or run:
```cmd
python main.py
```
The server will start on `http://0.0.0.0:8765` and `ws://0.0.0.0:8765/ws/blink`.

---

## Connecting from Mobile Device / Emulator

- **Android Emulator**: Use `ws://10.0.2.2:8765/ws/blink`
- **Physical Phone over Wi-Fi**: Use `ws://<your-computer-ip>:8765/ws/blink` (e.g. `ws://192.168.1.15:8765/ws/blink`)
- **Localhost / Web**: Use `ws://localhost:8765/ws/blink`

You can configure this endpoint right from the app's **Settings Screen** or directly in `src/store/useSettingsStore.ts`.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check & model status |
| `POST` | `/config` | Update EAR threshold and timing parameters |
| `POST` | `/detect/frame` | Single frame base64 detection |
| `WS` | `/ws/blink` | High-speed bidirectional streaming |

---

## WebSocket Protocol

### Client to Server:
```json
{
  "type": "FRAME",
  "frame": "<base64_encoded_jpeg>",
  "timestampMs": 1731320000000
}
```

### Server to Client:
```json
{
  "type": "METRICS",
  "ear": 0.18,
  "leftEar": 0.175,
  "rightEar": 0.185,
  "earVelocity": -1.2,
  "faceDetected": true,
  "eyeClosed": true,
  "confidence": 0.95,
  "classification": {
    "blinkDetected": true,
    "blinkType": "short",
    "blinkDurationMs": 210,
    "morseSymbol": ".",
    "confidence": 0.95,
    "method": "random_forest_ml"
  }
}
```


## Network access

The service listens on `127.0.0.1` by default, which works with the Android emulator (`ws://10.0.2.2:8765/ws/blink`). For a physical phone, set `ML_HOST=0.0.0.0` and `ML_TOKEN=<long random value>`, then use `ws://<PC-IP>:8765/ws/blink?token=<value>` in the app settings.

## Models

The face landmark model is downloaded to `models/` on first start, so the first run needs internet. Check `/health`: `mediapipe_ready` should be `true`. The blink classifier is trained locally if it is missing or was saved by a different scikit-learn version.
