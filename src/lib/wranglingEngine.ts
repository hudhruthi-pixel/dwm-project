import {
  CellValue,
  ColumnStats,
  PreparedSplit,
  RawDataset,
  ScalerParams,
  WranglingConfig,
  WranglingReport,
} from '../types/har';
import { createSeededRandom } from './sampleDataset';

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeColumnStats(dataset: RawDataset): ColumnStats[] {
  return dataset.columns.map((col) => {
    const rawVals = dataset.rows.map((r) => r[col]);
    const nonNull = rawVals.filter((v) => v !== null && v !== undefined && v !== '');
    const missing = rawVals.length - nonNull.length;
    const uniqueSet = new Set(nonNull.map((v) => String(v)));

    const numericVals = nonNull.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const isNumeric = nonNull.length > 0 && numericVals.length / nonNull.length >= 0.85;

    if (!isNumeric) {
      return {
        column: col,
        dtype: 'object',
        count: nonNull.length,
        missing,
        unique: uniqueSet.size,
      };
    }

    const sorted = [...numericVals].sort((a, b) => a - b);
    const n = sorted.length;
    const mean = sorted.reduce((acc, v) => acc + v, 0) / n;
    const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / Math.max(1, n - 1);
    const std = Math.sqrt(variance);
    const q25 = quantile(sorted, 0.25);
    const median = quantile(sorted, 0.5);
    const q75 = quantile(sorted, 0.75);
    const iqr = q75 - q25;
    const lowerFence = q25 - 1.5 * iqr;
    const upperFence = q75 + 1.5 * iqr;
    const outliers = sorted.filter((v) => v < lowerFence || v > upperFence).length;
    const allInt = numericVals.every((v) => Number.isInteger(v));

    return {
      column: col,
      dtype: allInt ? 'int64' : 'float64',
      count: n,
      missing,
      unique: uniqueSet.size,
      mean: Number(mean.toFixed(4)),
      std: Number(std.toFixed(4)),
      min: Number(sorted[0].toFixed(4)),
      q25: Number(q25.toFixed(4)),
      median: Number(median.toFixed(4)),
      q75: Number(q75.toFixed(4)),
      max: Number(sorted[n - 1].toFixed(4)),
      outliers,
      lowerFence: Number(lowerFence.toFixed(4)),
      upperFence: Number(upperFence.toFixed(4)),
    };
  });
}

export function countDuplicateRows(rows: Record<string, CellValue>[], columns: string[]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of rows) {
    const key = columns.map((c) => String(row[c] ?? '__NULL__')).join('|');
    if (seen.has(key)) {
      duplicates++;
    } else {
      seen.add(key);
    }
  }
  return duplicates;
}

export function computeCorrelationMatrix(
  dataset: RawDataset,
  featureSubset: string[]
): { features: string[]; matrix: number[][] } {
  const nFeat = featureSubset.length;
  const cols: number[][] = featureSubset.map((f) =>
    dataset.rows.map((r) => (typeof r[f] === 'number' ? (r[f] as number) : NaN))
  );

  const matrix: number[][] = Array.from({ length: nFeat }, () => Array(nFeat).fill(0));

  for (let i = 0; i < nFeat; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < nFeat; j++) {
      let sx = 0,
        sy = 0,
        sxx = 0,
        syy = 0,
        sxy = 0,
        cnt = 0;
      for (let r = 0; r < dataset.rows.length; r++) {
        const x = cols[i][r];
        const y = cols[j][r];
        if (Number.isFinite(x) && Number.isFinite(y)) {
          sx += x;
          sy += y;
          sxx += x * x;
          syy += y * y;
          sxy += x * y;
          cnt++;
        }
      }
      const num = cnt * sxy - sx * sy;
      const den = Math.sqrt((cnt * sxx - sx * sx) * (cnt * syy - sy * sy));
      const corr = den > 1e-12 ? num / den : 0;
      const rounded = Number(corr.toFixed(3));
      matrix[i][j] = rounded;
      matrix[j][i] = rounded;
    }
  }

  return { features: featureSubset, matrix };
}

export function computeHistogram(
  dataset: RawDataset,
  feature: string,
  bins = 18
): { binLabel: string; count: number; start: number; end: number }[] {
  const vals = dataset.rows
    .map((r) => r[feature])
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (vals.length === 0) return [];

  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const width = span / bins;
  const counts = Array(bins).fill(0);

  for (const v of vals) {
    let idx = Math.floor((v - min) / width);
    if (idx >= bins) idx = bins - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }

  return counts.map((count, i) => {
    const start = min + i * width;
    const end = start + width;
    return {
      binLabel: `${start.toFixed(2)}`,
      count,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
    };
  });
}

export function applyScaler(row: number[], scaler: ScalerParams): number[] {
  if (scaler.strategy === 'none') return [...row];
  if (scaler.strategy === 'standard') {
    return row.map((v, i) => {
      const std = scaler.stds[i] > 1e-8 ? scaler.stds[i] : 1;
      return (v - scaler.means[i]) / std;
    });
  }
  // minmax
  return row.map((v, i) => {
    const range = scaler.maxs[i] - scaler.mins[i];
    return range > 1e-8 ? (v - scaler.mins[i]) / range : 0;
  });
}

export function runWranglingPipeline(
  dataset: RawDataset,
  config: WranglingConfig
): PreparedSplit {
  const features = dataset.featureColumns;
  const target = dataset.targetColumn;
  const droppedColumns: string[] = [];
  if (config.dropSubjectColumn && dataset.subjectColumn) {
    droppedColumns.push(dataset.subjectColumn);
  }

  // Raw metrics
  const rawRows = dataset.rows.length;
  const rawCols = dataset.columns.length;
  let rawMissing = 0;
  for (const r of dataset.rows) {
    for (const c of dataset.columns) {
      if (r[c] === null || r[c] === undefined || r[c] === '') rawMissing++;
    }
  }
  const rawDuplicates = countDuplicateRows(dataset.rows, dataset.columns);

  // Compute raw IQR fences per feature
  const rawStats = computeColumnStats(dataset);
  const statsMap = new Map(rawStats.map((s) => [s.column, s]));
  const outlierCountsByFeature: Record<string, number> = {};
  let rawOutliers = 0;
  for (const f of features) {
    const c = statsMap.get(f)?.outliers ?? 0;
    outlierCountsByFeature[f] = c;
    rawOutliers += c;
  }

  // Stage 1: Clean missing target values first
  let workingRows = dataset.rows
    .filter((r) => r[target] !== null && r[target] !== undefined && String(r[target]).trim() !== '')
    .map((r) => ({ ...r }));

  // Stage 2: Missing values in sensor features
  let removedMissingRows = 0;
  let imputedMissingCells = 0;

  if (config.missingStrategy === 'drop') {
    const before = workingRows.length;
    workingRows = workingRows.filter((r) =>
      features.every((f) => typeof r[f] === 'number' && Number.isFinite(r[f] as number))
    );
    removedMissingRows = before - workingRows.length;
  } else {
    // Impute using median or mean
    const fillValues: Record<string, number> = {};
    for (const f of features) {
      const s = statsMap.get(f);
      fillValues[f] = config.missingStrategy === 'median' ? s?.median ?? 0 : s?.mean ?? 0;
    }
    for (const r of workingRows) {
      for (const f of features) {
        if (typeof r[f] !== 'number' || !Number.isFinite(r[f] as number)) {
          r[f] = Number(fillValues[f].toFixed(5));
          imputedMissingCells++;
        }
      }
    }
  }
  const rowsAfterMissing = workingRows.length;

  // Stage 3: Duplicate removal
  let removedDuplicateRows = 0;
  if (config.removeDuplicates) {
    const dedupCols = [...features, target];
    const seen = new Set<string>();
    const deduped: Record<string, CellValue>[] = [];
    for (const r of workingRows) {
      const key = dedupCols.map((c) => String(r[c])).join('|');
      if (seen.has(key)) {
        removedDuplicateRows++;
      } else {
        seen.add(key);
        deduped.push(r);
      }
    }
    workingRows = deduped;
  }
  const rowsAfterDuplicates = workingRows.length;

  // Stage 4: Outlier handling using IQR fences computed per feature
  let affectedOutlierValues = 0;
  let removedOutlierRows = 0;

  const fences: Record<string, { lo: number; hi: number }> = {};
  for (const f of features) {
    const vals = workingRows
      .map((r) => Number(r[f]))
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);
    const q1 = quantile(vals, 0.25);
    const q3 = quantile(vals, 0.75);
    const iqr = q3 - q1;
    fences[f] = { lo: q1 - 1.5 * iqr, hi: q3 + 1.5 * iqr };
  }

  if (config.outlierStrategy === 'winsorize') {
    for (const r of workingRows) {
      for (const f of features) {
        const val = Number(r[f]);
        const { lo, hi } = fences[f];
        if (val < lo) {
          r[f] = Number(lo.toFixed(5));
          affectedOutlierValues++;
        } else if (val > hi) {
          r[f] = Number(hi.toFixed(5));
          affectedOutlierValues++;
        }
      }
    }
  } else if (config.outlierStrategy === 'drop') {
    const before = workingRows.length;
    workingRows = workingRows.filter((r) =>
      features.every((f) => {
        const val = Number(r[f]);
        const { lo, hi } = fences[f];
        return val >= lo && val <= hi;
      })
    );
    removedOutlierRows = before - workingRows.length;
  }
  const rowsAfterOutliers = workingRows.length;

  // Compute raw class feature means (for quick realistic manual prediction presets)
  const classFeatureMeansRaw: Record<string, Record<string, number>> = {};
  const classBuckets: Record<string, Record<string, CellValue>[]> = {};
  for (const r of workingRows) {
    const lbl = String(r[target]);
    if (!classBuckets[lbl]) classBuckets[lbl] = [];
    classBuckets[lbl].push(r);
  }
  for (const [lbl, bucket] of Object.entries(classBuckets)) {
    const means: Record<string, number> = {};
    for (const f of features) {
      const sum = bucket.reduce((acc, row) => acc + Number(row[f]), 0);
      means[f] = Number((sum / Math.max(1, bucket.length)).toFixed(4));
    }
    classFeatureMeansRaw[lbl] = means;
  }

  // Stage 5: Label encoding (deterministic order preferring canonical UCI order)
  const canonicalOrder = [
    'WALKING',
    'WALKING_UPSTAIRS',
    'WALKING_DOWNSTAIRS',
    'SITTING',
    'STANDING',
    'LAYING',
  ];
  const presentClasses = Object.keys(classBuckets);
  const classNames = presentClasses.sort((a, b) => {
    const ia = canonicalOrder.indexOf(a);
    const ib = canonicalOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  const labelMapping: Record<string, number> = {};
  const inverseLabelMapping: Record<number, string> = {};
  classNames.forEach((name, idx) => {
    labelMapping[name] = idx;
    inverseLabelMapping[idx] = name;
  });

  // Stage 6: Stratified Train / Test Split (seeded, reproducible)
  const rand = createSeededRandom(config.randomState);
  const trainRaw: { x: number[]; y: number; label: string }[] = [];
  const testRaw: { x: number[]; y: number; label: string }[] = [];

  for (const cls of classNames) {
    const items = classBuckets[cls].map((r) => ({
      x: features.map((f) => Number(r[f])),
      y: labelMapping[cls],
      label: cls,
    }));
    // Fisher-Yates shuffle
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    const testCount = Math.max(1, Math.round(items.length * config.testSize));
    testRaw.push(...items.slice(0, testCount));
    trainRaw.push(...items.slice(testCount));
  }

  // Shuffle combined train & test sets
  for (let i = trainRaw.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [trainRaw[i], trainRaw[j]] = [trainRaw[j], trainRaw[i]];
  }
  for (let i = testRaw.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [testRaw[i], testRaw[j]] = [testRaw[j], testRaw[i]];
  }

  // Stage 7: Fit Feature Scaler STRICTLY on Training Set ONLY (prevents data leakage!)
  const nFeat = features.length;
  const nTrain = trainRaw.length;
  const means = Array(nFeat).fill(0);
  const stds = Array(nFeat).fill(1);
  const mins = Array(nFeat).fill(Infinity);
  const maxs = Array(nFeat).fill(-Infinity);

  for (let j = 0; j < nFeat; j++) {
    let sum = 0;
    for (let i = 0; i < nTrain; i++) {
      const v = trainRaw[i].x[j];
      sum += v;
      if (v < mins[j]) mins[j] = v;
      if (v > maxs[j]) maxs[j] = v;
    }
    means[j] = sum / Math.max(1, nTrain);
    let varSum = 0;
    for (let i = 0; i < nTrain; i++) {
      varSum += (trainRaw[i].x[j] - means[j]) ** 2;
    }
    stds[j] = Math.sqrt(varSum / Math.max(1, nTrain));
  }

  const scalerParams: ScalerParams = {
    strategy: config.scalingStrategy,
    featureNames: features,
    means,
    stds,
    mins,
    maxs,
  };

  const XTrain = trainRaw.map((item) => applyScaler(item.x, scalerParams));
  const yTrain = trainRaw.map((item) => item.y);
  const XTest = testRaw.map((item) => applyScaler(item.x, scalerParams));
  const yTest = testRaw.map((item) => item.y);

  const XAllCleanScaled = workingRows.map((r) =>
    applyScaler(
      features.map((f) => Number(r[f])),
      scalerParams
    )
  );
  const yAllClean = workingRows.map((r) => labelMapping[String(r[target])]);

  // Verification stats of scaled training features (mean ~0, std ~1 for StandardScaler)
  const trainSampleStats = features.slice(0, 8).map((feature, j) => {
    const col = XTrain.map((r) => r[j]);
    const m = col.reduce((a, b) => a + b, 0) / Math.max(1, col.length);
    const v = col.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, col.length);
    return {
      feature,
      mean: Number(m.toFixed(4)),
      std: Number(Math.sqrt(v).toFixed(4)),
      min: Number(Math.min(...col).toFixed(3)),
      max: Number(Math.max(...col).toFixed(3)),
    };
  });

  const trainClassCounts: Record<string, number> = {};
  const testClassCounts: Record<string, number> = {};
  for (const c of classNames) {
    trainClassCounts[c] = 0;
    testClassCounts[c] = 0;
  }
  trainRaw.forEach((it) => trainClassCounts[it.label]++);
  testRaw.forEach((it) => testClassCounts[it.label]++);

  const processedPreview = XTrain.slice(0, 10).map((vec, i) => {
    const row: Record<string, number | string> = {};
    features.forEach((f, j) => {
      row[f] = Number(vec[j].toFixed(3));
    });
    row['Activity_Encoded'] = yTrain[i];
    row['Activity'] = inverseLabelMapping[yTrain[i]];
    return row;
  });

  const report: WranglingReport = {
    rawRows,
    rawCols,
    rawMissing,
    rawDuplicates,
    rawOutliers,
    rowsAfterMissing,
    rowsAfterDuplicates,
    rowsAfterOutliers,
    finalRows: workingRows.length,
    finalCols: features.length + 1,
    removedMissingRows,
    imputedMissingCells,
    removedDuplicateRows,
    affectedOutlierValues,
    removedOutlierRows,
    droppedColumns,
    labelMapping,
    inverseLabelMapping,
    outlierCountsByFeature,
    scalerParams,
    trainSize: XTrain.length,
    testSize: XTest.length,
    trainClassCounts,
    testClassCounts,
    trainSampleStats,
    processedPreview,
  };

  return {
    featureNames: features,
    classNames,
    labelMapping,
    inverseLabelMapping,
    scalerParams,
    XTrain,
    yTrain,
    XTest,
    yTest,
    XAllCleanScaled,
    yAllClean,
    report,
    classFeatureMeansRaw,
  };
}
