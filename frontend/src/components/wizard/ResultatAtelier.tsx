import { StatisticalTestsResultView, BootstrapResultView } from '../canvas/results/StatisticalTestsResultView';
import {
  ExplainabilityResultView,
  ManifoldResultView,
  ClusteringResultView,
} from '../canvas/results/ModelingResultView';
import { HierarchicalClusteringResultView } from '../canvas/results/HierarchicalClusteringResultView';
import { TimeSeriesResultView } from '../canvas/results/TimeSeriesResultView';
import { AnalyticResultView } from '../canvas/results/AnalyticResultView';

/** Analyses de l'Atelier proposées dans Analyser : mêmes vues de résultat que les blocs. */
const SERIES = new Set(['granger', 'cointegration', 'tsDecomposition', 'chowTest', 'outliers', 'garch']);

export const CLES_VUE_ATELIER = new Set([
  ...SERIES,
  'bootstrap', 'testNormality', 'clustering', 'hierarchicalClustering',
  'explainability', 'manifold', 'regressionDiagnostics', 'countModel',
]);

export function ResultatAtelier({ cle, resultData }: { cle: string; resultData: any }) {
  if (SERIES.has(cle)) return <TimeSeriesResultView nodeType={cle} resultData={resultData} />;
  if (cle === 'bootstrap') return <BootstrapResultView resultData={resultData} />;
  if (cle === 'testNormality') return <StatisticalTestsResultView nodeType={cle} resultData={resultData} />;
  if (cle === 'clustering') return <ClusteringResultView resultData={resultData} />;
  if (cle === 'hierarchicalClustering') return <HierarchicalClusteringResultView resultData={resultData} />;
  if (cle === 'explainability') return <ExplainabilityResultView resultData={resultData} />;
  if (cle === 'manifold') return <ManifoldResultView resultData={resultData} />;
  if (cle === 'regressionDiagnostics') {
    return <AnalyticResultView resultData={resultData} titre="Diagnostics de régression" couleur="#ef4444" />;
  }
  return <AnalyticResultView resultData={resultData} titre="Modèle de comptage" couleur="#14b8a6" />;
}
