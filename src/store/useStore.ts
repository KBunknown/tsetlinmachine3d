import { create } from 'zustand';
import type { RawTable, HyperParams, RegressionMetrics, PredictionView } from '../ml/types';
import { preprocess, validateTarget, type Dataset, type TargetValidation } from '../ml/preprocess';
import { parseFile } from '../data/parse';
import { makeSampleDataset, SAMPLE_TARGET } from '../data/sampleData';
import {
  SearchContext,
  createOptimizer,
  positionToHP,
  trainAndScore,
  DEFAULT_HP,
} from '../ml/search';
import type { Optimizer, OptimizerKey, OptimizerSnapshot } from '../ml/optimizers/types';
import { RTM } from '../ml/rtm';
import { encodeMatrix, literalNames, type Binarizer } from '../ml/binarize';
import { regressionMetrics } from '../ml/metrics';

export type Phase = 'empty' | 'preview' | 'ready' | 'running' | 'paused' | 'done';
export type VizSource = 'baseline' | 'optimised';

interface TrainedModel {
  rtm: RTM;
  bin: Binarizer;
  encTest: Uint8Array[];
  preds: number[];
  hp: HyperParams;
  metrics: RegressionMetrics;
}

interface ConvergencePoint {
  iter: number;
  bestRmse: number;
}

interface StoreState {
  // ---- data ----
  rawTable: RawTable | null;
  fileName: string | null;
  targetIndex: number | null;
  targetValidation: TargetValidation | null;
  dataset: Dataset | null;

  // ---- config ----
  testSplit: number;
  seed: number;
  optimizerKey: OptimizerKey;
  speed: number; // steps per second
  maxIterations: number;
  showPreview: boolean;

  // ---- run state ----
  phase: Phase;
  iteration: number;
  snapshot: OptimizerSnapshot | null;
  convergence: ConvergencePoint[];
  busy: boolean;
  caption: string;
  uiError: string | null;

  // ---- models / results ----
  baseline: TrainedModel | null;
  optimised: TrainedModel | null;
  vizSource: VizSource;
  sampleIndex: number;
  predictionView: PredictionView | null;

  // ---- non-reactive engine refs ----
  _ctx: SearchContext | null;
  _optimizer: Optimizer | null;

  // ---- actions ----
  loadSample: () => Promise<void>;
  loadFile: (file: File) => Promise<void>;
  setTargetIndex: (i: number) => void;
  confirmTarget: () => Promise<void>;
  setOptimizer: (k: OptimizerKey) => void;
  setTestSplit: (v: number) => void;
  setSeed: (v: number) => void;
  setSpeed: (v: number) => void;
  setMaxIterations: (v: number) => void;
  openPreview: () => void;
  closePreview: () => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  tick: () => boolean; // returns true if more steps remain
  _finalize: () => void; // internal: train optimised model + metrics
  setSampleIndex: (i: number) => void;
  setVizSource: (s: VizSource) => void;
  dismissError: () => void;
}

function buildTrainedModel(dataset: Dataset, hp: HyperParams, seed: number): TrainedModel {
  const { rtm, bin, encTest, preds } = trainAndScore(dataset, hp, seed);
  const metrics = regressionMetrics(dataset.yTest, preds);
  return { rtm, bin, encTest, preds, hp, metrics };
}

function computeView(
  model: TrainedModel,
  dataset: Dataset,
  sampleIndex: number,
): PredictionView {
  const names = literalNames(model.bin);
  const lits =
    model.encTest[sampleIndex] ?? encodeMatrix(model.bin, [dataset.xTest[0]])[0];
  const trueValue = dataset.yTest[sampleIndex] ?? dataset.yTest[0];
  return model.rtm.getView(lits, names, trueValue);
}

export const useStore = create<StoreState>((set, get) => ({
  rawTable: null,
  fileName: null,
  targetIndex: null,
  targetValidation: null,
  dataset: null,

  testSplit: 0.2,
  seed: 42,
  optimizerKey: 'gwo',
  speed: 3,
  maxIterations: 40,
  showPreview: false,

  phase: 'empty',
  iteration: 0,
  snapshot: null,
  convergence: [],
  busy: false,
  caption: 'Upload a dataset, or load the demo, to begin.',
  uiError: null,

  baseline: null,
  optimised: null,
  vizSource: 'baseline',
  sampleIndex: 0,
  predictionView: null,

  _ctx: null,
  _optimizer: null,

  loadSample: async () => {
    const raw = makeSampleDataset();
    const targetIndex = raw.columns.indexOf(SAMPLE_TARGET);
    set({
      rawTable: raw,
      fileName: 'demo · energy_efficiency.csv',
      targetIndex,
      targetValidation: validateTarget(raw, targetIndex),
      phase: 'preview',
      showPreview: true,
      caption: 'Demo dataset loaded. Confirm the target column to preprocess.',
      uiError: null,
    });
  },

  loadFile: async (file: File) => {
    set({ busy: true, uiError: null });
    try {
      const raw = await parseFile(file);
      if (raw.columns.length < 2) {
        throw new Error('Need at least two columns (features + a target).');
      }
      // Guess a target: last numeric column that validates.
      let targetIndex = raw.columns.length - 1;
      for (let i = raw.columns.length - 1; i >= 0; i--) {
        if (validateTarget(raw, i).ok) {
          targetIndex = i;
          break;
        }
      }
      set({
        rawTable: raw,
        fileName: file.name,
        targetIndex,
        targetValidation: validateTarget(raw, targetIndex),
        phase: 'preview',
        showPreview: true,
        caption: 'Dataset parsed. Choose your target column, then preprocess.',
        busy: false,
      });
    } catch (e) {
      set({ busy: false, uiError: (e as Error).message });
    }
  },

  setTargetIndex: (i) => {
    const raw = get().rawTable;
    if (!raw) return;
    set({ targetIndex: i, targetValidation: validateTarget(raw, i) });
  },

  confirmTarget: async () => {
    const { rawTable, targetIndex, testSplit, seed } = get();
    if (!rawTable || targetIndex === null) return;
    const validation = validateTarget(rawTable, targetIndex);
    if (!validation.ok) {
      set({ uiError: validation.reason ?? 'Target is not suitable for regression.' });
      return;
    }
    set({ busy: true, caption: 'Preprocessing — split, impute, encode, booleanize…' });
    // Defer so the UI can paint the busy state.
    await new Promise((r) => setTimeout(r, 30));
    try {
      const dataset = preprocess(rawTable, targetIndex, { testSplit, seed });
      const baseline = buildTrainedModel(dataset, DEFAULT_HP, seed);
      const ctx = new SearchContext(dataset, seed);
      const view = computeView(baseline, dataset, 0);
      set({
        dataset,
        baseline,
        optimised: null,
        _ctx: ctx,
        _optimizer: null,
        phase: 'ready',
        iteration: 0,
        snapshot: null,
        convergence: [],
        vizSource: 'baseline',
        sampleIndex: 0,
        predictionView: view,
        busy: false,
        showPreview: false,
        caption: 'Baseline RTM trained. Pick an optimiser and press Run.',
      });
    } catch (e) {
      set({ busy: false, uiError: (e as Error).message });
    }
  },

  setOptimizer: (k) => set({ optimizerKey: k }),
  setTestSplit: (v) => {
    set({ testSplit: v });
    if (get().dataset) get().confirmTarget();
  },
  setSeed: (v) => {
    set({ seed: v });
    if (get().dataset) get().confirmTarget();
  },
  setSpeed: (v) => set({ speed: v }),
  setMaxIterations: (v) => set({ maxIterations: v }),
  openPreview: () => set({ showPreview: true }),
  closePreview: () => set({ showPreview: false }),

  start: () => {
    const { dataset, _ctx, optimizerKey, seed, phase } = get();
    if (!dataset || !_ctx) return;
    let optimizer = get()._optimizer;
    // (Re)create the optimiser if none exists or we are starting fresh.
    if (!optimizer || phase === 'ready' || phase === 'done') {
      const evaluate = _ctx.makeEvaluator();
      optimizer = createOptimizer(optimizerKey, evaluate, seed);
      const snap = optimizer.snapshot();
      set({
        _optimizer: optimizer,
        snapshot: snap,
        iteration: 0,
        convergence: [{ iter: 0, bestRmse: snap.best.rmse }],
      });
    }
    set({ phase: 'running', caption: captionForOptimizer(optimizerKey) });
  },

  pause: () => {
    if (get().phase === 'running') set({ phase: 'paused', caption: 'Paused.' });
  },

  reset: () => {
    const { dataset, baseline } = get();
    set({
      _optimizer: null,
      optimised: null,
      snapshot: null,
      iteration: 0,
      convergence: [],
      vizSource: 'baseline',
      phase: dataset ? 'ready' : 'empty',
      predictionView:
        dataset && baseline ? computeView(baseline, dataset, get().sampleIndex) : null,
      caption: dataset ? 'Reset. Pick an optimiser and press Run.' : 'Upload a dataset to begin.',
    });
  },

  tick: () => {
    const { _optimizer, maxIterations, iteration, optimizerKey } = get();
    if (!_optimizer) return false;
    // Baseline does not iterate — just finalise immediately.
    if (optimizerKey === 'baseline') {
      get()._finalize();
      return false;
    }
    const snap = _optimizer.step();
    const nextIter = iteration + 1;
    const conv = [...get().convergence, { iter: nextIter, bestRmse: snap.best.rmse }];
    set({ snapshot: snap, iteration: nextIter, convergence: conv });
    if (nextIter >= maxIterations) {
      get()._finalize();
      return false;
    }
    return true;
  },

  _finalize: () => {
    const { dataset, _optimizer, seed, sampleIndex } = get();
    if (!dataset || !_optimizer) return;
    set({ busy: true, caption: 'Training the optimised RTM on the full dataset…' });
    setTimeout(() => {
      const bestHP = positionToHP(_optimizer.best.position);
      const optimised = buildTrainedModel(dataset, bestHP, seed);
      const view = computeView(optimised, dataset, sampleIndex);
      set({
        optimised,
        vizSource: 'optimised',
        predictionView: view,
        phase: 'done',
        busy: false,
        caption: 'Optimisation complete — compare baseline vs optimised on the right.',
      });
    }, 30);
  },

  setSampleIndex: (i) => {
    const { dataset, vizSource, baseline, optimised } = get();
    if (!dataset) return;
    const model = vizSource === 'optimised' && optimised ? optimised : baseline;
    if (!model) return;
    const clamped = Math.max(0, Math.min(dataset.xTest.length - 1, i));
    set({ sampleIndex: clamped, predictionView: computeView(model, dataset, clamped) });
  },

  setVizSource: (s) => {
    const { dataset, baseline, optimised, sampleIndex } = get();
    if (!dataset) return;
    const model = s === 'optimised' && optimised ? optimised : baseline;
    if (!model) return;
    set({ vizSource: s, predictionView: computeView(model, dataset, sampleIndex) });
  },

  dismissError: () => set({ uiError: null }),
}));

function captionForOptimizer(key: OptimizerKey): string {
  switch (key) {
    case 'bat':
      return 'Bats echolocate across the hyperparameter landscape, homing on the best.';
    case 'sa':
      return 'A single point explores, cooling as it settles toward a good minimum.';
    case 'whale':
      return 'Whales spiral inward, encircling the most promising hyperparameters.';
    case 'gwo':
      return 'Alpha, beta and delta wolves lead the pack toward better hyperparameters.';
    case 'de':
      return 'Difference vectors mutate candidates; fitter trials replace their targets.';
    case 'bayesian':
      return 'A surrogate model samples where reward or uncertainty is highest.';
    default:
      return 'Evaluating the baseline configuration.';
  }
}
