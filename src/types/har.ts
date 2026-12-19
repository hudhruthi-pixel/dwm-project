export const ACTIVITY_LABELS = [
  'WALKING',
  'WALKING_UPSTAIRS',
  'WALKING_DOWNSTAIRS',
  'SITTING',
  'STANDING',
  'LAYING',
] as const;

export type ActivityLabel = (typeof ACTIVITY_LABELS)[number];

export interface FeatureMeta {
  name: string;
  label: string;
  sensor: 'Accelerometer' | 'Gyroscope' | 'Gravity' | 'Jerk';
  domain: 'Time' | 'Frequency';
  description: string;
  whyUseful: string;
}

export type CellValue = number | string | null;

export interface RawDataset {
  name: string;
  sourceType: 'sample' | 'uploaded';
  description: string;
  columns: string[];
  featureColumns: string[];
  targetColumn: string;
  subjectColumn: string | null;
  rows: Record<string, CellValue>[];
}

export interface ColumnStats {
  column: string;
  dtype: 'float64' | 'int64' | 'object';
  count: number;
  missing: number;
  unique: number;
  mean?: number;
  std?: number;
  min?: number;
  q25?: number;
  median?: number;
  q75?: number;
  max?: number;
  outliers?: number;
  lowerFence?: number;
  upperFence?: number;
}

export type MissingStrategy = 'median' | 'mean' | 'drop';
export type OutlierStrategy = 'keep' | 'winsorize' | 'drop';
export type ScalingStrategy = 'standard' | 'minmax' | 'none';

export interface WranglingConfig {
  missingStrategy: MissingStrategy;
  removeDuplicates: boolean;
  dropSubjectColumn: boolean;
  outlierStrategy: OutlierStrategy;
  scalingStrategy: ScalingStrategy;
  testSize: number; // e.g., 0.2, 0.25, 0.3
  randomState: number;
}

export interface ScalerParams {
  strategy: ScalingStrategy;
  featureNames: string[];
  means: number[];
  stds: number[];
  mins: number[];
  maxs: number[];
}

export interface WranglingReport {
  rawRows: number;
  rawCols: number;
  rawMissing: number;
  rawDuplicates: number;
  rawOutliers: number;
  rowsAfterMissing: number;
  rowsAfterDuplicates: number;
  rowsAfterOutliers: number;
  finalRows: number;
  finalCols: number;
  removedMissingRows: number;
  imputedMissingCells: number;
  removedDuplicateRows: number;
  affectedOutlierValues: number;
  removedOutlierRows: number;
  droppedColumns: string[];
  labelMapping: Record<string, number>;
  inverseLabelMapping: Record<number, string>;
  outlierCountsByFeature: Record<string, number>;
  scalerParams: ScalerParams;
  trainSize: number;
  testSize: number;
  trainClassCounts: Record<string, number>;
  testClassCounts: Record<string, number>;
  trainSampleStats: { feature: string; mean: number; std: number; min: number; max: number }[];
  processedPreview: Record<string, number | string>[];
}

export interface PreparedSplit {
  featureNames: string[];
  classNames: string[];
  labelMapping: Record<string, number>;
  inverseLabelMapping: Record<number, string>;
  scalerParams: ScalerParams;
  XTrain: number[][];
  yTrain: number[];
  XTest: number[][];
  yTest: number[];
  XAllCleanScaled: number[][];
  yAllClean: number[];
  report: WranglingReport;
  classFeatureMeansRaw: Record<string, Record<string, number>>;
}

export type ModelId = 'decision_tree' | 'random_forest' | 'svm' | 'knn';

export interface ModelHyperparams {
  dtMaxDepth: number;
  rfTrees: number;
  rfMaxDepth: number;
  svmC: number;
  svmEpochs: number;
  knnK: number;
}

export interface ClassReportRow {
  className: string;
  precision: number;
  recall: number;
  f1Score: number;
  support: number;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
}

export interface TrainedModelResult {
  id: ModelId;
  name: string;
  shortName: string;
  accuracy: number;
  precisionMacro: number;
  recallMacro: number;
  f1Macro: number;
  trainTimeMs: number;
  confusionMatrix: number[][];
  classificationReport: ClassReportRow[];
  featureImportances: FeatureImportanceItem[];
  importanceMethod: string;
  hyperparamsSummary: string;
  predictSingle: (scaledFeatures: number[]) => {
    predictedIndex: number;
    predictedLabel: string;
    probabilities: number[];
    confidence: number;
    confidenceType: 'Probability' | 'Tree Vote Ratio' | 'Softmax Margin' | 'Inverse-Distance Weight';
  };
  serialize: () => Record<string, unknown>;
}

export interface PredictionOutput {
  predictedLabel: string;
  confidence: number;
  confidenceType: string;
  probabilities: { label: string; score: number }[];
}
