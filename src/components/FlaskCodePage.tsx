import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2, Folder } from 'lucide-react';
import { FLASK_CORE_FILES, ProjectFile } from '../data/flaskBundleCore';
import { FLASK_TEMPLATE_FILES } from '../data/flaskBundleTemplates';
import { triggerFileDownload } from '../lib/csvUtils';

const ALL_FILES: ProjectFile[] = [...FLASK_CORE_FILES, ...FLASK_TEMPLATE_FILES].sort((a, b) =>
  a.path.localeCompare(b.path)
);

const VSCODE_STEPS = [
  'Download and extract HAR_Project.zip using the button above.',
  'Open Visual Studio Code, click File → Open Folder, and select HAR_Project/.',
  'Open the integrated terminal in VS Code (Ctrl + `).',
  'Create a Python virtual environment: python -m venv venv',
  'Activate on Windows PowerShell: .\\venv\\Scripts\\Activate.ps1 (or CMD: venv\\Scripts\\activate.bat).',
  'Install all required Python libraries: pip install -r requirements.txt',
  'Download the official UCI HAR dataset: python -c "from src.data_loading import download_uci_har_dataset; download_uci_har_dataset()" (or copy Kaggle train.csv into data/raw/).',
  'Train Decision Tree, Random Forest, SVM, and KNN models: python -m src.model_training',
  'Start the Flask web server: python app.py',
  'Open your browser and navigate to http://127.0.0.1:5000',
  'Test prediction by uploading a sensor CSV or entering values on the Activity Prediction page.',
];

export function FlaskCodePage() {
  const [selectedPath, setSelectedPath] = useState<string>('app.py');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const selectedFile = useMemo(
    () => ALL_FILES.find((f) => f.path === selectedPath) ?? ALL_FILES[0],
    [selectedPath]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('HAR_Project');
      if (root) {
        for (const file of ALL_FILES) {
          root.file(file.path, file.content);
        }
        // Create requested empty project directories with .gitkeep
        root.file('data/raw/.gitkeep', '');
        root.file('data/processed/.gitkeep', '');
        root.file('models/.gitkeep', '');
        root.file('static/images/.gitkeep', '');
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerFileDownload(blob, 'HAR_Project.zip', 'application/zip');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900">
            Python Flask Source Code (HAR_Project)
          </h1>
          <p className="text-sm text-slate-600">
            Every Python module, HTML template, stylesheet, JavaScript file, Jupyter Notebook, and README requested for running locally in VS Code on Windows.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadZip}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Packaging ZIP...' : 'Download HAR_Project.zip'}</span>
        </button>
      </section>

      {/* File Browser & Code Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="flex items-center gap-2 px-2 pb-3 border-b border-slate-100 text-xs font-semibold text-slate-700">
            <Folder className="w-4 h-4 text-blue-600" />
            <span>HAR_Project/ ({ALL_FILES.length} files)</span>
          </div>
          <div className="flex-1 overflow-y-auto thin-scroll max-h-[540px] py-2 space-y-0.5">
            {ALL_FILES.map((file) => {
              const active = file.path === selectedFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    setSelectedPath(file.path);
                    setCopied(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                HAR_Project/{selectedFile.path}
              </div>
              <div className="text-xs text-slate-500 truncate">{selectedFile.description}</div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 rounded-md inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
          <pre className="p-4 text-[12px] leading-relaxed font-mono bg-[#0F172A] text-slate-100 overflow-auto thin-scroll max-h-[500px] flex-1">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </section>

      {/* Step-by-Step Windows VS Code Guide */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Step-by-Step Windows VS Code Installation &amp; Execution Guide
          </h2>
          <p className="text-xs text-slate-500">
            Follow these 11 steps to run the Python Flask web app locally at http://127.0.0.1:5000.
          </p>
        </div>
        <ol className="space-y-2.5 text-sm text-slate-700">
          {VSCODE_STEPS.map((step, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 rounded px-2 py-0.5 shrink-0 mt-0.5 tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
