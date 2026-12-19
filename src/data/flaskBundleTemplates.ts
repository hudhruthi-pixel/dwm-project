import { ProjectFile } from './flaskBundleCore';

export const FLASK_TEMPLATE_FILES: ProjectFile[] = [
  {
    path: 'templates/index.html',
    language: 'html',
    description: 'Home dashboard showing dataset counts, best model accuracy, and activity distribution chart.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HAR Dashboard — Human Activity Recognition</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}" class="active">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>Human Activity Recognition</h1>
        <p class="subtitle">Smartphone accelerometer and gyroscope classification — Data Mining and Data Wrangling mini project.</p>
      </header>

      {% with messages = get_flashed_messages(with_categories=true) %}
        {% for category, msg in messages %}
          <div class="alert alert-{{ category }}">{{ msg }}</div>
        {% endfor %}
      {% endwith %}

      <section class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Total Dataset Records</span>
          <span class="kpi-value">{{ overview.rows if overview else 'N/A' }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Sensor Features</span>
          <span class="kpi-value">{{ overview.feature_count if overview else 'N/A' }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Activity Classes</span>
          <span class="kpi-value">{{ overview.activity_counts|length if overview else 6 }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Best Model Accuracy</span>
          <span class="kpi-value accent">{{ "%.2f%%"|format(metrics.best_accuracy * 100) if metrics else 'Not trained' }}</span>
        </div>
      </section>

      {% if overview %}
      <section class="card">
        <h2>Activity Distribution</h2>
        <canvas id="activityChart" height="100"></canvas>
      </section>
      <script>
        const counts = {{ overview.activity_counts | tojson }};
        new Chart(document.getElementById('activityChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(counts),
            datasets: [{
              label: 'Samples',
              data: Object.values(counts),
              backgroundColor: ['#2563EB', '#4F46E5', '#6D28D9', '#0EA5E9', '#7C3AED', '#3B82F6'],
              borderRadius: 6
            }]
          },
          options: { responsive: true, plugins: { legend: { display: false } } }
        });
      </script>
      {% endif %}
    </main>
  </div>
  <script src="{{ url_for('static', filename='js/script.js') }}"></script>
</body>
</html>
`,
  },
  {
    path: 'templates/dataset.html',
    language: 'html',
    description: 'Dataset exploration page with preview, summary statistics, missing values, and correlation table.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Dataset Exploration — HAR Studio</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}" class="active">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>Dataset Exploration</h1>
        <p class="subtitle">Inspect raw smartphone sensor rows, missing counts, duplicates, data types, and statistics.</p>
      </header>

      {% with messages = get_flashed_messages(with_categories=true) %}
        {% for category, msg in messages %}
          <div class="alert alert-{{ category }}">{{ msg }}</div>
        {% endfor %}
      {% endwith %}

      {% if overview %}
      <section class="kpi-grid">
        <div class="card kpi-card"><span class="kpi-label">Rows</span><span class="kpi-value">{{ overview.rows }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Columns</span><span class="kpi-value">{{ overview.columns }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Missing Values</span><span class="kpi-value">{{ overview.total_missing }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Duplicate Rows</span><span class="kpi-value">{{ overview.duplicate_rows }}</span></div>
      </section>

      {% if preview %}
      <section class="card">
        <h2>Dataset Preview (First 15 Rows)</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                {% for key in preview[0].keys() %}
                  <th>{{ key }}</th>
                {% endfor %}
              </tr>
            </thead>
            <tbody>
              {% for row in preview %}
                <tr>
                  {% for val in row.values() %}
                    <td>{{ val }}</td>
                  {% endfor %}
                </tr>
              {% endfor %}
            </tbody>
          </table>
        </div>
      </section>
      {% endif %}

      <section class="card">
        <h2>Statistical Summary</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Feature</th><th>Count</th><th>Mean</th><th>Std</th><th>Min</th><th>25%</th><th>50%</th><th>75%</th><th>Max</th></tr>
            </thead>
            <tbody>
              {% for row in stats %}
                <tr>
                  <td class="mono">{{ row.feature }}</td>
                  <td>{{ row.count }}</td>
                  <td>{{ row.mean }}</td>
                  <td>{{ row.std }}</td>
                  <td>{{ row.min }}</td>
                  <td>{{ row['25%'] }}</td>
                  <td>{{ row['50%'] }}</td>
                  <td>{{ row['75%'] }}</td>
                  <td>{{ row.max }}</td>
                </tr>
              {% endfor %}
            </tbody>
          </table>
        </div>
      </section>
      {% endif %}
    </main>
  </div>
</body>
</html>
`,
  },
  {
    path: 'templates/wrangling.html',
    language: 'html',
    description: 'Interactive Data Wrangling configuration and before/after preprocessing summary.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Data Wrangling — HAR Studio</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}" class="active">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>Data Wrangling Pipeline</h1>
        <p class="subtitle">Clean missing values, remove duplicates, cap IQR outliers, encode labels, and scale features on train split only.</p>
      </header>

      {% with messages = get_flashed_messages(with_categories=true) %}
        {% for category, msg in messages %}
          <div class="alert alert-{{ category }}">{{ msg }}</div>
        {% endfor %}
      {% endwith %}

      <section class="card">
        <form method="POST" class="form-grid">
          <label>Missing Value Strategy
            <select name="missing_strategy">
              <option value="median" {% if selected.missing_strategy == 'median' %}selected{% endif %}>Median Imputation</option>
              <option value="mean" {% if selected.missing_strategy == 'mean' %}selected{% endif %}>Mean Imputation</option>
              <option value="drop" {% if selected.missing_strategy == 'drop' %}selected{% endif %}>Drop Missing Rows</option>
            </select>
          </label>
          <label>Outlier Handling (1.5x IQR)
            <select name="outlier_strategy">
              <option value="winsorize" {% if selected.outlier_strategy == 'winsorize' %}selected{% endif %}>Winsorize (Cap)</option>
              <option value="drop" {% if selected.outlier_strategy == 'drop' %}selected{% endif %}>Drop Outlier Rows</option>
              <option value="keep" {% if selected.outlier_strategy == 'keep' %}selected{% endif %}>Keep All</option>
            </select>
          </label>
          <label>Feature Scaling
            <select name="scaling_strategy">
              <option value="standard" {% if selected.scaling_strategy == 'standard' %}selected{% endif %}>StandardScaler (Z-score)</option>
              <option value="minmax" {% if selected.scaling_strategy == 'minmax' %}selected{% endif %}>MinMaxScaler [0, 1]</option>
              <option value="none" {% if selected.scaling_strategy == 'none' %}selected{% endif %}>None</option>
            </select>
          </label>
          <div class="form-actions">
            <button type="submit" class="btn-primary">Apply &amp; Save Processed Dataset</button>
          </div>
        </form>
      </section>

      {% if report %}
      <section class="card">
        <h2>Before vs. After Summary</h2>
        <table>
          <thead><tr><th>Metric</th><th>Before Wrangling</th><th>After Wrangling</th></tr></thead>
          <tbody>
            <tr><td>Rows</td><td>{{ report.raw.rows }}</td><td>{{ report.final_rows }}</td></tr>
            <tr><td>Columns</td><td>{{ report.raw.columns }}</td><td>{{ report.final_cols }}</td></tr>
            <tr><td>Missing Values</td><td>{{ report.raw.total_missing }}</td><td>{{ report.missing.missing_after }}</td></tr>
            <tr><td>Duplicates Removed</td><td>{{ report.raw.duplicate_rows }}</td><td>{{ report.duplicates_removed }} removed</td></tr>
            <tr><td>Train / Test Split</td><td>Un-split</td><td>{{ report.train_rows }} train / {{ report.test_rows }} test</td></tr>
          </tbody>
        </table>
      </section>
      {% endif %}
    </main>
  </div>
</body>
</html>
`,
  },
  {
    path: 'templates/models.html',
    language: 'html',
    description: 'Model training trigger, comparison metrics table, and generated evaluation plots.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Machine Learning — HAR Studio</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}" class="active">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>Machine Learning Comparison</h1>
        <p class="subtitle">Train Decision Tree, Random Forest, SVM, and KNN using reproducible splits.</p>
      </header>

      {% with messages = get_flashed_messages(with_categories=true) %}
        {% for category, msg in messages %}
          <div class="alert alert-{{ category }}">{{ msg }}</div>
        {% endfor %}
      {% endwith %}

      <section class="card">
        <form method="POST">
          <button type="submit" class="btn-primary">Train All 4 Models &amp; Save Best Model</button>
        </form>
      </section>

      {% if metrics %}
      <section class="card">
        <h2>Performance Comparison — Best: {{ metrics.best_model_name }}</h2>
        <table>
          <thead><tr><th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1-Score</th><th>Time (ms)</th></tr></thead>
          <tbody>
            {% for r in metrics.results %}
              <tr class="{% if r.name == metrics.best_model_name %}highlight-row{% endif %}">
                <td>{{ r.name }} {% if r.name == metrics.best_model_name %}<strong>(Best)</strong>{% endif %}</td>
                <td>{{ "%.2f%%"|format(r.accuracy * 100) }}</td>
                <td>{{ "%.2f%%"|format(r.precision * 100) }}</td>
                <td>{{ "%.2f%%"|format(r.recall * 100) }}</td>
                <td>{{ "%.2f%%"|format(r.f1_score * 100) }}</td>
                <td>{{ r.train_time_ms }}</td>
              </tr>
            {% endfor %}
          </tbody>
        </table>
      </section>

      <section class="kpi-grid two-col">
        <div class="card">
          <h3>Accuracy Chart</h3>
          <img src="{{ url_for('static', filename='images/model_comparison.png') }}" alt="Model comparison chart" class="chart-img" />
        </div>
        <div class="card">
          <h3>Confusion Matrix</h3>
          <img src="{{ url_for('static', filename='images/confusion_matrix.png') }}" alt="Confusion matrix" class="chart-img" />
        </div>
      </section>
      {% endif %}
    </main>
  </div>
</body>
</html>
`,
  },
  {
    path: 'templates/prediction.html',
    language: 'html',
    description: 'Manual sensor entry and CSV upload activity prediction page.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Activity Prediction — HAR Studio</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}" class="active">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>Activity Prediction</h1>
        <p class="subtitle">Submit uploaded CSV sensor rows or manual values to classify human activity using saved Joblib models.</p>
      </header>

      {% with messages = get_flashed_messages(with_categories=true) %}
        {% for category, msg in messages %}
          <div class="alert alert-{{ category }}">{{ msg }}</div>
        {% endfor %}
      {% endwith %}

      {% if single_result %}
      <section class="card result-card">
        <h2>Predicted Activity: {{ single_result.predicted_activity }}</h2>
        <p>Model: {{ single_result.model_used }} {% if single_result.confidence is not none %} | Confidence: {{ "%.2f%%"|format(single_result.confidence * 100) }}{% endif %}</p>
      </section>
      {% endif %}

      <section class="card">
        <h2>Upload Sensor CSV File</h2>
        <form method="POST" enctype="multipart/form-data">
          <input type="hidden" name="mode" value="csv" />
          <label>Select Model
            <select name="model_name">
              {% for name in model_names %}
                <option value="{{ name }}" {% if name == default_model %}selected{% endif %}>{{ name }}</option>
              {% endfor %}
            </select>
          </label>
          <input type="file" name="csv_file" accept=".csv" required />
          <button type="submit" class="btn-primary">Predict CSV Activities</button>
        </form>
      </section>

      <section class="card">
        <h2>Manual Single-Sample Prediction</h2>
        <form method="POST" class="form-grid">
          <input type="hidden" name="mode" value="manual" />
          <label>Select Model
            <select name="model_name">
              {% for name in model_names %}
                <option value="{{ name }}" {% if name == default_model %}selected{% endif %}>{{ name }}</option>
              {% endfor %}
            </select>
          </label>
          {% for col in feature_cols %}
            <label class="mono">{{ col }}
              <input type="number" step="any" name="{{ col }}" value="0.0" required />
            </label>
          {% endfor %}
          <div class="form-actions">
            <button type="submit" class="btn-primary">Predict Activity</button>
          </div>
        </form>
      </section>

      {% if batch_rows %}
      <section class="card">
        <h2>Batch Predictions (First 50 Rows)</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Row</th><th>Predicted Activity</th><th>Confidence (%)</th></tr></thead>
            <tbody>
              {% for row in batch_rows %}
                <tr>
                  <td>{{ loop.index }}</td>
                  <td>{{ row.Predicted_Activity }}</td>
                  <td>{{ row.Confidence if 'Confidence' in row else 'N/A' }}</td>
                </tr>
              {% endfor %}
            </tbody>
          </table>
        </div>
      </section>
      {% endif %}
    </main>
  </div>
</body>
</html>
`,
  },
  {
    path: 'templates/about.html',
    language: 'html',
    description: 'Academic report page with problem statement, methodology, advantages, limitations, and conclusion.',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>About Project — HAR Studio</title>
  <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}" />
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">HAR Studio</div>
      <nav class="nav-list">
        <a href="{{ url_for('index') }}">Home Dashboard</a>
        <a href="{{ url_for('dataset_page') }}">Dataset Exploration</a>
        <a href="{{ url_for('wrangling_page') }}">Data Wrangling</a>
        <a href="{{ url_for('models_page') }}">Machine Learning</a>
        <a href="{{ url_for('prediction_page') }}">Activity Prediction</a>
        <a href="{{ url_for('about_page') }}" class="active">About Project</a>
      </nav>
    </aside>

    <main class="main-content">
      <header class="page-header">
        <h1>About This Project</h1>
        <p class="subtitle">Data Mining and Data Wrangling — Human Activity Recognition Using Smartphone Sensors</p>
      </header>
      <section class="card prose">
        <h2>Introduction</h2>
        <p>Human Activity Recognition (HAR) analyzes tri-axial accelerometer and gyroscope signals from smartphones to identify physical movements: Walking, Walking Upstairs, Walking Downstairs, Sitting, Standing, and Laying.</p>
        <h2>Problem Statement</h2>
        <p>Raw inertial sensor streams contain missing values, duplicates, gravity offsets, high-frequency noise, and transient spikes. Reliable classification requires structured data cleaning, transformation, and leakage-free validation.</p>
        <h2>Methodology</h2>
        <p>Data Collection (UCI HAR) → Data Cleaning (Nulls, Duplicates, IQR Outliers) → Feature Transformation (Label Encoding, StandardScaler fit on train split only) → Model Training (Decision Tree, Random Forest, SVM, KNN) → Evaluation (Accuracy, Precision, Recall, F1, Confusion Matrix) → Flask Deployment.</p>
        <h2>Technologies Used</h2>
        <p>Python 3, Pandas, NumPy, SciPy, Scikit-learn, Matplotlib, Seaborn, Joblib, Flask, HTML, CSS, JavaScript, Chart.js.</p>
        <h2>Applications</h2>
        <p>Healthcare fall detection, fitness tracking, elderly care monitoring, rehabilitation progress assessment, and context-aware mobile interfaces.</p>
        <h2>Limitations &amp; Future Scope</h2>
        <p>Models trained on waist-mounted smartphone data may drop in accuracy under arbitrary pocket orientations. Future work can evaluate 1D-CNNs or LSTMs on raw 50 Hz inertial windows.</p>
      </section>
    </main>
  </div>
</body>
</html>
`,
  },
  {
    path: 'static/css/style.css',
    language: 'css',
    description: 'Clean blue and purple dashboard stylesheet for the Flask web application.',
    content: `:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --border: #e2e8f0;
  --ink: #0f172a;
  --muted: #475569;
  --blue: #2563eb;
  --violet: #6d28d9;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Segoe UI", system-ui, sans-serif; background: var(--bg); color: var(--ink); }

.app-shell { display: flex; min-height: 100vh; }
.sidebar { width: 240px; background: var(--surface); border-right: 1px solid var(--border); padding: 24px 16px; }
.brand { font-size: 20px; font-weight: 700; color: var(--blue); margin-bottom: 28px; padding: 0 12px; }
.nav-list { display: flex; flex-direction: column; gap: 6px; }
.nav-list a { text-decoration: none; color: var(--muted); padding: 10px 12px; border-radius: 8px; font-size: 14px; font-weight: 500; }
.nav-list a:hover { background: #eff6ff; color: var(--blue); }
.nav-list a.active { background: #eff6ff; color: var(--blue); font-weight: 600; }

.main-content { flex: 1; padding: 32px; max-width: 1200px; }
.page-header { margin-bottom: 24px; }
.page-header h1 { font-size: 28px; font-weight: 700; margin-bottom: 6px; }
.subtitle { color: var(--muted); font-size: 14px; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 24px; }
.two-col { grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 20px; margin-bottom: 20px; }
.kpi-card { display: flex; flex-direction: column; gap: 8px; }
.kpi-label { font-size: 13px; color: var(--muted); }
.kpi-value { font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; }
.kpi-value.accent { color: var(--violet); }

.table-wrap { overflow-x: auto; margin-top: 12px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); white-space: nowrap; }
th { background: #f8fafc; font-weight: 600; color: var(--muted); }
.mono { font-family: Consolas, monospace; font-size: 12px; }
.highlight-row { background: #eff6ff; }

.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; color: var(--muted); }
select, input[type="number"], input[type="file"] { padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 13px; }
.form-actions { grid-column: 1 / -1; margin-top: 8px; }
.btn-primary { background: var(--blue); color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-size: 14px; font-weight: 600; cursor: pointer; }
.btn-primary:hover { background: #1d4ed8; }

.alert { padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 13px; }
.alert-success { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
.alert-warning { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
.alert-danger { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
.chart-img { width: 100%; height: auto; margin-top: 10px; border-radius: 6px; }
.prose h2 { margin: 16px 0 6px; font-size: 18px; }
.prose p { line-height: 1.6; color: var(--muted); font-size: 14px; }
`,
  },
  {
    path: 'static/js/script.js',
    language: 'javascript',
    description: 'Progressive enhancement script for form feedback and confirmation.',
    content: `document.addEventListener("DOMContentLoaded", () => {
  const forms = document.querySelectorAll("form");
  forms.forEach((form) => {
    form.addEventListener("submit", () => {
      const btn = form.querySelector("button[type='submit']");
      if (btn) {
        btn.disabled = true;
        btn.dataset.originalText = btn.textContent;
        btn.textContent = "Processing...";
      }
    });
  });
});
`,
  },
  {
    path: 'notebooks/data_analysis.ipynb',
    language: 'json',
    description: 'Jupyter Notebook covering EDA, cleaning, wrangling, feature correlation, and model comparison.',
    content: JSON.stringify(
      {
        cells: [
          {
            cell_type: 'markdown',
            metadata: {},
            source: ['# Human Activity Recognition — Data Mining & Wrangling Analysis\n', 'Uses the UCI HAR Using Smartphones dataset.'],
          },
          {
            cell_type: 'code',
            execution_count: null,
            metadata: {},
            outputs: [],
            source: [
              'import sys\n',
              'sys.path.append("..")\n',
              'from src.data_loading import load_har_dataset, get_dataset_overview\n',
              'from src.data_wrangling import run_wrangling_pipeline\n',
              'from src.model_training import train_and_evaluate_all\n\n',
              'df = load_har_dataset(core_only=True)\n',
              'print(get_dataset_overview(df))\n',
            ],
          },
          {
            cell_type: 'code',
            execution_count: null,
            metadata: {},
            outputs: [],
            source: [
              'pipeline = run_wrangling_pipeline(missing_strategy="median", outlier_strategy="winsorize", scaling_strategy="standard")\n',
              'print(pipeline["report"])\n',
            ],
          },
          {
            cell_type: 'code',
            execution_count: null,
            metadata: {},
            outputs: [],
            source: [
              'summary = train_and_evaluate_all()\n',
              'print("Best Model:", summary["best_model_name"], "Accuracy:", summary["best_accuracy"])\n',
            ],
          },
        ],
        metadata: {
          kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
          language_info: { name: 'python', version: '3.11' },
        },
        nbformat: 4,
        nbformat_minor: 5,
      },
      null,
      2
    ),
  },
  {
    path: 'README.md',
    language: 'markdown',
    description: 'Complete Windows VS Code installation, UCI dataset download, training, and execution guide.',
    content: `# Human Activity Recognition (HAR) — Data Mining & Data Wrangling Mini Project

## 1. Setup on Windows (VS Code)
\`\`\`powershell
# Extract HAR_Project.zip and open the folder in VS Code
python -m venv venv
.\\venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
\`\`\`

## 2. Download the Official UCI HAR Dataset
\`\`\`powershell
python -m src.data_loading
\`\`\`
Alternatively, place Kaggle UCI HAR \`train.csv\` (and optional \`test.csv\`) inside \`data/raw/\`.

## 3. Train All Four ML Models
\`\`\`powershell
python -m src.model_training
\`\`\`
This trains Decision Tree, Random Forest, SVM, and KNN, computes evaluation metrics, generates Matplotlib/Seaborn plots inside \`static/images/\`, and saves the best model to \`models/best_model.pkl\`.

## 4. Run the Flask Web Application
\`\`\`powershell
python app.py
\`\`\`
Open your browser at **http://127.0.0.1:5000**.
`,
  },
];
