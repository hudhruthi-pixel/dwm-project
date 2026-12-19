import { ArrowRight, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MissingStrategy,
  OutlierStrategy,
  PreparedSplit,
  RawDataset,
  ScalingStrategy,
  WranglingConfig,
} from '../types/har';
import { serializeToCsv, triggerFileDownload } from '../lib/csvUtils';

interface WranglingPageProps {
  dataset: RawDataset;
  config: WranglingConfig;
  split: PreparedSplit;
  onUpdateConfig: (next: WranglingConfig) => void;
  onProceedToModels: () => void;
}

export function WranglingPage({
  dataset,
  config,
  split,
  onUpdateConfig,
  onProceedToModels,
}: WranglingPageProps) {
  const { report } = split;

  const outlierChartData = Object.entries(report.outlierCountsByFeature)
    .map(([feature, count]) => ({
      feature: feature.replace('tBody', 'B').replace('tGravity', 'G').replace('()', ''),
      fullName: feature,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const handleDownloadProcessed = () => {
    const headers = [...split.featureNames, 'Activity_Encoded', 'Activity'];
    const csv = serializeToCsv(headers, report.processedPreview.map((r) => ({ ...r })));
    // Export full scaled dataset instead of preview
    const fullRows = split.XAllCleanScaled.map((vec, i) => {
      const row: Record<string, number | string> = {};
      split.featureNames.forEach((f, j) => {
        row[f] = Number(vec[j].toFixed(5));
      });
      row['Activity_Encoded'] = split.yAllClean[i];
      row['Activity'] = split.inverseLabelMapping[split.yAllClean[i]];
      return row;
    });
    const fullCsv = serializeToCsv(headers, fullRows);
    triggerFileDownload(fullCsv || csv, 'har_cleaned_processed.csv');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900">Data Wrangling Pipeline</h1>
          <p className="text-sm text-slate-600">
            Configure every preprocessing step interactively. Feature scaling is fitted strictly on the training split to eliminate data leakage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadProcessed}
            className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download Cleaned CSV</span>
          </button>
          <button
            type="button"
            onClick={onProceedToModels}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>Proceed to Training</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Interactive Controls Grid */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900">Pipeline Configuration</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">1. Missing Value Strategy</span>
            <select
              value={config.missingStrategy}
              onChange={(e) =>
                onUpdateConfig({ ...config, missingStrategy: e.target.value as MissingStrategy })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 text-sm"
            >
              <option value="median">Median Imputation (robust to skew)</option>
              <option value="mean">Mean Imputation</option>
              <option value="drop">Drop Rows with Missing Values</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">2. Outlier Handling (1.5×IQR)</span>
            <select
              value={config.outlierStrategy}
              onChange={(e) =>
                onUpdateConfig({ ...config, outlierStrategy: e.target.value as OutlierStrategy })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 text-sm"
            >
              <option value="winsorize">Winsorize (Cap to IQR Fences)</option>
              <option value="drop">Drop Outlier Rows</option>
              <option value="keep">Keep All Values Unchanged</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">3. Feature Scaling (Train-Only Fit)</span>
            <select
              value={config.scalingStrategy}
              onChange={(e) =>
                onUpdateConfig({ ...config, scalingStrategy: e.target.value as ScalingStrategy })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 text-sm"
            >
              <option value="standard">StandardScaler (Z-score, μ=0, σ=1)</option>
              <option value="minmax">MinMaxScaler ([0, 1] Range)</option>
              <option value="none">None (Raw Sensor Scale)</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">4. Stratified Test Split Size</span>
            <select
              value={config.testSize}
              onChange={(e) =>
                onUpdateConfig({ ...config, testSize: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 text-sm"
            >
              <option value={0.2}>80% Train / 20% Test</option>
              <option value={0.25}>75% Train / 25% Test</option>
              <option value={0.3}>70% Train / 30% Test</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">5. Reproducible Random Seed</span>
            <input
              type="number"
              min={1}
              max={9999}
              value={config.randomState}
              onChange={(e) =>
                onUpdateConfig({ ...config, randomState: Math.max(1, Number(e.target.value) || 42) })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800 text-sm font-mono tabular-nums"
            />
          </label>

          <div className="flex flex-col justify-end gap-2.5 text-sm text-slate-700 pb-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.removeDuplicates}
                onChange={(e) =>
                  onUpdateConfig({ ...config, removeDuplicates: e.target.checked })
                }
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <span>Remove exact duplicate rows</span>
            </label>
            {dataset.subjectColumn && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.dropSubjectColumn}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, dropSubjectColumn: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span>Drop identifier column ({dataset.subjectColumn})</span>
              </label>
            )}
          </div>
        </div>
      </section>

      {/* Before vs After Summary Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Before vs. After Transformation</h2>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm border-collapse tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Pipeline Stage / Metric</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Raw Dataset</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-slate-600">Processed Output</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Action Taken</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">Total Records (Rows)</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">{report.rawRows}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">{report.finalRows}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {report.rawRows - report.finalRows} rows dropped total
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">Feature Columns</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">{report.rawCols}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">{report.finalCols}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {report.droppedColumns.length > 0 ? `Dropped: ${report.droppedColumns.join(', ')}` : 'All kept'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">Missing Values (NaN)</td>
                  <td className="px-4 py-3 text-right font-mono text-amber-600 font-semibold">{report.rawMissing}</td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-700 font-semibold">0</td>
                  <td className="px-4 py-3 text-slate-500">
                    {config.missingStrategy === 'drop'
                      ? `${report.removedMissingRows} rows removed`
                      : `${report.imputedMissingCells} cells imputed (${config.missingStrategy})`}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">Duplicate Records</td>
                  <td className="px-4 py-3 text-right font-mono text-amber-600 font-semibold">{report.rawDuplicates}</td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-700 font-semibold">
                    {config.removeDuplicates ? 0 : report.rawDuplicates}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {config.removeDuplicates ? `${report.removedDuplicateRows} removed` : 'Kept'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">IQR Outliers Detected</td>
                  <td className="px-4 py-3 text-right font-mono text-violet-700 font-semibold">{report.rawOutliers}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-900">
                    {config.outlierStrategy === 'keep' ? report.rawOutliers : 0}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {config.outlierStrategy === 'winsorize'
                      ? `${report.affectedOutlierValues} values capped`
                      : config.outlierStrategy === 'drop'
                      ? `${report.removedOutlierRows} rows removed`
                      : 'Retained'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-800">Stratified Split</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">Un-split</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-blue-700">
                    {report.trainSize} / {report.testSize}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    Train / Test (seed={config.randomState})
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Label Encoding Map</h2>
          <p className="text-xs text-slate-500">
            Categorical activity labels encoded into deterministic integer targets for ML training.
          </p>
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
            {Object.entries(report.labelMapping).map(([label, id]) => (
              <div key={label} className="px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium text-slate-800">{label}</span>
                <span className="font-mono tabular-nums text-slate-500">
                  ID {id} · {report.trainClassCounts[label]} train / {report.testClassCounts[label]} test
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Outliers Per Feature Chart & Scaled Verification */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Detected Outliers by Sensor Feature</h2>
          <p className="text-xs text-slate-500 mb-4">
            Counts exceeding [Q1 − 1.5×IQR, Q3 + 1.5×IQR] before outlier handling.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outlierChartData} layout="vertical" margin={{ top: 4, right: 16, left: 28, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="feature" tick={{ fontSize: 10, fill: '#475569' }} width={95} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" name="Outliers" fill="#6D28D9" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Post-Scaling Training Verification ({config.scalingStrategy})
          </h2>
          <p className="text-xs text-slate-500">
            First 8 features inspected on X_train after fitting the scaler exclusively on training records.
          </p>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs border-collapse font-mono tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Feature</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-600">Mean</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-600">Std</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-600">Min</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-600">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.trainSampleStats.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-3 py-2 text-slate-700 truncate max-w-[150px]">{row.feature}</td>
                    <td className="px-3 py-2 text-right text-blue-700">{row.mean}</td>
                    <td className="px-3 py-2 text-right text-violet-700">{row.std}</td>
                    <td className="px-3 py-2 text-right text-slate-500">{row.min}</td>
                    <td className="px-3 py-2 text-right text-slate-500">{row.max}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Final Processed Dataset Preview */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Final Processed Dataset Preview (Scaled X_train)</h2>
        <div className="overflow-x-auto thin-scroll border border-slate-200 rounded-lg">
          <table className="w-full text-xs border-collapse font-mono tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {split.featureNames.slice(0, 7).map((f) => (
                  <th key={f} className="px-3 py-2.5 text-left font-semibold text-slate-600 whitespace-nowrap">{f}</th>
                ))}
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600 whitespace-nowrap">Activity_Encoded</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 whitespace-nowrap">Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.processedPreview.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {split.featureNames.slice(0, 7).map((f) => (
                    <td key={f} className="px-3 py-2 text-slate-700 whitespace-nowrap">{String(row[f])}</td>
                  ))}
                  <td className="px-3 py-2 text-right text-violet-700 font-semibold">{String(row['Activity_Encoded'])}</td>
                  <td className="px-3 py-2 font-sans text-blue-700 font-medium whitespace-nowrap">{String(row['Activity'])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
