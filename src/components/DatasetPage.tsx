import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Search, Upload } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RawDataset } from '../types/har';
import {
  computeColumnStats,
  computeCorrelationMatrix,
  computeHistogram,
  countDuplicateRows,
} from '../lib/wranglingEngine';
import { parseUploadedDataset, serializeToCsv, triggerFileDownload } from '../lib/csvUtils';

interface DatasetPageProps {
  dataset: RawDataset;
  onReplaceDataset: (next: RawDataset) => void;
  onResetSample: () => void;
}

const CORR_COLORS = (val: number): string => {
  const intensity = Math.min(1, Math.abs(val));
  if (val >= 0) {
    return `rgba(37, 99, 235, ${(0.08 + intensity * 0.78).toFixed(2)})`;
  }
  return `rgba(109, 40, 217, ${(0.08 + intensity * 0.78).toFixed(2)})`;
};

export function DatasetPage({ dataset, onReplaceDataset, onResetSample }: DatasetPageProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('ALL');
  const [previewPage, setPreviewPage] = useState(0);
  const [selectedHistFeature, setSelectedHistFeature] = useState(
    dataset.featureColumns[1] ?? dataset.featureColumns[0]
  );
  const [lineActivity, setLineActivity] = useState<string>('WALKING');

  const stats = useMemo(() => computeColumnStats(dataset), [dataset]);
  const duplicates = useMemo(
    () => countDuplicateRows(dataset.rows, dataset.columns),
    [dataset]
  );
  const totalMissing = useMemo(
    () => stats.reduce((acc, s) => acc + s.missing, 0),
    [stats]
  );

  const activities = useMemo(() => {
    const set = new Set<string>();
    dataset.rows.forEach((r) => set.add(String(r[dataset.targetColumn] ?? 'Unknown')));
    return Array.from(set).sort();
  }, [dataset]);

  const effectiveLineActivity = activities.includes(lineActivity)
    ? lineActivity
    : activities[0] ?? 'WALKING';

  const corrSubset = useMemo(() => dataset.featureColumns.slice(0, 10), [dataset]);
  const correlation = useMemo(
    () => computeCorrelationMatrix(dataset, corrSubset),
    [dataset, corrSubset]
  );

  const activeHistFeature = dataset.featureColumns.includes(selectedHistFeature)
    ? selectedHistFeature
    : dataset.featureColumns[0];

  const histogramData = useMemo(
    () => computeHistogram(dataset, activeHistFeature, 16),
    [dataset, activeHistFeature]
  );

  // Multi-axis sensor waveform snapshot across actual dataset windows
  const lineSeriesFeatures = useMemo(() => dataset.featureColumns.slice(0, 3), [dataset]);
  const lineData = useMemo(() => {
    return dataset.rows
      .filter((r) => String(r[dataset.targetColumn]) === effectiveLineActivity)
      .slice(0, 40)
      .map((r, i) => {
        const entry: Record<string, number | string> = { window: i + 1 };
        lineSeriesFeatures.forEach((f) => {
          entry[f] = typeof r[f] === 'number' ? Number((r[f] as number).toFixed(4)) : 0;
        });
        return entry;
      });
  }, [dataset, effectiveLineActivity, lineSeriesFeatures]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.rows.filter((r) => {
      if (activityFilter !== 'ALL' && String(r[dataset.targetColumn]) !== activityFilter) {
        return false;
      }
      if (!q) return true;
      return dataset.columns.some((c) => String(r[c] ?? '').toLowerCase().includes(q));
    });
  }, [dataset, activityFilter, searchQuery]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(previewPage, totalPages - 1);
  const pageRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseUploadedDataset(text, file.name);
      onReplaceDataset(parsed);
      setPreviewPage(0);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadActiveCsv = () => {
    const csv = serializeToCsv(dataset.columns, dataset.rows);
    triggerFileDownload(csv, `${dataset.sourceType === 'sample' ? 'har_uci_schema_sample' : 'har_active_dataset'}.csv`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Data Source Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900">Dataset Exploration</h1>
          <p className="text-sm text-slate-600">{dataset.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadActiveCsv}
            className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          {dataset.sourceType === 'uploaded' && (
            <button
              type="button"
              onClick={onResetSample}
              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Use Sample</span>
            </button>
          )}
        </div>
      </section>

      {uploadError && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          <strong className="font-semibold">CSV Validation Error: </strong>
          {uploadError}
        </div>
      )}

      {/* Structural Shape KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rows</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {dataset.rows.length.toLocaleString()}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Columns</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {dataset.columns.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Missing Values</div>
          <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${totalMissing > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {totalMissing}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Duplicate Records</div>
          <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${duplicates > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {duplicates}
          </div>
        </div>
      </section>

      {/* Sensor Waveform Line Chart & Histogram */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Sensor Reading Line Chart</h2>
              <p className="text-xs text-slate-500">First 40 recorded windows for selected activity.</p>
            </div>
            <select
              aria-label="Select activity for sensor line chart"
              value={effectiveLineActivity}
              onChange={(e) => setLineActivity(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              {activities.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="window" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {lineSeriesFeatures.map((f, i) => (
                  <Line
                    key={f}
                    type="monotone"
                    dataKey={f}
                    stroke={['#2563EB', '#6D28D9', '#0EA5E9'][i]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Feature Distribution Histogram</h2>
              <p className="text-xs text-slate-500">Frequency distribution across 16 numeric bins.</p>
            </div>
            <select
              aria-label="Select feature for histogram"
              value={activeHistFeature}
              onChange={(e) => setSelectedHistFeature(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 max-w-[200px]"
            >
              {dataset.featureColumns.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="binLabel" tick={{ fontSize: 10, fill: '#64748B' }} interval={2} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" name="Samples" fill="#6D28D9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Pearson Correlation Heatmap */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pearson Correlation Heatmap (Top {corrSubset.length} Features)
            </h2>
            <p className="text-xs text-slate-500">
              Blue denotes positive correlation (+1.0), violet denotes negative correlation (-1.0).
            </p>
          </div>
        </div>
        <div className="overflow-x-auto thin-scroll">
          <table className="border-collapse text-[11px] font-mono tabular-nums min-w-[680px] w-full">
            <thead>
              <tr>
                <th className="p-2 text-left text-slate-500 font-medium w-40">Feature</th>
                {correlation.features.map((f) => (
                  <th key={f} className="p-2 text-center text-slate-500 font-medium" title={f}>
                    {f.replace('tBody', 'B').replace('tGravity', 'G').replace('()', '').slice(0, 10)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {correlation.matrix.map((row, i) => (
                <tr key={correlation.features[i]}>
                  <td className="p-2 text-slate-700 font-medium truncate max-w-[160px]" title={correlation.features[i]}>
                    {correlation.features[i]}
                  </td>
                  {row.map((val, j) => {
                    const isDark = Math.abs(val) > 0.52;
                    return (
                      <td
                        key={`${i}-${j}`}
                        className="p-2 text-center border border-white/60"
                        style={{
                          backgroundColor: CORR_COLORS(val),
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        }}
                        title={`${correlation.features[i]} vs ${correlation.features[j]}: r = ${val}`}
                      >
                        {val.toFixed(2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dataset Preview Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Dataset Preview</h2>
            <p className="text-xs text-slate-500">
              Showing {filteredRows.length.toLocaleString()} matching records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search values..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPreviewPage(0);
                }}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 w-44"
              />
            </div>
            <select
              aria-label="Filter by activity"
              value={activityFilter}
              onChange={(e) => {
                setActivityFilter(e.target.value);
                setPreviewPage(0);
              }}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Activities</option>
              {activities.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto thin-scroll border border-slate-200 rounded-lg">
          <table className="w-full text-xs border-collapse font-mono tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {dataset.columns.slice(0, 9).map((col) => (
                  <th key={col} className="px-3 py-2.5 text-left font-semibold text-slate-600 whitespace-nowrap">
                    {col}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 whitespace-nowrap">
                  {dataset.targetColumn}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {dataset.columns.slice(0, 9).map((col) => {
                    const val = row[col];
                    return (
                      <td key={col} className={`px-3 py-2 whitespace-nowrap ${val === null ? 'text-amber-600 font-semibold' : 'text-slate-700'}`}>
                        {val === null ? 'NaN' : String(val)}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 whitespace-nowrap font-sans font-medium text-blue-700">
                    {String(row[dataset.targetColumn])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {safePage + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPreviewPage((p) => Math.min(totalPages - 1, p + 1))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Statistical Summary & Data Types Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Statistical Summary &amp; Data Types
          </h2>
          <p className="text-xs text-slate-500">
            Computed directly from active dataset columns using Tukey 1.5×IQR outlier fences.
          </p>
        </div>
        <div className="overflow-x-auto thin-scroll border border-slate-200 rounded-lg">
          <table className="w-full text-xs border-collapse font-mono tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Column</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600">Type</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Count</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Missing</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Mean</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Std</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Min</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Median</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Max</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600">Outliers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.map((s) => (
                <tr key={s.column} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 text-slate-800 font-medium whitespace-nowrap">{s.column}</td>
                  <td className="px-3 py-2 text-slate-500">{s.dtype}</td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.count}</td>
                  <td className={`px-3 py-2 text-right ${s.missing > 0 ? 'text-amber-600 font-semibold' : 'text-slate-500'}`}>
                    {s.missing}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.mean ?? '—'}</td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.std ?? '—'}</td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.min ?? '—'}</td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.median ?? '—'}</td>
                  <td className="px-3 py-2 text-right text-slate-700">{s.max ?? '—'}</td>
                  <td className={`px-3 py-2 text-right ${(s.outliers ?? 0) > 0 ? 'text-violet-700 font-semibold' : 'text-slate-400'}`}>
                    {s.outliers ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
