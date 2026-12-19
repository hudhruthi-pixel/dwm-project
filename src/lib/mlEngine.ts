import {
  ClassReportRow,
  FeatureImportanceItem,
  ModelHyperparams,
  ModelId,
  PreparedSplit,
  TrainedModelResult,
} from '../types/har';
import { createSeededRandom } from './sampleDataset';

interface TreeNode {
  isLeaf: boolean;
  classCounts: number[];
  total: number;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function giniFromCounts(counts: number[], total: number): number {
  if (total === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < counts.length; i++) {
    const p = counts[i] / total;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function buildCartTree(
  X: number[][],
  y: number[],
  indices: number[],
  numClasses: number,
  maxDepth: number,
  minSamplesSplit: number,
  featureSubsetSize: number,
  rand: () => number,
  importances: number[],
  totalRootSamples: number,
  depth = 0
): TreeNode {
  const n = indices.length;
  const counts = Array(numClasses).fill(0);
  for (let i = 0; i < n; i++) {
    counts[y[indices[i]]]++;
  }
  const parentGini = giniFromCounts(counts, n);

  if (depth >= maxDepth || n < minSamplesSplit || parentGini < 1e-6) {
    return { isLeaf: true, classCounts: counts, total: n };
  }

  const numFeatures = X[0].length;
  // Select feature indices (all features for Decision Tree, random sqrt(p) for Random Forest)
  const featCandidates: number[] = [];
  if (featureSubsetSize >= numFeatures) {
    for (let f = 0; f < numFeatures; f++) featCandidates.push(f);
  } else {
    const pool = Array.from({ length: numFeatures }, (_, i) => i);
    for (let i = 0; i < featureSubsetSize; i++) {
      const pick = i + Math.floor(rand() * (pool.length - i));
      [pool[i], pool[pick]] = [pool[pick], pool[i]];
      featCandidates.push(pool[i]);
    }
  }

  let bestGain = 1e-7;
  let bestFeature = -1;
  let bestThreshold = 0;

  for (const f of featCandidates) {
    // Collect values along feature f
    const pairs = indices.map((idx) => ({ val: X[idx][f], cls: y[idx] }));
    pairs.sort((a, b) => a.val - b.val);

    const leftCounts = Array(numClasses).fill(0);
    const rightCounts = [...counts];

    // Step across unique thresholds (cap candidate checks when n is large for snappy UI)
    const stride = pairs.length > 160 ? Math.floor(pairs.length / 80) : 1;
    for (let i = 0; i < pairs.length - 1; i++) {
      const cls = pairs[i].cls;
      leftCounts[cls]++;
      rightCounts[cls]--;

      if (i % stride !== 0 && i !== pairs.length - 2) continue;
      if (Math.abs(pairs[i + 1].val - pairs[i].val) < 1e-9) continue;

      const leftN = i + 1;
      const rightN = n - leftN;
      if (leftN < 2 || rightN < 2) continue;

      const leftGini = giniFromCounts(leftCounts, leftN);
      const rightGini = giniFromCounts(rightCounts, rightN);
      const weightedGini = (leftN / n) * leftGini + (rightN / n) * rightGini;
      const gain = parentGini - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = (pairs[i].val + pairs[i + 1].val) * 0.5;
      }
    }
  }

  if (bestFeature === -1) {
    return { isLeaf: true, classCounts: counts, total: n };
  }

  // Accumulate weighted Gini impurity decrease for feature importance
  importances[bestFeature] += (n / totalRootSamples) * bestGain;

  const leftIdx: number[] = [];
  const rightIdx: number[] = [];
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    if (X[idx][bestFeature] <= bestThreshold) {
      leftIdx.push(idx);
    } else {
      rightIdx.push(idx);
    }
  }

  if (leftIdx.length === 0 || rightIdx.length === 0) {
    return { isLeaf: true, classCounts: counts, total: n };
  }

  return {
    isLeaf: false,
    classCounts: counts,
    total: n,
    featureIndex: bestFeature,
    threshold: bestThreshold,
    left: buildCartTree(
      X,
      y,
      leftIdx,
      numClasses,
      maxDepth,
      minSamplesSplit,
      featureSubsetSize,
      rand,
      importances,
      totalRootSamples,
      depth + 1
    ),
    right: buildCartTree(
      X,
      y,
      rightIdx,
      numClasses,
      maxDepth,
      minSamplesSplit,
      featureSubsetSize,
      rand,
      importances,
      totalRootSamples,
      depth + 1
    ),
  };
}

function predictTreeProbs(node: TreeNode, x: number[], numClasses: number): number[] {
  let curr: TreeNode = node;
  while (!curr.isLeaf && curr.featureIndex !== undefined && curr.threshold !== undefined) {
    curr = x[curr.featureIndex] <= curr.threshold ? curr.left! : curr.right!;
  }
  const denom = Math.max(1, curr.total);
  return curr.classCounts.map((c) => c / denom);
}

function normalizeImportances(raw: number[], featureNames: string[]): FeatureImportanceItem[] {
  const sum = raw.reduce((a, b) => a + b, 0);
  const items = featureNames.map((feature, i) => ({
    feature,
    importance: sum > 1e-12 ? Number((raw[i] / sum).toFixed(4)) : Number((1 / featureNames.length).toFixed(4)),
  }));
  return items.sort((a, b) => b.importance - a.importance);
}

function evaluatePredictions(
  yTrue: number[],
  yPred: number[],
  classNames: string[]
): {
  accuracy: number;
  precisionMacro: number;
  recallMacro: number;
  f1Macro: number;
  confusionMatrix: number[][];
  classificationReport: ClassReportRow[];
} {
  const k = classNames.length;
  const cm: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  let correct = 0;

  for (let i = 0; i < yTrue.length; i++) {
    cm[yTrue[i]][yPred[i]]++;
    if (yTrue[i] === yPred[i]) correct++;
  }

  const accuracy = yTrue.length > 0 ? correct / yTrue.length : 0;
  const report: ClassReportRow[] = [];

  for (let c = 0; c < k; c++) {
    const tp = cm[c][c];
    let fp = 0;
    let fn = 0;
    let support = 0;
    for (let r = 0; r < k; r++) {
      support += cm[c][r];
      if (r !== c) {
        fp += cm[r][c];
        fn += cm[c][r];
      }
    }
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    report.push({
      className: classNames[c],
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1Score: Number(f1Score.toFixed(4)),
      support,
    });
  }

  const precisionMacro = report.reduce((a, r) => a + r.precision, 0) / k;
  const recallMacro = report.reduce((a, r) => a + r.recall, 0) / k;
  const f1Macro = report.reduce((a, r) => a + r.f1Score, 0) / k;

  return {
    accuracy: Number(accuracy.toFixed(4)),
    precisionMacro: Number(precisionMacro.toFixed(4)),
    recallMacro: Number(recallMacro.toFixed(4)),
    f1Macro: Number(f1Macro.toFixed(4)),
    confusionMatrix: cm,
    classificationReport: report,
  };
}

function argmax(arr: number[]): number {
  let best = 0;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > arr[best]) best = i;
  }
  return best;
}

function softmax(logits: number[]): number[] {
  const maxVal = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(Math.max(-30, Math.min(30, v - maxVal))));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

// 1. Decision Tree Classifier (CART)
export function trainDecisionTree(
  split: PreparedSplit,
  params: ModelHyperparams,
  seed = 42
): TrainedModelResult {
  const t0 = performance.now();
  const { XTrain, yTrain, XTest, yTest, classNames, featureNames } = split;
  const numClasses = classNames.length;
  const rand = createSeededRandom(seed);
  const rawImportances = Array(featureNames.length).fill(0);
  const indices = Array.from({ length: XTrain.length }, (_, i) => i);

  const root = buildCartTree(
    XTrain,
    yTrain,
    indices,
    numClasses,
    params.dtMaxDepth,
    4,
    featureNames.length,
    rand,
    rawImportances,
    XTrain.length
  );

  const predictSingle = (x: number[]) => {
    const probs = predictTreeProbs(root, x, numClasses);
    const idx = argmax(probs);
    return {
      predictedIndex: idx,
      predictedLabel: classNames[idx],
      probabilities: probs,
      confidence: Number(probs[idx].toFixed(4)),
      confidenceType: 'Probability' as const,
    };
  };

  const yPred = XTest.map((x) => predictSingle(x).predictedIndex);
  const metrics = evaluatePredictions(yTest, yPred, classNames);
  const trainTimeMs = Number((performance.now() - t0).toFixed(1));

  return {
    id: 'decision_tree',
    name: 'Decision Tree Classifier',
    shortName: 'Decision Tree',
    ...metrics,
    trainTimeMs,
    featureImportances: normalizeImportances(rawImportances, featureNames),
    importanceMethod: 'Normalized Gini impurity decrease across tree splits',
    hyperparamsSummary: `criterion=gini · max_depth=${params.dtMaxDepth} · min_samples_split=4 · seed=${seed}`,
    predictSingle,
    serialize: () => ({
      model_type: 'DecisionTreeClassifier',
      hyperparameters: { criterion: 'gini', max_depth: params.dtMaxDepth, random_state: seed },
      metrics: { accuracy: metrics.accuracy, f1_macro: metrics.f1Macro },
      classes: classNames,
      features: featureNames,
      scaler: split.scalerParams,
      tree: root,
    }),
  };
}

// 2. Random Forest Classifier (Bootstrap Aggregating Ensemble)
export function trainRandomForest(
  split: PreparedSplit,
  params: ModelHyperparams,
  seed = 42
): TrainedModelResult {
  const t0 = performance.now();
  const { XTrain, yTrain, XTest, yTest, classNames, featureNames } = split;
  const numClasses = classNames.length;
  const numFeatures = featureNames.length;
  const rand = createSeededRandom(seed + 101);
  const featureSubsetSize = Math.max(2, Math.round(Math.sqrt(numFeatures)));
  const totalImportances = Array(numFeatures).fill(0);
  const trees: TreeNode[] = [];

  for (let t = 0; t < params.rfTrees; t++) {
    const bootIndices = Array.from({ length: XTrain.length }, () =>
      Math.floor(rand() * XTrain.length)
    );
    const treeImp = Array(numFeatures).fill(0);
    const tree = buildCartTree(
      XTrain,
      yTrain,
      bootIndices,
      numClasses,
      params.rfMaxDepth,
      4,
      featureSubsetSize,
      rand,
      treeImp,
      bootIndices.length
    );
    trees.push(tree);
    for (let f = 0; f < numFeatures; f++) totalImportances[f] += treeImp[f];
  }

  const predictSingle = (x: number[]) => {
    const probs = Array(numClasses).fill(0);
    for (let t = 0; t < trees.length; t++) {
      const p = predictTreeProbs(trees[t], x, numClasses);
      for (let c = 0; c < numClasses; c++) probs[c] += p[c];
    }
    for (let c = 0; c < numClasses; c++) probs[c] /= trees.length;
    const idx = argmax(probs);
    return {
      predictedIndex: idx,
      predictedLabel: classNames[idx],
      probabilities: probs,
      confidence: Number(probs[idx].toFixed(4)),
      confidenceType: 'Tree Vote Ratio' as const,
    };
  };

  const yPred = XTest.map((x) => predictSingle(x).predictedIndex);
  const metrics = evaluatePredictions(yTest, yPred, classNames);
  const trainTimeMs = Number((performance.now() - t0).toFixed(1));

  return {
    id: 'random_forest',
    name: 'Random Forest Classifier',
    shortName: 'Random Forest',
    ...metrics,
    trainTimeMs,
    featureImportances: normalizeImportances(totalImportances, featureNames),
    importanceMethod: `Mean Gini impurity decrease averaged over ${params.rfTrees} bootstrap trees`,
    hyperparamsSummary: `n_estimators=${params.rfTrees} · max_depth=${params.rfMaxDepth} · max_features=sqrt(${numFeatures})=${featureSubsetSize} · seed=${seed}`,
    predictSingle,
    serialize: () => ({
      model_type: 'RandomForestClassifier',
      hyperparameters: {
        n_estimators: params.rfTrees,
        max_depth: params.rfMaxDepth,
        max_features: featureSubsetSize,
        random_state: seed,
      },
      metrics: { accuracy: metrics.accuracy, f1_macro: metrics.f1Macro },
      classes: classNames,
      features: featureNames,
      scaler: split.scalerParams,
      trees,
    }),
  };
}

// 3. Support Vector Machine (Linear One-vs-Rest Hinge Loss via Subgradient Descent)
export function trainSVM(
  split: PreparedSplit,
  params: ModelHyperparams,
  seed = 42
): TrainedModelResult {
  const t0 = performance.now();
  const { XTrain, yTrain, XTest, yTest, classNames, featureNames } = split;
  const numClasses = classNames.length;
  const numFeatures = featureNames.length;
  const n = XTrain.length;
  const rand = createSeededRandom(seed + 202);

  // One-vs-Rest weight vectors and biases
  const weights: number[][] = Array.from({ length: numClasses }, () => Array(numFeatures).fill(0));
  const biases: number[] = Array(numClasses).fill(0);
  const lambda = 1 / Math.max(0.05, params.svmC * n);

  const order = Array.from({ length: n }, (_, i) => i);

  for (let epoch = 0; epoch < params.svmEpochs; epoch++) {
    // Shuffle each epoch
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const lr = 0.08 / (1 + 0.06 * epoch);

    for (let c = 0; c < numClasses; c++) {
      const w = weights[c];
      let b = biases[c];

      for (let idx = 0; idx < n; idx++) {
        const i = order[idx];
        const x = XTrain[i];
        const target = yTrain[i] === c ? 1 : -1;

        let dot = b;
        for (let f = 0; f < numFeatures; f++) dot += w[f] * x[f];

        if (target * dot < 1) {
          for (let f = 0; f < numFeatures; f++) {
            w[f] = w[f] * (1 - lr * lambda * 20) + lr * target * x[f];
          }
          b += lr * target;
        } else {
          for (let f = 0; f < numFeatures; f++) {
            w[f] *= 1 - lr * lambda * 20;
          }
        }
      }
      biases[c] = b;
    }
  }

  // Mean absolute coefficient magnitude across classes for feature importance
  const rawImportances = Array(numFeatures).fill(0);
  for (let f = 0; f < numFeatures; f++) {
    let sumAbs = 0;
    for (let c = 0; c < numClasses; c++) sumAbs += Math.abs(weights[c][f]);
    rawImportances[f] = sumAbs / numClasses;
  }

  const predictSingle = (x: number[]) => {
    const margins = weights.map((w, c) => {
      let score = biases[c];
      for (let f = 0; f < numFeatures; f++) score += w[f] * x[f];
      return score * 2.2;
    });
    const probs = softmax(margins);
    const idx = argmax(margins);
    return {
      predictedIndex: idx,
      predictedLabel: classNames[idx],
      probabilities: probs,
      confidence: Number(probs[idx].toFixed(4)),
      confidenceType: 'Softmax Margin' as const,
    };
  };

  const yPred = XTest.map((x) => predictSingle(x).predictedIndex);
  const metrics = evaluatePredictions(yTest, yPred, classNames);
  const trainTimeMs = Number((performance.now() - t0).toFixed(1));

  return {
    id: 'svm',
    name: 'Support Vector Machine (Linear OvR)',
    shortName: 'SVM',
    ...metrics,
    trainTimeMs,
    featureImportances: normalizeImportances(rawImportances, featureNames),
    importanceMethod: 'Mean absolute hyperplane weight |w| across One-vs-Rest classifiers',
    hyperparamsSummary: `kernel=linear-ovr · C=${params.svmC} · epochs=${params.svmEpochs} · seed=${seed}`,
    predictSingle,
    serialize: () => ({
      model_type: 'LinearSVC_OneVsRest',
      hyperparameters: { C: params.svmC, epochs: params.svmEpochs, random_state: seed },
      metrics: { accuracy: metrics.accuracy, f1_macro: metrics.f1Macro },
      classes: classNames,
      features: featureNames,
      scaler: split.scalerParams,
      weights,
      biases,
    }),
  };
}

// 4. K-Nearest Neighbors (Distance-Weighted Euclidean)
export function trainKNN(
  split: PreparedSplit,
  params: ModelHyperparams,
  seed = 42
): TrainedModelResult {
  const t0 = performance.now();
  const { XTrain, yTrain, XTest, yTest, classNames, featureNames } = split;
  const numClasses = classNames.length;
  const numFeatures = featureNames.length;
  const k = Math.max(1, Math.min(params.knnK, XTrain.length));

  // Compute Fisher variance ratio (between-class / within-class) so users see feature separability
  const globalMean = Array(numFeatures).fill(0);
  for (let i = 0; i < XTrain.length; i++) {
    for (let f = 0; f < numFeatures; f++) globalMean[f] += XTrain[i][f];
  }
  for (let f = 0; f < numFeatures; f++) globalMean[f] /= Math.max(1, XTrain.length);

  const fisherScores = Array(numFeatures).fill(0);
  for (let f = 0; f < numFeatures; f++) {
    let between = 0;
    let within = 0;
    for (let c = 0; c < numClasses; c++) {
      const vals: number[] = [];
      for (let i = 0; i < XTrain.length; i++) {
        if (yTrain[i] === c) vals.push(XTrain[i][f]);
      }
      if (vals.length === 0) continue;
      const cm = vals.reduce((a, b) => a + b, 0) / vals.length;
      between += vals.length * (cm - globalMean[f]) ** 2;
      for (const v of vals) within += (v - cm) ** 2;
    }
    fisherScores[f] = within > 1e-8 ? between / within : 0;
  }

  const predictSingle = (x: number[]) => {
    const dists: { dist: number; cls: number }[] = new Array(XTrain.length);
    for (let i = 0; i < XTrain.length; i++) {
      let sumSq = 0;
      const xi = XTrain[i];
      for (let f = 0; f < numFeatures; f++) {
        const diff = x[f] - xi[f];
        sumSq += diff * diff;
      }
      dists[i] = { dist: Math.sqrt(sumSq), cls: yTrain[i] };
    }
    dists.sort((a, b) => a.dist - b.dist);

    const voteWeights = Array(numClasses).fill(0);
    let totalW = 0;
    for (let i = 0; i < k; i++) {
      const w = 1 / (dists[i].dist + 1e-5);
      voteWeights[dists[i].cls] += w;
      totalW += w;
    }
    const probs = voteWeights.map((v) => (totalW > 0 ? v / totalW : 0));
    const idx = argmax(probs);
    return {
      predictedIndex: idx,
      predictedLabel: classNames[idx],
      probabilities: probs,
      confidence: Number(probs[idx].toFixed(4)),
      confidenceType: 'Inverse-Distance Weight' as const,
    };
  };

  const yPred = XTest.map((x) => predictSingle(x).predictedIndex);
  const metrics = evaluatePredictions(yTest, yPred, classNames);
  const trainTimeMs = Number((performance.now() - t0).toFixed(1));

  return {
    id: 'knn',
    name: 'K-Nearest Neighbors',
    shortName: 'KNN',
    ...metrics,
    trainTimeMs,
    featureImportances: normalizeImportances(fisherScores, featureNames),
    importanceMethod: 'Fisher between/within-class variance ratio (KNN itself is non-parametric)',
    hyperparamsSummary: `n_neighbors=${k} · weights=distance · metric=euclidean · seed=${seed}`,
    predictSingle,
    serialize: () => ({
      model_type: 'KNeighborsClassifier',
      hyperparameters: { n_neighbors: k, weights: 'distance', metric: 'euclidean' },
      metrics: { accuracy: metrics.accuracy, f1_macro: metrics.f1Macro },
      classes: classNames,
      features: featureNames,
      scaler: split.scalerParams,
      train_sample_count: XTrain.length,
    }),
  };
}

export async function trainAllModels(
  split: PreparedSplit,
  params: ModelHyperparams,
  randomState: number,
  onProgress?: (label: string, progress: number) => void
): Promise<Record<ModelId, TrainedModelResult>> {
  const yieldUI = () => new Promise((r) => setTimeout(r, 40));

  onProgress?.('Training Decision Tree Classifier...', 15);
  await yieldUI();
  const dt = trainDecisionTree(split, params, randomState);

  onProgress?.(`Training Random Forest (${params.rfTrees} trees)...`, 40);
  await yieldUI();
  const rf = trainRandomForest(split, params, randomState);

  onProgress?.('Training Support Vector Machine (Linear OvR)...', 70);
  await yieldUI();
  const svm = trainSVM(split, params, randomState);

  onProgress?.(`Evaluating K-Nearest Neighbors (k=${params.knnK})...`, 90);
  await yieldUI();
  const knn = trainKNN(split, params, randomState);

  onProgress?.('Evaluation complete.', 100);

  return {
    decision_tree: dt,
    random_forest: rf,
    svm,
    knn,
  };
}

export function getBestModel(models: Record<ModelId, TrainedModelResult>): TrainedModelResult {
  const list = Object.values(models);
  return list.reduce((best, curr) => {
    if (curr.accuracy > best.accuracy) return curr;
    if (curr.accuracy === best.accuracy && curr.f1Macro > best.f1Macro) return curr;
    return best;
  }, list[0]);
}
