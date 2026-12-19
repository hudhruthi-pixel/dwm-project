export function AboutPage() {
  const sections = [
    {
      title: '1. Introduction',
      body: 'Human Activity Recognition (HAR) uses embedded inertial measurement units (IMUs)—specifically tri-axial accelerometers and gyroscopes—inside everyday smartphones to infer physical movements automatically. This college mini project demonstrates the complete Data Mining and Data Wrangling lifecycle from raw noisy sensor windows to validated classification models and interactive predictions.',
    },
    {
      title: '2. Problem Statement',
      body: 'Raw smartphone inertial sensor records frequently contain missing values, duplicate observations, arbitrary identifier columns, gravity drift, and transient spike outliers. Training machine learning models without systematic cleaning, outlier handling, and leakage-free feature scaling leads to biased evaluation scores and fragile real-world predictions.',
    },
    {
      title: '3. Project Objectives',
      list: [
        'Load and explore smartphone sensor datasets across 6 physical activities: Walking, Walking Upstairs, Walking Downstairs, Sitting, Standing, and Laying.',
        'Implement a reproducible data cleaning and wrangling pipeline covering missing values, duplicates, IQR outlier detection, label encoding, and train-only feature scaling.',
        'Visualize activity balance, sensor time-series readings, feature histograms, and Pearson correlation heatmaps.',
        'Train, compare, and evaluate four classifiers: Decision Tree, Random Forest, Support Vector Machine (SVM), and K-Nearest Neighbors (KNN).',
        'Deploy an interactive web interface supporting single manual predictions, validated CSV batch predictions, and exportable Python Flask source code.',
      ],
    },
    {
      title: '4. Technologies Used',
      body: 'This interactive browser workspace uses React, TypeScript, Tailwind CSS, Recharts, and JSZip with real pure-TypeScript ML algorithms. The downloadable local project (HAR_Project.zip) uses Python 3, Pandas, NumPy, SciPy, Scikit-learn, Matplotlib, Seaborn, Joblib, Flask, HTML, CSS, JavaScript, and Chart.js.',
    },
    {
      title: '5. Methodology & Pipeline',
      list: [
        'Data Collection: Official UCI HAR Dataset (30 volunteers, waist-mounted Samsung Galaxy S II, 50 Hz sampling, 561 extracted time/frequency features) or uploaded CSV.',
        'Data Cleaning: Numeric coercion, missing value imputation (median/mean/drop), exact duplicate removal, and identifier column dropping.',
        'Outlier Treatment: Tukey 1.5 × IQR fence detection with winsorization (capping), row deletion, or retention.',
        'Transformation & Splitting: Deterministic label encoding, stratified train/test splitting, and StandardScaler/MinMaxScaler fitted strictly on training data.',
        'Model Training & Evaluation: Accuracy, Macro Precision, Macro Recall, Macro F1-Score, 6×6 Confusion Matrix, Classification Report, and Feature Importance.',
        'Persistence & Prediction: Saving the winning estimator and fitted preprocessing pipeline (Joblib in Flask, JSON in browser) so inference always mirrors training.',
      ],
    },
    {
      title: '6. Real-World Applications',
      list: [
        'Healthcare and elderly fall detection alerts.',
        'Fitness trackers, step counters, and daily energy expenditure estimation.',
        'Physical rehabilitation monitoring after joint or spinal injury.',
        'Context-aware mobile UX (e.g., muting notifications while running or driving).',
      ],
    },
    {
      title: '7. Advantages & Limitations',
      body: 'Advantages include low-cost ubiquitous hardware (no dedicated wearables), interpretable classical ML models, fast CPU inference, and transparent leakage-free preprocessing. Limitations include sensitivity to smartphone placement/orientation, overlapping motion signatures between walking upstairs and walking downstairs, and lack of real-time hardware sensor streaming inside standard sandboxed desktop browsers.',
    },
    {
      title: '8. Future Scope',
      body: 'Future iterations can evaluate deep learning architectures (1D-CNNs, Bi-LSTMs, and Transformers) directly on raw 2.56-second overlapping inertial sequences, add cross-subject leave-one-user-out validation, and deploy quantized models on Android/iOS via TensorFlow Lite or Core ML for real-time on-device recognition.',
    },
    {
      title: '9. Conclusion',
      body: 'Combining structured Data Mining and Data Wrangling with rigorous multi-model evaluation enables smartphone sensor data to reliably distinguish both static postures and dynamic locomotion classes. Ensemble methods (Random Forest) and margin-based classifiers (SVM) consistently benefit from clean, outlier-handled, and properly scaled sensor features.',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
        <div className="text-xs text-slate-500 flex flex-wrap gap-2">
          <span>Academic Project Report</span>
          <span aria-hidden="true">·</span>
          <span>Data Mining and Data Wrangling</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">About This Project</h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Complete documentation, problem framing, methodology, applications, limitations, and official dataset setup instructions for viva and report submission.
        </p>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        {sections.map((sec) => (
          <div key={sec.title} className="space-y-2 pb-6 border-b border-slate-100 last:border-b-0 last:pb-0">
            <h2 className="text-lg font-semibold text-slate-900">{sec.title}</h2>
            {sec.body && (
              <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">{sec.body}</p>
            )}
            {sec.list && (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 leading-relaxed max-w-4xl">
                {sec.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="bg-blue-50/60 border border-blue-100 rounded-xl p-6 space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          Official Dataset Reference (UCI HAR)
        </h2>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          Anguita, D., Ghio, A., Oneto, L., Parra, X., &amp; Reyes-Ortiz, J. L. (2013).{' '}
          <em>Human Activity Recognition Using Smartphones</em>. UCI Machine Learning Repository (Dataset ID: 240).
        </p>
        <p className="text-xs text-slate-600 font-mono break-all">
          https://archive.ics.uci.edu/ml/datasets/human+activity+recognition+using+smartphones
        </p>
      </section>
    </div>
  );
}
