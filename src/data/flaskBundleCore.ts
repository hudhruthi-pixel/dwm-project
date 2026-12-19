export interface ProjectFile {
  path: string;
  language: 'python' | 'html' | 'css' | 'javascript' | 'markdown' | 'json' | 'text';
  description: string;
  content: string;
}

export const FLASK_CORE_FILES: ProjectFile[] = [
  {
    path: 'requirements.txt',
    language: 'text',
    description: 'Python dependencies for data wrangling, ML training, visualization, and Flask web server.',
    content: `pandas==2.2.2
numpy==1.26.4
scikit-learn==1.5.1
matplotlib==3.9.2
seaborn==0.13.2
flask==3.0.3
joblib==1.4.2
scipy==1.14.0
`,
  },
  {
    path: 'config.py',
    language: 'python',
    description: 'Centralized paths, feature lists, activity labels, and reproducible ML settings.',
    content: `import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

DATA_RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
DATA_PROCESSED_DIR = os.path.join(BASE_DIR, "data", "processed")
MODELS_DIR = os.path.join(BASE_DIR, "models")
STATIC_IMAGES_DIR = os.path.join(BASE_DIR, "static", "images")

for folder in (DATA_RAW_DIR, DATA_PROCESSED_DIR, MODELS_DIR, STATIC_IMAGES_DIR):
    os.makedirs(folder, exist_ok=True)

RAW_TRAIN_CSV = os.path.join(DATA_RAW_DIR, "train.csv")
RAW_TEST_CSV = os.path.join(DATA_RAW_DIR, "test.csv")
UCI_FOLDER = os.path.join(DATA_RAW_DIR, "UCI HAR Dataset")

PROCESSED_DATASET_PATH = os.path.join(DATA_PROCESSED_DIR, "har_cleaned.csv")
BEST_MODEL_PATH = os.path.join(MODELS_DIR, "best_model.pkl")
MODEL_BUNDLE_PATH = os.path.join(MODELS_DIR, "har_pipeline_bundle.pkl")
METRICS_JSON_PATH = os.path.join(MODELS_DIR, "model_metrics.json")

TARGET_COLUMN = "Activity"
SUBJECT_COLUMN = "subject"
RANDOM_STATE = 42
TEST_SIZE = 0.2

ACTIVITY_LABELS = [
    "WALKING",
    "WALKING_UPSTAIRS",
    "WALKING_DOWNSTAIRS",
    "SITTING",
    "STANDING",
    "LAYING",
]

CORE_FEATURES = [
    "tBodyAcc-mean()-X",
    "tBodyAcc-std()-X",
    "tBodyAcc-std()-Y",
    "tBodyAcc-std()-Z",
    "tBodyAcc-energy()-X",
    "tGravityAcc-mean()-X",
    "tGravityAcc-mean()-Y",
    "tGravityAcc-mean()-Z",
    "tBodyAccJerk-std()-X",
    "tBodyAccMag-mean()",
    "tBodyAccMag-std()",
    "tBodyGyro-std()-X",
    "tBodyGyro-std()-Y",
    "tBodyGyro-std()-Z",
    "tBodyGyroJerk-std()-X",
    "fBodyAcc-mean()-X",
    "fBodyAcc-entropy()-X",
    "fBodyAccMag-max()",
]

FLASK_HOST = "127.0.0.1"
FLASK_PORT = 5000
FLASK_DEBUG = True
SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "har-mini-project-dev-key")
`,
  },
  {
    path: 'src/__init__.py',
    language: 'python',
    description: 'Marks src as a Python package.',
    content: `"""Human Activity Recognition (HAR) Data Mining & Machine Learning package."""
`,
  },
  {
    path: 'src/data_loading.py',
    language: 'python',
    description: 'Loads UCI HAR CSV or raw TXT files into Pandas DataFrames with optional archive download.',
    content: `import os
import zipfile
import urllib.request
import pandas as pd
import config

UCI_ARCHIVE_URL = (
    "https://archive.ics.uci.edu/ml/machine-learning-databases/00240/"
    "UCI%20HAR%20Dataset.zip"
)


def download_uci_har_dataset(destination_dir: str = config.DATA_RAW_DIR) -> str:
    """Download and extract the official UCI HAR Dataset archive."""
    os.makedirs(destination_dir, exist_ok=True)
    zip_path = os.path.join(destination_dir, "UCI_HAR_Dataset.zip")

    if not os.path.exists(config.UCI_FOLDER):
        print(f"Downloading UCI HAR Dataset from {UCI_ARCHIVE_URL} ...")
        urllib.request.urlretrieve(UCI_ARCHIVE_URL, zip_path)
        print("Extracting archive ...")
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(destination_dir)
        print(f"Extracted to {config.UCI_FOLDER}")
    else:
        print(f"UCI HAR Dataset already present at {config.UCI_FOLDER}")

    return config.UCI_FOLDER


def _load_from_uci_txt(folder: str, core_only: bool = True) -> pd.DataFrame:
    """Read official UCI HAR X_train.txt / y_train.txt / features.txt structure."""
    features_path = os.path.join(folder, "features.txt")
    activity_map_path = os.path.join(folder, "activity_labels.txt")

    features_df = pd.read_csv(features_path, sep=r"\\s+", header=None, names=["idx", "name"])
    # Make duplicate feature names unique while preserving readability
    counts = {}
    unique_names = []
    for name in features_df["name"].tolist():
        if name in counts:
            counts[name] += 1
            unique_names.append(f"{name}_{counts[name]}")
        else:
            counts[name] = 0
            unique_names.append(name)

    act_df = pd.read_csv(activity_map_path, sep=r"\\s+", header=None, names=["id", "label"])
    id_to_label = dict(zip(act_df["id"], act_df["label"]))

    def load_split(split: str) -> pd.DataFrame:
        x_path = os.path.join(folder, split, f"X_{split}.txt")
        y_path = os.path.join(folder, split, f"y_{split}.txt")
        s_path = os.path.join(folder, split, f"subject_{split}.txt")

        x_df = pd.read_csv(x_path, sep=r"\\s+", header=None, names=unique_names)
        y_df = pd.read_csv(y_path, header=None, names=["activity_id"])
        s_df = pd.read_csv(s_path, header=None, names=[config.SUBJECT_COLUMN])

        x_df[config.SUBJECT_COLUMN] = s_df[config.SUBJECT_COLUMN]
        x_df[config.TARGET_COLUMN] = y_df["activity_id"].map(id_to_label)
        return x_df

    combined = pd.concat([load_split("train"), load_split("test")], ignore_index=True)

    if core_only:
        cols = [config.SUBJECT_COLUMN] + [c for c in config.CORE_FEATURES if c in combined.columns] + [config.TARGET_COLUMN]
        combined = combined[cols]

    return combined


def load_har_dataset(core_only: bool = True) -> pd.DataFrame:
    """
    Load the HAR dataset from CSV (preferred) or official UCI TXT folder.
    Raises FileNotFoundError with clear setup instructions if no dataset exists.
    """
    if os.path.exists(config.RAW_TRAIN_CSV):
        train_df = pd.read_csv(config.RAW_TRAIN_CSV)
        if os.path.exists(config.RAW_TEST_CSV):
            test_df = pd.read_csv(config.RAW_TEST_CSV)
            df = pd.concat([train_df, test_df], ignore_index=True)
        else:
            df = train_df

        if core_only and all(c in df.columns for c in config.CORE_FEATURES):
            keep = []
            if config.SUBJECT_COLUMN in df.columns:
                keep.append(config.SUBJECT_COLUMN)
            keep.extend(config.CORE_FEATURES)
            keep.append(config.TARGET_COLUMN)
            df = df[keep]
        return df

    if os.path.exists(config.UCI_FOLDER):
        return _load_from_uci_txt(config.UCI_FOLDER, core_only=core_only)

    raise FileNotFoundError(
        "No HAR dataset found in data/raw/.\\n"
        "Option 1: Run 'python -m src.data_loading' to download the official UCI HAR dataset.\\n"
        "Option 2: Place UCI HAR train.csv (and optional test.csv) inside data/raw/."
    )


if __name__ == "__main__":
    download_uci_har_dataset()


def get_dataset_overview(df: pd.DataFrame) -> dict:
    """Return structural metadata, missing values, duplicates, and data types."""
    feature_cols = [c for c in df.columns if c not in (config.TARGET_COLUMN, config.SUBJECT_COLUMN)]
    missing_per_col = df.isnull().sum().to_dict()
    dtypes = {col: str(dtype) for col, dtype in df.dtypes.items()}
    return {
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "feature_count": len(feature_cols),
        "feature_columns": feature_cols,
        "total_missing": int(df.isnull().sum().sum()),
        "missing_per_column": {k: int(v) for k, v in missing_per_col.items() if v > 0},
        "duplicate_rows": int(df.duplicated().sum()),
        "dtypes": dtypes,
        "activity_counts": df[config.TARGET_COLUMN].value_counts().to_dict()
        if config.TARGET_COLUMN in df.columns
        else {},
    }
`,
  },
  {
    path: 'src/data_cleaning.py',
    language: 'python',
    description: 'Handles missing values, duplicate records, dtype coercion, and IQR outlier treatment.',
    content: `import numpy as np
import pandas as pd
import config


def coerce_numeric_features(df: pd.DataFrame, feature_cols: list[str]) -> pd.DataFrame:
    """Ensure sensor feature columns are numeric floats; invalid strings become NaN."""
    cleaned = df.copy()
    for col in feature_cols:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")
    return cleaned


def handle_missing_values(
    df: pd.DataFrame,
    feature_cols: list[str],
    strategy: str = "median",
) -> tuple[pd.DataFrame, dict]:
    """Handle missing values using median imputation, mean imputation, or row deletion."""
    cleaned = df.copy()
    missing_before = int(cleaned.isnull().sum().sum())
    rows_before = len(cleaned)

    # Always remove rows missing the target label
    if config.TARGET_COLUMN in cleaned.columns:
        cleaned = cleaned.dropna(subset=[config.TARGET_COLUMN])

    imputed_cells = 0
    if strategy == "drop":
        cleaned = cleaned.dropna(subset=feature_cols)
    elif strategy in ("median", "mean"):
        for col in feature_cols:
            n_miss = int(cleaned[col].isnull().sum())
            if n_miss > 0:
                fill_val = cleaned[col].median() if strategy == "median" else cleaned[col].mean()
                cleaned[col] = cleaned[col].fillna(fill_val)
                imputed_cells += n_miss
    else:
        raise ValueError(f"Unsupported missing-value strategy: {strategy}")

    return cleaned, {
        "strategy": strategy,
        "missing_before": missing_before,
        "missing_after": int(cleaned.isnull().sum().sum()),
        "imputed_cells": imputed_cells,
        "rows_removed": rows_before - len(cleaned),
    }


def remove_duplicates(df: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    """Drop exact duplicate records."""
    before = len(df)
    cleaned = df.drop_duplicates().reset_index(drop=True)
    return cleaned, before - len(cleaned)


def detect_and_handle_outliers_iqr(
    df: pd.DataFrame,
    feature_cols: list[str],
    strategy: str = "winsorize",
) -> tuple[pd.DataFrame, dict]:
    """
    Detect outliers using Tukey's 1.5 * IQR fence rule.
    Strategies: 'winsorize' (cap at fence), 'drop', or 'keep'.
    """
    cleaned = df.copy()
    outlier_counts = {}
    affected_values = 0
    rows_before = len(cleaned)
    drop_mask = pd.Series(False, index=cleaned.index)

    for col in feature_cols:
        q1 = cleaned[col].quantile(0.25)
        q3 = cleaned[col].quantile(0.75)
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr

        is_out = (cleaned[col] < lower) | (cleaned[col] > upper)
        count = int(is_out.sum())
        outlier_counts[col] = count
        affected_values += count

        if strategy == "winsorize" and count > 0:
            cleaned[col] = np.clip(cleaned[col], lower, upper)
        elif strategy == "drop":
            drop_mask = drop_mask | is_out

    if strategy == "drop":
        cleaned = cleaned.loc[~drop_mask].reset_index(drop=True)

    return cleaned, {
        "strategy": strategy,
        "total_outliers_detected": affected_values,
        "rows_removed": rows_before - len(cleaned),
        "outlier_counts_by_feature": outlier_counts,
    }
`,
  },
  {
    path: 'src/data_wrangling.py',
    language: 'python',
    description: 'End-to-end preprocessing pipeline preventing data leakage via train-only scaler fitting.',
    content: `import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler, MinMaxScaler
import config
from src.data_loading import load_har_dataset, get_dataset_overview
from src.data_cleaning import (
    coerce_numeric_features,
    handle_missing_values,
    remove_duplicates,
    detect_and_handle_outliers_iqr,
)


def run_wrangling_pipeline(
    df_raw: pd.DataFrame | None = None,
    missing_strategy: str = "median",
    outlier_strategy: str = "winsorize",
    scaling_strategy: str = "standard",
    drop_subject: bool = True,
    test_size: float = config.TEST_SIZE,
    random_state: int = config.RANDOM_STATE,
    save_processed: bool = True,
) -> dict:
    """
    Execute the complete Data Mining & Wrangling pipeline:
    1. Raw inspection
    2. Type validation & missing value handling
    3. Duplicate removal
    4. Unnecessary column removal
    5. Outlier detection & treatment (IQR)
    6. Label encoding
    7. Stratified Train/Test Split (no data leakage)
    8. Feature scaling fitted STRICTLY on X_train
    """
    if df_raw is None:
        df_raw = load_har_dataset(core_only=True)

    raw_overview = get_dataset_overview(df_raw)
    feature_cols = [
        c for c in df_raw.columns if c not in (config.TARGET_COLUMN, config.SUBJECT_COLUMN)
    ]

    df = coerce_numeric_features(df_raw, feature_cols)
    df, missing_report = handle_missing_values(df, feature_cols, strategy=missing_strategy)
    df, dup_removed = remove_duplicates(df)

    dropped_cols = []
    if drop_subject and config.SUBJECT_COLUMN in df.columns:
        df = df.drop(columns=[config.SUBJECT_COLUMN])
        dropped_cols.append(config.SUBJECT_COLUMN)

    df, outlier_report = detect_and_handle_outliers_iqr(
        df, feature_cols, strategy=outlier_strategy
    )

    label_encoder = LabelEncoder()
    y = label_encoder.fit_transform(df[config.TARGET_COLUMN].astype(str))
    X = df[feature_cols].copy()

    # Stratified split BEFORE scaling to prevent data leakage
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=random_state,
        stratify=y,
    )

    scaler = None
    if scaling_strategy == "standard":
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
    elif scaling_strategy == "minmax":
        scaler = MinMaxScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
    else:
        X_train_scaled = X_train.to_numpy()
        X_test_scaled = X_test.to_numpy()

    if save_processed:
        df_out = df.copy()
        df_out["Activity_Encoded"] = y
        df_out.to_csv(config.PROCESSED_DATASET_PATH, index=False)

    label_mapping = {
        str(cls): int(idx) for idx, cls in enumerate(label_encoder.classes_)
    }

    return {
        "X_train": X_train_scaled,
        "X_test": X_test_scaled,
        "y_train": y_train,
        "y_test": y_test,
        "feature_cols": feature_cols,
        "label_encoder": label_encoder,
        "scaler": scaler,
        "cleaned_df": df,
        "report": {
            "raw": raw_overview,
            "missing": missing_report,
            "duplicates_removed": dup_removed,
            "dropped_columns": dropped_cols,
            "outliers": outlier_report,
            "scaling_strategy": scaling_strategy,
            "label_mapping": label_mapping,
            "final_rows": int(len(df)),
            "final_cols": int(df.shape[1]),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "class_names": [str(c) for c in label_encoder.classes_],
        },
    }
`,
  },
  {
    path: 'src/feature_engineering.py',
    language: 'python',
    description: 'Computes feature correlations, mutual information, and Random Forest feature importances.',
    content: `import numpy as np
import pandas as pd
from sklearn.feature_selection import mutual_info_classif
import config


def compute_correlation_matrix(df: pd.DataFrame, feature_cols: list[str]) -> pd.DataFrame:
    """Return Pearson correlation matrix rounded to 3 decimal places."""
    return df[feature_cols].corr(method="pearson").round(3)


def rank_features_mutual_info(
    X_train: np.ndarray,
    y_train: np.ndarray,
    feature_cols: list[str],
    random_state: int = config.RANDOM_STATE,
) -> list[dict]:
    """Score sensor features using mutual information against the activity target."""
    scores = mutual_info_classif(X_train, y_train, random_state=random_state)
    total = float(scores.sum()) or 1.0
    ranked = [
        {"feature": f, "score": round(float(s), 4), "normalized": round(float(s / total), 4)}
        for f, s in zip(feature_cols, scores)
    ]
    return sorted(ranked, key=lambda item: item["score"], reverse=True)


def generate_summary_statistics(df: pd.DataFrame, feature_cols: list[str]) -> dict:
    """Return descriptive statistics formatted for the Flask dataset exploration page."""
    desc = df[feature_cols].describe().T.round(4)
    return desc.reset_index().rename(columns={"index": "feature"}).to_dict(orient="records")
`,
  },
  {
    path: 'src/model_training.py',
    language: 'python',
    description: 'Trains Decision Tree, Random Forest, SVM, and KNN; evaluates metrics; saves best model with Joblib.',
    content: `import json
import os
import time
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
)
import config
from src.data_wrangling import run_wrangling_pipeline


def build_classifiers(random_state: int = config.RANDOM_STATE) -> dict:
    return {
        "Decision Tree": DecisionTreeClassifier(
            criterion="gini", max_depth=12, random_state=random_state
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=150, max_depth=16, random_state=random_state, n_jobs=-1
        ),
        "SVM": SVC(
            kernel="rbf", C=2.0, gamma="scale", probability=True, random_state=random_state
        ),
        "KNN": KNeighborsClassifier(
            n_neighbors=7, weights="distance", metric="euclidean"
        ),
    }


def _save_plots(results: list[dict], best_name: str, class_names: list[str], feature_cols: list[str], best_estimator):
    os.makedirs(config.STATIC_IMAGES_DIR, exist_ok=True)

    # 1. Model Accuracy Comparison Bar Chart
    plt.figure(figsize=(8, 4.5))
    names = [r["name"] for r in results]
    accs = [r["accuracy"] * 100 for r in results]
    colors = ["#2563EB" if n == best_name else "#6D28D9" for n in names]
    bars = plt.bar(names, accs, color=colors, width=0.55)
    plt.ylim(0, 105)
    plt.ylabel("Accuracy (%)")
    plt.title("HAR Classifier Accuracy Comparison")
    for bar, val in zip(bars, accs):
        plt.text(bar.get_x() + bar.get_width() / 2, val + 1.5, f"{val:.2f}%", ha="center", fontsize=9)
    plt.tight_layout()
    plt.savefig(os.path.join(config.STATIC_IMAGES_DIR, "model_comparison.png"), dpi=140)
    plt.close()

    # 2. Confusion Matrix Heatmap for Best Model
    best_res = next(r for r in results if r["name"] == best_name)
    cm = np.array(best_res["confusion_matrix"])
    plt.figure(figsize=(7, 5.5))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", xticklabels=class_names, yticklabels=class_names)
    plt.xlabel("Predicted Activity")
    plt.ylabel("Actual Activity")
    plt.title(f"Confusion Matrix — {best_name}")
    plt.xticks(rotation=30, ha="right")
    plt.tight_layout()
    plt.savefig(os.path.join(config.STATIC_IMAGES_DIR, "confusion_matrix.png"), dpi=140)
    plt.close()

    # 3. Feature Importance (if supported)
    if hasattr(best_estimator, "feature_importances_"):
        importances = best_estimator.feature_importances_
        idx = np.argsort(importances)[::-1][:12]
        plt.figure(figsize=(8, 5))
        plt.barh([feature_cols[i] for i in idx][::-1], importances[idx][::-1], color="#6D28D9")
        plt.xlabel("Normalized Gini Importance")
        plt.title(f"Top 12 Sensor Features — {best_name}")
        plt.tight_layout()
        plt.savefig(os.path.join(config.STATIC_IMAGES_DIR, "feature_importance.png"), dpi=140)
        plt.close()


def train_and_evaluate_all(
    missing_strategy: str = "median",
    outlier_strategy: str = "winsorize",
    scaling_strategy: str = "standard",
) -> dict:
    pipeline = run_wrangling_pipeline(
        missing_strategy=missing_strategy,
        outlier_strategy=outlier_strategy,
        scaling_strategy=scaling_strategy,
    )

    X_train = pipeline["X_train"]
    X_test = pipeline["X_test"]
    y_train = pipeline["y_train"]
    y_test = pipeline["y_test"]
    feature_cols = pipeline["feature_cols"]
    class_names = pipeline["report"]["class_names"]

    models = build_classifiers(config.RANDOM_STATE)
    trained_models = {}
    results = []

    for name, clf in models.items():
        start = time.perf_counter()
        clf.fit(X_train, y_train)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

        preds = clf.predict(X_test)
        acc = float(accuracy_score(y_test, preds))
        prec = float(precision_score(y_test, preds, average="macro", zero_division=0))
        rec = float(recall_score(y_test, preds, average="macro", zero_division=0))
        f1 = float(f1_score(y_test, preds, average="macro", zero_division=0))
        cm = confusion_matrix(y_test, preds).tolist()
        cls_rep = classification_report(
            y_test, preds, target_names=class_names, output_dict=True, zero_division=0
        )

        importances = []
        if hasattr(clf, "feature_importances_"):
            importances = sorted(
                [
                    {"feature": f, "importance": round(float(val), 4)}
                    for f, val in zip(feature_cols, clf.feature_importances_)
                ],
                key=lambda x: x["importance"],
                reverse=True,
            )

        trained_models[name] = clf
        results.append({
            "name": name,
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "train_time_ms": elapsed_ms,
            "confusion_matrix": cm,
            "classification_report": cls_rep,
            "feature_importances": importances,
        })

    best_entry = max(results, key=lambda r: (r["accuracy"], r["f1_score"]))
    best_name = best_entry["name"]
    best_estimator = trained_models[best_name]

    # Save best model & full preprocessing bundle with Joblib
    joblib.dump(best_estimator, config.BEST_MODEL_PATH)
    bundle = {
        "best_model_name": best_name,
        "models": trained_models,
        "scaler": pipeline["scaler"],
        "label_encoder": pipeline["label_encoder"],
        "feature_cols": feature_cols,
        "class_names": class_names,
    }
    joblib.dump(bundle, config.MODEL_BUNDLE_PATH)

    summary = {
        "best_model_name": best_name,
        "best_accuracy": best_entry["accuracy"],
        "results": results,
        "class_names": class_names,
        "feature_cols": feature_cols,
        "wrangling_report": pipeline["report"],
    }
    with open(config.METRICS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    _save_plots(results, best_name, class_names, feature_cols, best_estimator)
    print(f"Training complete. Best model: {best_name} (Accuracy: {best_entry['accuracy'] * 100:.2f}%)")
    return summary


if __name__ == "__main__":
    train_and_evaluate_all()
`,
  },
  {
    path: 'src/prediction.py',
    language: 'python',
    description: 'Loads saved Joblib pipeline bundle to predict single records or validated CSV files.',
    content: `import os
import joblib
import numpy as np
import pandas as pd
import config


def load_pipeline_bundle() -> dict:
    if not os.path.exists(config.MODEL_BUNDLE_PATH):
        raise FileNotFoundError(
            "No trained model bundle found. Train models first on the Machine Learning page "
            "or run 'python -m src.model_training'."
        )
    return joblib.load(config.MODEL_BUNDLE_PATH)


def predict_single_sample(feature_values: dict, model_name: str | None = None) -> dict:
    bundle = load_pipeline_bundle()
    feature_cols = bundle["feature_cols"]
    scaler = bundle["scaler"]
    label_encoder = bundle["label_encoder"]
    selected_name = model_name or bundle["best_model_name"]

    if selected_name not in bundle["models"]:
        raise ValueError(f"Unknown model '{selected_name}'. Available: {list(bundle['models'].keys())}")

    missing = [col for col in feature_cols if col not in feature_values]
    if missing:
        raise ValueError(f"Missing required sensor features: {', '.join(missing[:6])}")

    row = []
    for col in feature_cols:
        try:
            val = float(feature_values[col])
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid numeric value for feature '{col}'.") from exc
        if np.isnan(val) or np.isinf(val):
            raise ValueError(f"Feature '{col}' must be a finite number.")
        row.append(val)

    X_df = pd.DataFrame([row], columns=feature_cols)
    X_scaled = scaler.transform(X_df) if scaler is not None else X_df.to_numpy()

    model = bundle["models"][selected_name]
    pred_idx = int(model.predict(X_scaled)[0])
    pred_label = str(label_encoder.inverse_transform([pred_idx])[0])

    probabilities = None
    confidence = None
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(X_scaled)[0]
        confidence = round(float(np.max(probs)), 4)
        probabilities = [
            {"label": str(cls), "score": round(float(p), 4)}
            for cls, p in zip(label_encoder.classes_, probs)
        ]
        probabilities.sort(key=lambda item: item["score"], reverse=True)

    return {
        "model_used": selected_name,
        "predicted_activity": pred_label,
        "confidence": confidence,
        "probabilities": probabilities,
    }


def predict_csv_dataframe(df: pd.DataFrame, model_name: str | None = None) -> pd.DataFrame:
    bundle = load_pipeline_bundle()
    feature_cols = bundle["feature_cols"]
    scaler = bundle["scaler"]
    label_encoder = bundle["label_encoder"]
    selected_name = model_name or bundle["best_model_name"]

    missing_cols = [c for c in feature_cols if c not in df.columns]
    if missing_cols:
        raise ValueError(
            f"Uploaded CSV is missing {len(missing_cols)} required feature columns: "
            f"{', '.join(missing_cols[:8])}"
        )

    X = df[feature_cols].apply(pd.to_numeric, errors="coerce")
    if X.isnull().any().any():
        bad_cols = X.columns[X.isnull().any()].tolist()
        raise ValueError(
            f"CSV contains missing or non-numeric values in columns: {', '.join(bad_cols[:6])}"
        )

    X_scaled = scaler.transform(X) if scaler is not None else X.to_numpy()
    model = bundle["models"][selected_name]

    preds = model.predict(X_scaled)
    labels = label_encoder.inverse_transform(preds)

    result = df.copy()
    result["Predicted_Activity"] = labels
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(X_scaled)
        result["Confidence"] = np.round(np.max(probs, axis=1) * 100, 2)
    return result
`,
  },
  {
    path: 'app.py',
    language: 'python',
    description: 'Flask web application connecting all 6 dashboard pages, training routes, and prediction API.',
    content: `import json
import os
import pandas as pd
from flask import Flask, render_template, request, redirect, url_for, flash
import config
from src.data_loading import load_har_dataset, get_dataset_overview
from src.data_wrangling import run_wrangling_pipeline
from src.feature_engineering import compute_correlation_matrix, generate_summary_statistics
from src.model_training import train_and_evaluate_all
from src.prediction import (
    load_pipeline_bundle,
    predict_single_sample,
    predict_csv_dataframe,
)

app = Flask(__name__)
app.secret_key = config.SECRET_KEY


def _load_metrics_safe():
    if os.path.exists(config.METRICS_JSON_PATH):
        with open(config.METRICS_JSON_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return None


@app.route("/")
def index():
    metrics = _load_metrics_safe()
    try:
        df = load_har_dataset(core_only=True)
        overview = get_dataset_overview(df)
    except FileNotFoundError as err:
        overview = None
        flash(str(err), "warning")

    return render_template("index.html", overview=overview, metrics=metrics)


@app.route("/dataset")
def dataset_page():
    try:
        df = load_har_dataset(core_only=True)
        overview = get_dataset_overview(df)
        preview = df.head(15).to_dict(orient="records")
        stats = generate_summary_statistics(df, overview["feature_columns"])
        corr = compute_correlation_matrix(df, overview["feature_columns"][:10])
    except FileNotFoundError as err:
        flash(str(err), "danger")
        return render_template("dataset.html", overview=None, preview=[], stats=[], corr=None)

    return render_template(
        "dataset.html",
        overview=overview,
        preview=preview,
        stats=stats,
        corr=corr.to_dict(),
    )


@app.route("/wrangling", methods=["GET", "POST"])
def wrangling_page():
    missing_strategy = request.form.get("missing_strategy", "median")
    outlier_strategy = request.form.get("outlier_strategy", "winsorize")
    scaling_strategy = request.form.get("scaling_strategy", "standard")
    selected = {
        "missing_strategy": missing_strategy,
        "outlier_strategy": outlier_strategy,
        "scaling_strategy": scaling_strategy,
    }
    try:
        pipeline = run_wrangling_pipeline(
            missing_strategy=missing_strategy,
            outlier_strategy=outlier_strategy,
            scaling_strategy=scaling_strategy,
            save_processed=(request.method == "POST"),
        )
        preview = pipeline["cleaned_df"].head(12).to_dict(orient="records")
        report = pipeline["report"]
    except FileNotFoundError as err:
        flash(str(err), "danger")
        return render_template("wrangling.html", report=None, preview=[], selected=selected)

    if request.method == "POST":
        flash("Data wrangling pipeline applied and saved to data/processed/har_cleaned.csv.", "success")

    return render_template(
        "wrangling.html",
        report=report,
        preview=preview,
        selected={
            "missing_strategy": missing_strategy,
            "outlier_strategy": outlier_strategy,
            "scaling_strategy": scaling_strategy,
        },
    )


@app.route("/models", methods=["GET", "POST"])
def models_page():
    if request.method == "POST":
        try:
            train_and_evaluate_all(
                missing_strategy=request.form.get("missing_strategy", "median"),
                outlier_strategy=request.form.get("outlier_strategy", "winsorize"),
                scaling_strategy=request.form.get("scaling_strategy", "standard"),
            )
            flash("All four models trained, evaluated, and best model saved via Joblib.", "success")
        except Exception as exc:
            flash(f"Training failed: {exc}", "danger")
        return redirect(url_for("models_page"))

    metrics = _load_metrics_safe()
    return render_template("models.html", metrics=metrics)


@app.route("/prediction", methods=["GET", "POST"])
def prediction_page():
    try:
        bundle = load_pipeline_bundle()
        feature_cols = bundle["feature_cols"]
        model_names = list(bundle["models"].keys())
        default_model = bundle["best_model_name"]
    except FileNotFoundError as err:
        flash(str(err), "warning")
        return render_template(
            "prediction.html",
            feature_cols=config.CORE_FEATURES,
            model_names=[],
            default_model=None,
            single_result=None,
            batch_rows=None,
        )

    single_result = None
    batch_rows = None

    if request.method == "POST":
        mode = request.form.get("mode", "manual")
        selected_model = request.form.get("model_name", default_model)

        try:
            if mode == "manual":
                values = {col: request.form.get(col) for col in feature_cols}
                single_result = predict_single_sample(values, model_name=selected_model)
            elif mode == "csv":
                uploaded = request.files.get("csv_file")
                if not uploaded or uploaded.filename == "":
                    raise ValueError("Please select a valid CSV file to upload.")
                df_upload = pd.read_csv(uploaded)
                out_df = predict_csv_dataframe(df_upload, model_name=selected_model)
                batch_rows = out_df.head(50).to_dict(orient="records")
                flash(f"Predicted {len(out_df)} records using {selected_model}.", "success")
        except Exception as exc:
            flash(str(exc), "danger")

    return render_template(
        "prediction.html",
        feature_cols=feature_cols,
        model_names=model_names,
        default_model=default_model,
        single_result=single_result,
        batch_rows=batch_rows,
    )


@app.route("/about")
def about_page():
    return render_template("about.html")


if __name__ == "__main__":
    app.run(host=config.FLASK_HOST, port=config.FLASK_PORT, debug=config.FLASK_DEBUG)
`,
  },
];
