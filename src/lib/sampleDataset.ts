import { ACTIVITY_LABELS, FeatureMeta, RawDataset, CellValue } from '../types/har';

export const CORE_FEATURES: FeatureMeta[] = [
  {
    name: 'tBodyAcc-mean()-X',
    label: 'Body Acc Mean X',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Mean horizontal (lateral) linear body acceleration in g-units.',
    whyUseful: 'Captures side-to-side sway patterns during walking and stair climbing.',
  },
  {
    name: 'tBodyAcc-std()-X',
    label: 'Body Acc Std X',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Standard deviation of body acceleration along the X-axis.',
    whyUseful: 'Strongly separates dynamic locomotion (high variance) from static postures (near zero).',
  },
  {
    name: 'tBodyAcc-std()-Y',
    label: 'Body Acc Std Y',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Standard deviation of body acceleration along the vertical Y-axis.',
    whyUseful: 'Reflects vertical bounce intensity; highest in walking downstairs.',
  },
  {
    name: 'tBodyAcc-std()-Z',
    label: 'Body Acc Std Z',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Standard deviation of forward-backward body acceleration.',
    whyUseful: 'Measures stride propulsion variability across flat vs. inclined surfaces.',
  },
  {
    name: 'tBodyAcc-energy()-X',
    label: 'Body Acc Energy X',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Normalized sum of squared X-axis acceleration samples.',
    whyUseful: 'Amplifies strong rhythmic foot-impact bursts during dynamic motion.',
  },
  {
    name: 'tGravityAcc-mean()-X',
    label: 'Gravity Acc Mean X',
    sensor: 'Gravity',
    domain: 'Time',
    description: 'Low-pass filtered gravitational acceleration component on X-axis.',
    whyUseful: 'Distinguishes upright posture (sitting/standing) from horizontal posture (laying).',
  },
  {
    name: 'tGravityAcc-mean()-Y',
    label: 'Gravity Acc Mean Y',
    sensor: 'Gravity',
    domain: 'Time',
    description: 'Low-pass filtered gravitational acceleration component on Y-axis.',
    whyUseful: 'Key discriminator for LAYING where phone orientation rotates sharply relative to Earth gravity.',
  },
  {
    name: 'tGravityAcc-mean()-Z',
    label: 'Gravity Acc Mean Z',
    sensor: 'Gravity',
    domain: 'Time',
    description: 'Low-pass filtered gravitational acceleration component on Z-axis.',
    whyUseful: 'Separates subtle torso tilt differences between sitting and standing.',
  },
  {
    name: 'tBodyAccJerk-std()-X',
    label: 'Body Acc Jerk Std X',
    sensor: 'Jerk',
    domain: 'Time',
    description: 'Standard deviation of time derivative of body acceleration (X-axis).',
    whyUseful: 'Captures sudden heel-strike shocks characteristic of walking downstairs.',
  },
  {
    name: 'tBodyAccMag-mean()',
    label: 'Body Acc Mag Mean',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Mean Euclidean magnitude of 3-axis body acceleration.',
    whyUseful: 'Orientation-independent measure of overall physical activity intensity.',
  },
  {
    name: 'tBodyAccMag-std()',
    label: 'Body Acc Mag Std',
    sensor: 'Accelerometer',
    domain: 'Time',
    description: 'Standard deviation of overall 3-axis body acceleration magnitude.',
    whyUseful: 'Consistently ranks among top Gini importance features across HAR benchmarks.',
  },
  {
    name: 'tBodyGyro-std()-X',
    label: 'Body Gyro Std X',
    sensor: 'Gyroscope',
    domain: 'Time',
    description: 'Standard deviation of angular velocity around the pitch axis.',
    whyUseful: 'Measures leg/hip swing speed when climbing vs. descending stairs.',
  },
  {
    name: 'tBodyGyro-std()-Y',
    label: 'Body Gyro Std Y',
    sensor: 'Gyroscope',
    domain: 'Time',
    description: 'Standard deviation of angular velocity around the roll axis.',
    whyUseful: 'Highlights lateral rotational stability during turns and stair steps.',
  },
  {
    name: 'tBodyGyro-std()-Z',
    label: 'Body Gyro Std Z',
    sensor: 'Gyroscope',
    domain: 'Time',
    description: 'Standard deviation of angular velocity around the yaw axis.',
    whyUseful: 'Captures twisting motion that separates active locomotion from stillness.',
  },
  {
    name: 'tBodyGyroJerk-std()-X',
    label: 'Body Gyro Jerk Std X',
    sensor: 'Jerk',
    domain: 'Time',
    description: 'Standard deviation of angular acceleration rate on X-axis.',
    whyUseful: 'Detects rapid posture transitions and dynamic gait reversals.',
  },
  {
    name: 'fBodyAcc-mean()-X',
    label: 'FFT Body Acc Mean X',
    sensor: 'Accelerometer',
    domain: 'Frequency',
    description: 'Mean FFT frequency-domain component of X-axis body acceleration.',
    whyUseful: 'Isolates periodic step frequency (1.5–2.5 Hz) from non-periodic noise.',
  },
  {
    name: 'fBodyAcc-entropy()-X',
    label: 'FFT Body Acc Entropy X',
    sensor: 'Accelerometer',
    domain: 'Frequency',
    description: 'Spectral entropy of X-axis acceleration frequency distribution.',
    whyUseful: 'Measures signal complexity; lowest during stationary activities.',
  },
  {
    name: 'fBodyAccMag-max()',
    label: 'FFT Body Acc Mag Max',
    sensor: 'Accelerometer',
    domain: 'Frequency',
    description: 'Peak spectral magnitude across the 3-axis acceleration FFT.',
    whyUseful: 'Pinpoints dominant stride harmonic strength for separating gait classes.',
  },
];

// Seeded Mulberry32 PRNG for fully reproducible sample generation
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number, mean: number, std: number): number {
  const u1 = Math.max(rand(), 1e-7);
  const u2 = rand();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Physically modeled [mean, std] profiles based on published UCI HAR normalized ranges [-1, 1]
const CLASS_PROFILES: Record<string, [number, number][]> = {
  WALKING: [
    [0.275, 0.045], [-0.22, 0.14], [-0.14, 0.16], [-0.25, 0.15], [-0.62, 0.16],
    [0.92, 0.05], [-0.18, 0.09], [-0.02, 0.08], [-0.18, 0.16], [-0.21, 0.15],
    [-0.24, 0.16], [-0.26, 0.15], [-0.18, 0.14], [-0.22, 0.16], [-0.30, 0.17],
    [-0.28, 0.15], [0.42, 0.16], [-0.18, 0.17],
  ],
  WALKING_UPSTAIRS: [
    [0.268, 0.055], [-0.16, 0.17], [0.02, 0.19], [-0.14, 0.18], [-0.55, 0.18],
    [0.88, 0.06], [-0.28, 0.11], [-0.08, 0.10], [-0.24, 0.18], [-0.08, 0.16],
    [-0.12, 0.17], [-0.12, 0.16], [-0.06, 0.15], [-0.15, 0.17], [-0.22, 0.18],
    [-0.16, 0.16], [0.54, 0.15], [-0.05, 0.18],
  ],
  WALKING_DOWNSTAIRS: [
    [0.289, 0.062], [0.08, 0.21], [0.09, 0.20], [-0.08, 0.19], [-0.28, 0.24],
    [0.93, 0.05], [-0.12, 0.09], [0.03, 0.09], [0.06, 0.22], [0.12, 0.19],
    [0.09, 0.20], [-0.18, 0.18], [-0.09, 0.17], [-0.11, 0.18], [-0.14, 0.19],
    [0.08, 0.21], [0.64, 0.16], [0.16, 0.21],
  ],
  SITTING: [
    [0.273, 0.022], [-0.97, 0.03], [-0.95, 0.04], [-0.96, 0.04], [-0.99, 0.01],
    [0.84, 0.09], [0.18, 0.14], [0.22, 0.13], [-0.98, 0.03], [-0.97, 0.03],
    [-0.96, 0.03], [-0.96, 0.04], [-0.95, 0.04], [-0.97, 0.03], [-0.98, 0.03],
    [-0.97, 0.03], [-0.58, 0.18], [-0.96, 0.04],
  ],
  STANDING: [
    [0.278, 0.018], [-0.98, 0.025], [-0.97, 0.03], [-0.98, 0.03], [-0.995, 0.01],
    [0.94, 0.04], [-0.16, 0.09], [-0.04, 0.09], [-0.99, 0.02], [-0.98, 0.025],
    [-0.98, 0.025], [-0.98, 0.03], [-0.97, 0.03], [-0.98, 0.025], [-0.99, 0.02],
    [-0.98, 0.025], [-0.66, 0.16], [-0.97, 0.03],
  ],
  LAYING: [
    [0.268, 0.035], [-0.96, 0.04], [-0.95, 0.05], [-0.96, 0.04], [-0.99, 0.015],
    [-0.18, 0.24], [0.64, 0.21], [0.46, 0.22], [-0.97, 0.04], [-0.96, 0.04],
    [-0.96, 0.04], [-0.95, 0.05], [-0.94, 0.05], [-0.96, 0.04], [-0.97, 0.04],
    [-0.96, 0.04], [-0.62, 0.19], [-0.95, 0.05],
  ],
};

// Realistic class balance mirroring UCI HAR proportions (total 1,200 rows)
const CLASS_COUNTS: Record<string, number> = {
  WALKING: 210,
  WALKING_UPSTAIRS: 192,
  WALKING_DOWNSTAIRS: 174,
  SITTING: 204,
  STANDING: 216,
  LAYING: 204,
};

export function generateUciSchemaSampleDataset(seed = 42): RawDataset {
  const rand = createSeededRandom(seed);
  const featureNames = CORE_FEATURES.map((f) => f.name);
  const columns = ['subject', ...featureNames, 'Activity'];
  const rows: Record<string, CellValue>[] = [];

  for (const activity of ACTIVITY_LABELS) {
    const count = CLASS_COUNTS[activity];
    const profile = CLASS_PROFILES[activity];

    for (let i = 0; i < count; i++) {
      const subject = Math.floor(rand() * 30) + 1;
      const row: Record<string, CellValue> = { subject };

      // Add subtle subject-specific drift for realism
      const subjectBias = ((subject % 7) - 3) * 0.012;

      for (let f = 0; f < featureNames.length; f++) {
        const [mean, std] = profile[f];
        let val = gaussian(rand, mean + subjectBias * (f < 8 ? 1 : 0.6), std);
        val = clamp(val, -1, 1);
        row[featureNames[f]] = Number(val.toFixed(5));
      }

      row['Activity'] = activity;
      rows.push(row);
    }
  }

  // Deterministically shuffle rows
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }

  // Inject realistic data quality defects so the Data Wrangling pipeline demonstrates real cleaning:
  // 1) 18 exact duplicate records
  for (let d = 0; d < 18; d++) {
    const srcIdx = Math.floor(rand() * rows.length);
    rows.push({ ...rows[srcIdx] });
  }

  // 2) 26 missing sensor values (NaN / null) across features
  for (let m = 0; m < 26; m++) {
    const rIdx = Math.floor(rand() * (rows.length - 18));
    const fName = featureNames[Math.floor(rand() * featureNames.length)];
    rows[rIdx][fName] = null;
  }

  // 3) 14 transient sensor spike outliers (slightly beyond physical range)
  for (let o = 0; o < 14; o++) {
    const rIdx = Math.floor(rand() * (rows.length - 18));
    const fName = featureNames[Math.floor(rand() * featureNames.length)];
    if (rows[rIdx][fName] !== null) {
      const sign = rand() > 0.5 ? 1 : -1;
      rows[rIdx][fName] = Number((sign * (1.35 + rand() * 0.45)).toFixed(5));
    }
  }

  return {
    name: 'UCI-Schema Sample Dataset (Offline Demo)',
    sourceType: 'sample',
    description:
      'Structured offline sample dataset following the UCI HAR feature naming and physical sensor distributions across 30 subjects, 18 core accelerometer/gyroscope features, and 6 activities. Includes injected missing values, duplicate rows, and sensor spike outliers so the Data Wrangling pipeline runs real cleaning operations. Upload the official UCI HAR CSV anytime on the Dataset page.',
    columns,
    featureColumns: featureNames,
    targetColumn: 'Activity',
    subjectColumn: 'subject',
    rows,
  };
}
