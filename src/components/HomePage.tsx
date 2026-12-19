import { ArrowRight, Code2, Cpu, Database, Filter, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ModelId, RawDataset, TrainedModelResult } from '../types/har';
import { PageId } from './Layout';

const CHART_COLORS = ['#2563EB', '#4F46E5', '#6D28D9', '#3B82F6', '#7C3AED', '#0EA5E9'];

interface HomePageProps {
  dataset: RawDataset;
  bestModel: TrainedModelResult | null;
  models: Record<ModelId, TrainedModelResult> | null;
  onNavigate: (page: PageId) => void;
}

export function HomePage({ dataset, bestModel, models, onNavigate }: HomePageProps) {
  const countsMap: Record<string, number> = {};
  for (const row of dataset.rows) {
    const label = String(row[dataset.targetColumn] ?? 'Unknown');
    countsMap[label] = (countsMap[label] ?? 0) + 1;
  }

  const distributionData = Object.entries(countsMap)
    .map(([activity, count]) => ({
      activity,
      shortName: activity.replace('WALKING_', 'W. '),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const modelCount = models ? Object.keys(models).length : 4;

  const workflowSteps = [
    {
      num: '01',
      title: 'Explore Sensor Data',
      desc: 'Inspect accelerometer & gyroscope distributions, summary statistics, missing counts, and Pearson correlations.',
      action: 'Open Exploration',
      target: 'dataset' as PageId,
      icon: Database,
    },
    {
      num: '02',
      title: 'Clean & Wrangle',
      desc: 'Impute missing cells, remove duplicate rows, cap IQR outliers, encode activity labels, and scale on train split only.',
      action: 'Configure Pipeline',
      target: 'wrangling' as PageId,
      icon: Filter,
    },
    {
      num: '03',
      title: 'Train & Compare Models',
      desc: `Fit Decision Tree, Random Forest, SVM, and KNN across reproducible splits and evaluate full confusion matrices.`,
      action: 'Train Models',
      target: 'models' as PageId,
      icon: Cpu,
    },
    {
      num: '04',
      title: 'Download Flask Project',
      desc: 'Export the complete HAR_Project folder as a ZIP ready to run in VS Code on Windows at 127.0.0.1:5000.',
      action: 'View Flask Code',
      target: 'flask-code' as PageId,
      icon: Code2,
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Editorial Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Data Mining &amp; Data Wrangling</span>
              <span aria-hidden="true">·</span>
              <span>UCI HAR Schema</span>
              <span aria-hidden="true">·</span>
              <span>{dataset.sourceType === 'sample' ? 'Offline Sample Dataset' : 'Uploaded CSV'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
              Human Activity Recognition Using Smartphone Sensors
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Classify six physical activities—walking, upstairs, downstairs, sitting, standing, and laying—from tri-axial accelerometer and gyroscope features through an end-to-end cleaning, wrangling, machine learning, and prediction pipeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>{bestModel ? 'Inspect Model Results' : 'Train ML Models'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prediction')}
              className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Predict Activity
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#F4F6FB] relative min-h-[220px] lg:min-h-full">
          <img
            src="/src/assets/images/har_sensor_hero_1797679083814.jpg"
            alt="Isometric illustration of a smartphone surrounded by blue and violet 3-axis accelerometer and gyroscope sensor waveforms"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Transparent Data Source Notice */}
      {dataset.sourceType === 'sample' && (
        <div className="px-4 py-3 bg-blue-50/70 border border-blue-100 rounded-lg text-xs sm:text-sm text-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>
            <strong className="font-semibold text-slate-900">Transparent Data Notice:</strong> Currently running on the built-in UCI-Schema Sample Dataset (1,218 rows including injected missing values, duplicates, and outliers to verify the wrangling pipeline). Predictions are computed from this sample or your uploaded CSV—never fake live sensors.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('dataset')}
            className="text-blue-700 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer text-left sm:text-right"
          >
            Upload Real UCI CSV
          </button>
        </div>
      )}

      {/* 4-Column KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">Total Dataset Records</span>
          <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {dataset.rows.length.toLocaleString()}
          </span>
          <span className="text-xs text-slate-500">
            {dataset.sourceType === 'sample' ? 'Includes raw quality defects' : 'Loaded from CSV file'}
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">Sensor Features</span>
          <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {dataset.featureColumns.length}
          </span>
          <span className="text-xs text-slate-500">
            Time &amp; frequency domain
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">Activity Classes</span>
          <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {distributionData.length}
          </span>
          <span className="text-xs text-slate-500">
            Static &amp; dynamic postures
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">Best Model Accuracy</span>
          <span className="text-3xl font-bold text-violet-700 font-mono tabular-nums">
            {bestModel ? `${(bestModel.accuracy * 100).toFixed(2)}%` : '—'}
          </span>
          <span className="text-xs text-slate-500 truncate">
            {bestModel ? `${bestModel.shortName} · ${modelCount} trained` : 'Train models to compute'}
          </span>
        </div>
      </section>

      {/* Main Chart + Workflow Guidance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Activity Distribution</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Actual sample count per human activity class in the active dataset.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dataset')}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap cursor-pointer text-left"
            >
              Inspect Data Details
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Records" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {distributionData.map((entry, idx) => (
                    <Cell key={entry.activity} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Project Pipeline</h2>
            <Sparkles className="w-4 h-4 text-violet-600" aria-hidden="true" />
          </div>
          <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
            {workflowSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-mono text-slate-400">{step.num}.</span>
                      <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{step.desc}</p>
                    <button
                      type="button"
                      onClick={() => onNavigate(step.target)}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-800 mt-1.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{step.action}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
