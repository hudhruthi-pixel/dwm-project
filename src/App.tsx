import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ModelHyperparams,
  ModelId,
  RawDataset,
  TrainedModelResult,
  WranglingConfig,
} from './types/har';
import { generateUciSchemaSampleDataset } from './lib/sampleDataset';
import { runWranglingPipeline } from './lib/wranglingEngine';
import { getBestModel, trainAllModels } from './lib/mlEngine';
import { Layout, PageId } from './components/Layout';
import { HomePage } from './components/HomePage';
import { DatasetPage } from './components/DatasetPage';
import { WranglingPage } from './components/WranglingPage';
import { ModelsPage } from './components/ModelsPage';
import { PredictionPage } from './components/PredictionPage';
import { AboutPage } from './components/AboutPage';
import { FlaskCodePage } from './components/FlaskCodePage';

const DEFAULT_WRANGLING: WranglingConfig = {
  missingStrategy: 'median',
  removeDuplicates: true,
  dropSubjectColumn: true,
  outlierStrategy: 'winsorize',
  scalingStrategy: 'standard',
  testSize: 0.2,
  randomState: 42,
};

const DEFAULT_HYPERPARAMS: ModelHyperparams = {
  dtMaxDepth: 10,
  rfTrees: 25,
  rfMaxDepth: 12,
  svmC: 1.0,
  svmEpochs: 32,
  knnK: 7,
};

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [dataset, setDataset] = useState<RawDataset>(() => generateUciSchemaSampleDataset(42));
  const [wranglingConfig, setWranglingConfig] = useState<WranglingConfig>(DEFAULT_WRANGLING);
  const [hyperparams, setHyperparams] = useState<ModelHyperparams>(DEFAULT_HYPERPARAMS);
  const [models, setModels] = useState<Record<ModelId, TrainedModelResult> | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingStatus, setTrainingStatus] = useState('');
  const [trainingProgress, setTrainingProgress] = useState(0);
  const initialTrainStarted = useRef(false);

  const preparedSplit = useMemo(
    () => runWranglingPipeline(dataset, wranglingConfig),
    [dataset, wranglingConfig]
  );

  const runTraining = useCallback(async () => {
    setIsTraining(true);
    setTrainingProgress(5);
    setTrainingStatus('Preparing stratified splits...');
    try {
      const trained = await trainAllModels(
        preparedSplit,
        hyperparams,
        wranglingConfig.randomState,
        (status, progress) => {
          setTrainingStatus(status);
          setTrainingProgress(progress);
        }
      );
      setModels(trained);
    } finally {
      setIsTraining(false);
    }
  }, [preparedSplit, hyperparams, wranglingConfig.randomState]);

  // Run one initial real training pass so Home Dashboard displays live computed accuracy immediately
  useEffect(() => {
    if (!initialTrainStarted.current) {
      initialTrainStarted.current = true;
      void runTraining();
    }
  }, [runTraining]);

  const bestModel = useMemo(() => (models ? getBestModel(models) : null), [models]);

  const handleReplaceDataset = (next: RawDataset) => {
    setDataset(next);
    setModels(null);
  };

  const handleResetSample = () => {
    setDataset(generateUciSchemaSampleDataset(42));
    setModels(null);
  };

  const handleUpdateWrangling = (next: WranglingConfig) => {
    setWranglingConfig(next);
    setModels(null);
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      datasetName={dataset.name}
      sourceType={dataset.sourceType}
    >
      {activePage === 'home' && (
        <HomePage
          dataset={dataset}
          bestModel={bestModel}
          models={models}
          onNavigate={setActivePage}
        />
      )}
      {activePage === 'dataset' && (
        <DatasetPage
          dataset={dataset}
          onReplaceDataset={handleReplaceDataset}
          onResetSample={handleResetSample}
        />
      )}
      {activePage === 'wrangling' && (
        <WranglingPage
          dataset={dataset}
          config={wranglingConfig}
          split={preparedSplit}
          onUpdateConfig={handleUpdateWrangling}
          onProceedToModels={() => setActivePage('models')}
        />
      )}
      {activePage === 'models' && (
        <ModelsPage
          split={preparedSplit}
          hyperparams={hyperparams}
          onUpdateHyperparams={setHyperparams}
          models={models}
          isTraining={isTraining}
          trainingStatus={trainingStatus}
          trainingProgress={trainingProgress}
          onTrainAll={() => void runTraining()}
        />
      )}
      {activePage === 'prediction' && (
        <PredictionPage
          dataset={dataset}
          split={preparedSplit}
          models={models}
          onGoToModels={() => setActivePage('models')}
        />
      )}
      {activePage === 'about' && <AboutPage />}
      {activePage === 'flask-code' && <FlaskCodePage />}
    </Layout>
  );
}
