import base64
import cv2
import numpy as np
from typing import Optional


def decode_base64_image(base64_str: str) -> Optional[np.ndarray]:
    """
    Decodes a base64-encoded string (with or without data:image/...;base64, prefix)
    into a BGR OpenCV image array.
    """
    try:
        if "," in base64_str:
            base64_str = base64_str.split(",", 1)[1]

        image_bytes = base64.b64decode(base64_str)
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img
    except Exception as e:
        print(f"Error decoding base64 frame: {e}")
        return None


def resize_frame(image: np.ndarray, max_dim: int = 480) -> np.ndarray:
    """
    Resizes image maintaining aspect ratio so max dimension <= max_dim.
    Reduces latency on frame processing.
    """
    h, w = image.shape[:2]
    if max(h, w) <= max_dim:
        return image

    scale = max_dim / float(max(h, w))
    new_w = int(w * scale)
    new_h = int(h * scale)
    return cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)


def preprocess_frame(base64_str: str, max_dim: int = 480) -> Optional[np.ndarray]:
    """Convenience pipeline to decode and resize frame."""
    frame = decode_base64_image(base64_str)
    if frame is None:
        return None
    return resize_frame(frame, max_dim)

