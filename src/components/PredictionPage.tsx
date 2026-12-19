import React, { useMemo, useRef, useState } from 'react';
import { Activity, Download, Upload } from 'lucide-react';
import {
  ModelId,
  PredictionOutput,
  PreparedSplit,
  RawDataset,
  TrainedModelResult,
} from '../types/har';
import { applyScaler } from '../lib/wranglingEngine';
import { getBestModel } from '../lib/mlEngine';
import { parseCsvToTable, serializeToCsv, triggerFileDownload } from '../lib/csvUtils';

interface PredictionPageProps {
  dataset: RawDataset;
  split: PreparedSplit;
  models: Record<ModelId, TrainedModelResult> | null;
  onGoToModels: () => void;
}

interface BatchPredictionRow {
  rowIndex: number;
  predictedLabel: string;
  confidence: number;
  confidenceType: string;
  actualLabel?: string;
}

export function PredictionPage({ dataset, split, models, onGoToModels }: PredictionPageProps) {
  const bestModel = models ? getBestModel(models) : null;
  const [selectedModelId, setSelectedModelId] = useState<ModelId | ''>('');
  const [mode, setMode] = useState<'manual' | 'csv'>('manual');
  const fileRef = useRef<HTMLInputElement>(null);

  const effectiveModelId: ModelId | null =
    models && selectedModelId && models[selectedModelId]
      ? selectedModelId
      : bestModel?.id ?? null;

  const activeModel = models && effectiveModelId ? models[effectiveModelId] : null;

  // Initialize manual feature inputs with the first class mean from the prepared dataset
  const defaultValues = useMemo(() => {
    const firstClass = split.classNames[0];
    const means = split.classFeatureMeansRaw[firstClass] ?? {};
    const out: Record<string, string> = {};
    split.featureNames.forEach((f) => {
      out[f] = String(means[f] ?? 0);
    });
    return out;
  }, [split]);

  const [manualInputs, setManualInputs] = useState<Record<string, string>>(defaultValues);
  const [manualError, setManualError] = useState<string | null>(null);
  const [singleResult, setSingleResult] = useState<PredictionOutput | null>(null);

  const [csvError, setCsvError] = useState<string | null>(null);
  const [batchResults, setBatchResults] = useState<BatchPredictionRow[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const loadPresetForClass = (cls: string) => {
    const means = split.classFeatureMeansRaw[cls];
    if (!means) return;
    const next: Record<string, string> = {};
    split.featureNames.forEach((f) => {
      next[f] = String(means[f] ?? 0);
    });
    setManualInputs(next);
    setManualError(null);
    setSingleResult(null);
  };

  const handleManualPredict = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    if (!activeModel) return;

    const rawVec: number[] = [];
    for (const f of split.featureNames) {
      const rawStr = manualInputs[f] ?? '';
      const num = Number(rawStr);
      if (rawStr.trim() === '' || !Number.isFinite(num)) {
        setManualError(`Invalid numeric value for feature "${f}". Please enter a finite number.`);
        return;
      }
      rawVec.push(num);
    }

    // Apply the exact same scaler fitted on training set
    const scaled = applyScaler(rawVec, split.scalerParams);
    const pred = activeModel.predictSingle(scaled);
    const probabilities = split.classNames
      .map((label, idx) => ({
        label,
        score: Number((pred.probabilities[idx] * 100).toFixed(2)),
      }))
      .sort((a, b) => b.score - a.score);

    setSingleResult({
      predictedLabel: pred.predictedLabel,
      confidence: Number((pred.confidence * 100).toFixed(2)),
      confidenceType: pred.confidenceType,
      probabilities,
    });
  };

  const handleCsvPredict = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvError(null);
    setBatchResults(null);
    const file = e.target.files?.[0];
    if (!file || !activeModel) return;
    setUploadedFileName(file.name);

    try {
      const text = await file.text();
      const { headers, rows } = parseCsvToTable(text);

      // Validate all required feature columns exist
      const missingCols = split.featureNames.filter((f) => !headers.includes(f));
      if (missingCols.length > 0) {
        throw new Error(
          `Uploaded CSV is missing ${missingCols.length} required sensor feature column(s): ${missingCols.slice(0, 6).join(', ')}${missingCols.length > 6 ? '...' : ''}.`
        );
      }

      const outputs: BatchPredictionRow[] = [];
      for (let i = 0; i < rows.length; i++) {
        const rawVec: number[] = [];
        for (const f of split.featureNames) {
          const val = rows[i][f];
          if (typeof val !== 'number' || !Number.isFinite(val)) {
            throw new Error(
              `Row ${i + 1} has a missing or non-numeric value in column "${f}". Please clean the CSV and re-upload.`
            );
          }
          rawVec.push(val);
        }
        const scaled = applyScaler(rawVec, split.scalerParams);
        const pred = activeModel.predictSingle(scaled);
        outputs.push({
          rowIndex: i + 1,
          predictedLabel: pred.predictedLabel,
          confidence: Number((pred.confidence * 100).toFixed(2)),
          confidenceType: pred.confidenceType,
          actualLabel: headers.includes(dataset.targetColumn)
            ? String(rows[i][dataset.targetColumn] ?? '')
            : undefined,
        });
      }

      setBatchResults(outputs);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Unable to run batch CSV prediction.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSampleTestCsv = () => {
    const sampleRows = dataset.rows.slice(0, 15).map((r) => {
      const row: Record<string, number | string | null> = {};
      split.featureNames.forEach((f) => {
        row[f] = typeof r[f] === 'number' ? r[f] : split.scalerParams.means[split.featureNames.indexOf(f)] ?? 0;
      });
      return row;
    });
    const csv = serializeToCsv(split.featureNames, sampleRows);
    triggerFileDownload(csv, 'har_sample_unlabeled_test.csv');
  };

  const handleDownloadPredictions = () => {
    if (!batchResults) return;
    const headers = ['Row', 'Predicted_Activity', 'Confidence_Pct', 'Confidence_Method'];
    const rows = batchResults.map((r) => ({
      Row: r.rowIndex,
      Predicted_Activity: r.predictedLabel,
      Confidence_Pct: r.confidence,
      Confidence_Method: r.confidenceType,
    }));
    triggerFileDownload(serializeToCsv(headers, rows), 'har_batch_predictions.csv');
  };

  if (!models || !activeModel) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4 animate-fade-in">
        <Activity className="w-8 h-8 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">No Trained Models Available Yet</h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Train Decision Tree, Random Forest, SVM, and KNN first so predictions use a fitted preprocessing pipeline and evaluated classifier.
        </p>
        <button
          type="button"
          onClick={onGoToModels}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Go to Machine Learning
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-2xl font-bold text-slate-900">Activity Prediction</h1>
            <p className="text-sm text-slate-600">
              Runs inference on uploaded CSV files or manually entered sensor values using the exact fitted <strong className="font-semibold text-slate-900">{split.scalerParams.strategy}</strong> scaler from training. Not connected to live phone hardware.
            </p>
          </div>
          <label className="text-xs space-y-1 shrink-0 min-w-[220px]">
            <span className="text-slate-500 font-medium block">Selected Model</span>
            <select
              value={activeModel.id}
              onChange={(e) => {
                setSelectedModelId(e.target.value as ModelId);
                setSingleResult(null);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm font-medium text-slate-800"
            >
              {Object.values(models).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortName} ({(m.accuracy * 100).toFixed(2)}%)
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'manual' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manual Single Prediction
          </button>
          <button
            type="button"
            onClick={() => setMode('csv')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'csv' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Batch CSV Upload
          </button>
        </div>
      </section>

      {mode === 'manual' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleManualPredict}
            className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Enter Sensor Feature Values</h2>
              <span className="text-xs text-slate-500">Or load dataset class means below:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {split.classNames.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => loadPresetForClass(cls)}
                  className="px-3 py-1 text-xs font-medium bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-slate-700 border border-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {cls.replace('WALKING_', 'W. ')}
                </button>
              ))}
            </div>

            {manualError && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {manualError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {split.featureNames.map((f) => (
                <label key={f} className="space-y-1 text-xs">
                  <span className="font-mono text-slate-600 block truncate" title={f}>
                    {f}
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={manualInputs[f] ?? defaultValues[f] ?? '0'}
                    onChange={(e) =>
                      setManualInputs((prev) => ({ ...prev, [f]: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-slate-800 font-mono tabular-nums text-xs"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Predict Activity
            </button>
          </form>

          {/* Prediction Result Panel */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900">Prediction Output</h2>
            {!singleResult ? (
              <p className="text-sm text-slate-500 leading-relaxed">
                Select a preset or enter sensor values on the left, then click &ldquo;Predict Activity&rdquo; to inspect the predicted class and confidence distribution.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-lg space-y-1">
                  <div className="text-xs text-slate-500">
                    Predicted by {activeModel.shortName}
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {singleResult.predictedLabel}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-violet-700 font-semibold">
                    Confidence: {singleResult.confidence.toFixed(1)}% ({singleResult.confidenceType})
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-600">
                    Class Confidence Breakdown
                  </h3>
                  {singleResult.probabilities.map((p) => (
                    <div key={p.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-700 font-medium">{p.label}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {p.score.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            p.label === singleResult.predictedLabel
                              ? 'bg-blue-600'
                              : 'bg-slate-300'
                          }`}
                          style={{ width: `${Math.min(100, p.score)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Upload Sensor CSV for Batch Prediction</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  CSV must include all {split.featureNames.length} numeric sensor feature columns matching the trained model.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleTestCsv}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample Test CSV</span>
              </button>
            </div>

            <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center space-y-3 hover:border-blue-300 transition-colors">
              <Upload className="w-6 h-6 text-blue-600 mx-auto" />
              <div className="text-sm text-slate-700">
                Select a CSV file containing sensor rows to validate and classify.
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvPredict}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Choose CSV File
              </button>
              {uploadedFileName && (
                <div className="text-xs text-slate-500 font-mono">
                  Last file: {uploadedFileName}
                </div>
              )}
            </div>

            {csvError && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                <strong className="font-semibold">Validation Error: </strong>
                {csvError}
              </div>
            )}
          </section>

          {batchResults && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Batch Predictions ({batchResults.length} rows)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Predicted using {activeModel.name}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPredictions}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Predictions CSV</span>
                </button>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs border-collapse font-mono tabular-nums">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Row</th>
                      <th className="px-4 py-2.5 text-left font-sans font-semibold text-slate-600">Predicted Activity</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Confidence</th>
                      <th className="px-4 py-2.5 text-left font-sans font-semibold text-slate-600">Method</th>
                      {batchResults[0]?.actualLabel && (
                        <th className="px-4 py-2.5 text-left font-sans font-semibold text-slate-600">Actual (from CSV)</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchResults.slice(0, 60).map((r) => (
                      <tr key={r.rowIndex} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2 text-slate-500">{r.rowIndex}</td>
                        <td className="px-4 py-2 font-sans font-semibold text-blue-700">{r.predictedLabel}</td>
                        <td className="px-4 py-2 text-right text-slate-800">{r.confidence.toFixed(1)}%</td>
                        <td className="px-4 py-2 font-sans text-slate-500">{r.confidenceType}</td>
                        {r.actualLabel !== undefined && (
                          <td className="px-4 py-2 font-sans text-slate-600">{r.actualLabel || '—'}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
