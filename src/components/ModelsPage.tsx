import { useState } from 'react';
import { Award, Download, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ModelHyperparams,
  ModelId,
  PreparedSplit,
  TrainedModelResult,
} from '../types/har';
import { getBestModel } from '../lib/mlEngine';
import { CORE_FEATURES } from '../lib/sampleDataset';
import { triggerFileDownload } from '../lib/csvUtils';

interface ModelsPageProps {
  split: PreparedSplit;
  hyperparams: ModelHyperparams;
  onUpdateHyperparams: (next: ModelHyperparams) => void;
  models: Record<ModelId, TrainedModelResult> | null;
  isTraining: boolean;
  trainingStatus: string;
  trainingProgress: number;
  onTrainAll: () => void;
}

export function ModelsPage({
  split,
  hyperparams,
  onUpdateHyperparams,
  models,
  isTraining,
  trainingStatus,
  trainingProgress,
  onTrainAll,
}: ModelsPageProps) {
  const bestModel = models ? getBestModel(models) : null;
  const [selectedId, setSelectedId] = useState<ModelId>('random_forest');

  const activeModel =
    models && models[selectedId]
      ? models[selectedId]
      : bestModel;

  const comparisonData = models
    ? Object.values(models).map((m) => ({
        name: m.shortName,
        Accuracy: Number((m.accuracy * 100).toFixed(2)),
        Precision: Number((m.precisionMacro * 100).toFixed(2)),
        Recall: Number((m.recallMacro * 100).toFixed(2)),
        'F1-Score': Number((m.f1Macro * 100).toFixed(2)),
      }))
    : [];

  const featureWhyMap = new Map(CORE_FEATURES.map((f) => [f.name, f.whyUseful]));

  const handleExportBestModel = () => {
    if (!bestModel) return;
    const json = JSON.stringify(bestModel.serialize(), null, 2);
    triggerFileDownload(json, `best_model_${bestModel.id}.json`, 'application/json');
  };

  const cmMax = activeModel
    ? Math.max(1, ...activeModel.confusionMatrix.flat())
    : 1;

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900">Machine Learning Models</h1>
          <p className="text-sm text-slate-600">
            Real in-browser training and evaluation of Decision Tree, Random Forest, Linear SVM (OvR), and distance-weighted KNN on {split.XTrain.length} training / {split.XTest.length} test records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {bestModel && (
            <button
              type="button"
              onClick={handleExportBestModel}
              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Save Best Model</span>
            </button>
          )}
          <button
            type="button"
            disabled={isTraining}
            onClick={onTrainAll}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>{isTraining ? 'Training...' : 'Train All 4 Models'}</span>
          </button>
        </div>
      </section>

      {/* Hyperparameter Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Model Hyperparameters</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">DT Max Depth</span>
            <input
              type="number"
              min={2}
              max={20}
              value={hyperparams.dtMaxDepth}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, dtMaxDepth: Math.max(2, Math.min(20, Number(e.target.value) || 8)) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">RF Trees</span>
            <input
              type="number"
              min={5}
              max={60}
              value={hyperparams.rfTrees}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, rfTrees: Math.max(5, Math.min(60, Number(e.target.value) || 25)) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">RF Max Depth</span>
            <input
              type="number"
              min={3}
              max={20}
              value={hyperparams.rfMaxDepth}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, rfMaxDepth: Math.max(3, Math.min(20, Number(e.target.value) || 10)) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">SVM C Penalty</span>
            <input
              type="number"
              step={0.1}
              min={0.1}
              max={10}
              value={hyperparams.svmC}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, svmC: Math.max(0.1, Number(e.target.value) || 1.0) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">SVM Epochs</span>
            <input
              type="number"
              min={10}
              max={100}
              value={hyperparams.svmEpochs}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, svmEpochs: Math.max(10, Math.min(100, Number(e.target.value) || 35)) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700">KNN Neighbors (K)</span>
            <input
              type="number"
              min={1}
              max={25}
              value={hyperparams.knnK}
              onChange={(e) =>
                onUpdateHyperparams({ ...hyperparams, knnK: Math.max(1, Math.min(25, Number(e.target.value) || 7)) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </label>
        </div>

        {isTraining && (
          <div className="pt-2 space-y-1.5">
            <div className="flex justify-between text-xs text-slate-600">
              <span>{trainingStatus}</span>
              <span className="font-mono tabular-nums">{trainingProgress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-200"
                style={{ width: `${trainingProgress}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {!models && !isTraining && (
        <section className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Ready to Train Models</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Click &ldquo;Train All 4 Models&rdquo; to fit Decision Tree, Random Forest, SVM, and KNN on the prepared training split and compute real test-set metrics.
          </p>
        </section>
      )}

      {models && bestModel && (
        <>
          {/* Comparison Table + Best Model Summary */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">Model Evaluation Comparison</h2>
                <span className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  Best: <strong className="text-slate-900">{bestModel.name}</strong>
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-sm border-collapse tabular-nums">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Algorithm</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Accuracy</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Precision</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Recall</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">F1-Score</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Time (ms)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {Object.values(models).map((m) => {
                      const isBest = m.id === bestModel.id;
                      const isSelected = activeModel?.id === m.id;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => setSelectedId(m.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                            {m.shortName}{' '}
                            {isBest && (
                              <span className="text-xs font-semibold text-emerald-700 ml-1">
                                (Best)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                            {(m.accuracy * 100).toFixed(2)}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700">
                            {(m.precisionMacro * 100).toFixed(2)}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700">
                            {(m.recallMacro * 100).toFixed(2)}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-violet-700 font-semibold">
                            {(m.f1Macro * 100).toFixed(2)}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-500">
                            {m.trainTimeMs.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                Click any row above or use the tabs below to inspect its confusion matrix, per-class report, and feature importances.
              </p>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div className="space-y-3">
                <span className="text-xs font-medium text-emerald-700">Top Performing Model</span>
                <h3 className="text-xl font-bold text-slate-900">{bestModel.name}</h3>
                <p className="text-xs text-slate-500 font-mono leading-relaxed">
                  {bestModel.hyperparamsSummary}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-6 border-t border-slate-100 mt-6">
                <div>
                  <div className="text-xs text-slate-500">Test Accuracy</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-blue-700">
                    {(bestModel.accuracy * 100).toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Macro F1</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-violet-700">
                    {(bestModel.f1Macro * 100).toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Grouped Performance Comparison Bar Chart */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Algorithm Performance Comparison Chart (%)
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Side-by-side comparison computed directly on the held-out stratified test set.
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Accuracy" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Precision" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Recall" fill="#6D28D9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="F1-Score" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Interactive Model Inspector Tabs */}
          {activeModel && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
                {Object.values(models).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedId(m.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeModel.id === m.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.shortName}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Confusion Matrix */}
                <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Confusion Matrix — {activeModel.shortName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Rows show actual activities; columns show predicted activities.
                    </p>
                  </div>
                  <div className="overflow-x-auto thin-scroll">
                    <table className="w-full border-collapse text-xs font-mono tabular-nums">
                      <thead>
                        <tr>
                          <th className="p-2 text-left text-slate-400 font-sans font-medium">Actual \ Pred</th>
                          {split.classNames.map((cls) => (
                            <th key={cls} className="p-1.5 text-center text-slate-600 font-medium" title={cls}>
                              {cls.replace('WALKING_', 'W_').slice(0, 6)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {activeModel.confusionMatrix.map((row, i) => (
                          <tr key={split.classNames[i]}>
                            <td className="p-2 text-left font-sans font-medium text-slate-700 whitespace-nowrap">
                              {split.classNames[i]}
                            </td>
                            {row.map((count, j) => {
                              const intensity = count / cmMax;
                              const isDiag = i === j;
                              const bg = count === 0
                                ? '#F8FAFC'
                                : isDiag
                                ? `rgba(37, 99, 235, ${(0.18 + intensity * 0.78).toFixed(2)})`
                                : `rgba(217, 119, 6, ${(0.15 + intensity * 0.65).toFixed(2)})`;
                              const darkText = (isDiag && intensity < 0.45) || (!isDiag && intensity < 0.6);
                              return (
                                <td
                                  key={`${i}-${j}`}
                                  className="p-2 text-center border border-white font-semibold"
                                  style={{ backgroundColor: bg, color: darkText ? '#0F172A' : '#FFFFFF' }}
                                  title={`Actual: ${split.classNames[i]}, Predicted: ${split.classNames[j]} (${count} samples)`}
                                >
                                  {count}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Per-Class Classification Report */}
                <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Classification Report — {activeModel.shortName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Precision, recall, F1-score, and test support per activity class.
                    </p>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 text-left font-sans font-semibold text-slate-600">Activity Class</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Precision</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Recall</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-600">F1-Score</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Support</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeModel.classificationReport.map((row) => (
                          <tr key={row.className}>
                            <td className="px-3 py-2.5 font-sans font-medium text-slate-800 whitespace-nowrap">
                              {row.className}
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-700">
                              {(row.precision * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-700">
                              {(row.recall * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-violet-700">
                              {(row.f1Score * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-500">
                              {row.support}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Feature Importance Chart & Explanation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h3 className="text-base font-semibold text-slate-900">
                    Top Sensor Feature Importance — {activeModel.shortName}
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Method: {activeModel.importanceMethod}.
                  </p>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activeModel.featureImportances.slice(0, 10).map((f) => ({
                          ...f,
                          pct: Number((f.importance * 100).toFixed(2)),
                          short: f.feature.replace('tBody', 'B').replace('tGravity', 'G').replace('()', ''),
                        }))}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 32, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                        <YAxis type="category" dataKey="short" tick={{ fontSize: 11, fill: '#334155' }} width={115} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                        <Bar dataKey="pct" name="Importance (%)" fill="#6D28D9" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-base font-semibold text-slate-900">
                    Why Top Features Matter
                  </h3>
                  <p className="text-xs text-slate-500">
                    Physical intuition behind the highest-ranked smartphone sensor features.
                  </p>
                  <div className="divide-y divide-slate-100">
                    {activeModel.featureImportances.slice(0, 5).map((item, idx) => (
                      <div key={item.feature} className="py-3 first:pt-1 last:pb-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-blue-700">
                            {idx + 1}. {item.feature}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-slate-500">
                            {(item.importance * 100).toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {featureWhyMap.get(item.feature) ??
                            'Captures statistical variance or orientation cues that separate physical motion classes.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
