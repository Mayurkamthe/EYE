import os
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score
import joblib

def generate_synthetic_blink_dataset(n_samples: int = 5000):
    """
    Generates synthetic training dataset of eye blinks with 4 features:
    [duration_ms, ear_min, ear_drop, abs_velocity]
    """
    np.random.seed(42)
    per_class = n_samples // 5

    X = []
    y = []

    # 1. Natural Involuntary Flutters (< 100ms)
    durations_nat = np.random.uniform(40, 95, per_class)
    ear_mins_nat = np.random.uniform(0.18, 0.23, per_class)
    ear_drops_nat = np.random.uniform(0.08, 0.14, per_class)
    vel_nat = np.random.uniform(1.5, 4.0, per_class)
    for i in range(per_class):
        X.append([durations_nat[i], ear_mins_nat[i], ear_drops_nat[i], vel_nat[i]])
        y.append("natural")

    # 2. Short Blinks (Dots • : 100 - 350ms)
    durations_short = np.random.uniform(120, 330, per_class)
    ear_mins_short = np.random.uniform(0.10, 0.17, per_class)
    ear_drops_short = np.random.uniform(0.15, 0.24, per_class)
    vel_short = np.random.uniform(0.8, 2.5, per_class)
    for i in range(per_class):
        X.append([durations_short[i], ear_mins_short[i], ear_drops_short[i], vel_short[i]])
        y.append("short")

    # 3. Ambiguous Gaps (350 - 500ms)
    durations_amb = np.random.uniform(360, 480, per_class)
    ear_mins_amb = np.random.uniform(0.11, 0.18, per_class)
    ear_drops_amb = np.random.uniform(0.14, 0.23, per_class)
    vel_amb = np.random.uniform(0.6, 2.0, per_class)
    for i in range(per_class):
        X.append([durations_amb[i], ear_mins_amb[i], ear_drops_amb[i], vel_amb[i]])
        y.append("ambiguous")

    # 4. Long Blinks (Dashes — : 500 - 1200ms)
    durations_long = np.random.uniform(550, 1150, per_class)
    ear_mins_long = np.random.uniform(0.08, 0.15, per_class)
    ear_drops_long = np.random.uniform(0.17, 0.26, per_class)
    vel_long = np.random.uniform(0.4, 1.6, per_class)
    for i in range(per_class):
        X.append([durations_long[i], ear_mins_long[i], ear_drops_long[i], vel_long[i]])
        y.append("long")

    # 5. Extended Holds (> 1200ms)
    durations_hold = np.random.uniform(1250, 2500, per_class)
    ear_mins_hold = np.random.uniform(0.06, 0.13, per_class)
    ear_drops_hold = np.random.uniform(0.19, 0.28, per_class)
    vel_hold = np.random.uniform(0.2, 1.0, per_class)
    for i in range(per_class):
        X.append([durations_hold[i], ear_mins_hold[i], ear_drops_hold[i], vel_hold[i]])
        y.append("hold")

    return np.array(X), np.array(y)

def train_and_save():
    print("Generating synthetic blink training data...")
    X, y = generate_synthetic_blink_dataset(n_samples=6000)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print("Training Random Forest Classifier...")
    clf = RandomForestClassifier(
        n_estimators=100,
        max_depth=12,
        random_state=42,
        n_jobs=-1
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"\n==========================================")
    print(f"Model Training Complete! Accuracy: {acc * 100:.2f}%")
    print(f"==========================================")
    print(classification_report(y_test, y_pred))

    # Output directory
    output_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "models")
    os.makedirs(output_dir, exist_ok=True)
    model_path = os.path.join(output_dir, "blink_model.joblib")

    joblib.dump(clf, model_path)
    print(f"Saved trained model to: {model_path}\n")

if __name__ == "__main__":
    train_and_save()

