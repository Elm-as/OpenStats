import type { AnalysisCapability } from '../../types';
import type { GlyphName } from '../viz/StatGlyph';

/**
 * Présentation d'une méthode dans le catalogue : pictogramme et nom court.
 * Le backend fournit des libellés longs ; on garde ici une forme lisible en fiche.
 */
const PRESENTATION: Record<string, { glyph: GlyphName; name?: string; detail?: string; rang?: number }> = {
  descriptive_numeric: { glyph: 'histogram', name: 'Descriptives numériques' },
  descriptive_categorical: { glyph: 'bars', name: 'Descriptives catégorielles' },
  correlation_pearson: { glyph: 'linear', name: 'Pearson' },
  correlation_spearman: { glyph: 'monotone', name: 'Spearman' },
  vif: { glyph: 'overlap', name: 'Variables redondantes (VIF)', detail: 'Vérifier que les variables explicatives ne disent pas la même chose avant un modèle', rang: 5 },
  test_compare_means: { glyph: 'boxplots' },
  test_correlation: { glyph: 'linear' },
  test_independence: { glyph: 'heatmap', name: 'Indépendance' },
  test_stationarity: { glyph: 'stationary', name: 'Stationnarité' },
  causal: { glyph: 'didLines' },
  powerAnalysis: { glyph: 'powerCurve', name: 'Puissance statistique' },
  equivalenceTest: { glyph: 'equivalence', name: 'Équivalence' },
  modeling_regression: { glyph: 'regression', name: 'Prédire un nombre', detail: 'Régression : un prix, un revenu, une note… à partir des autres variables', rang: 1 },
  modeling_classification: { glyph: 'classes', name: 'Prédire une catégorie', detail: 'Classification : oui ou non, un segment, un risque… à partir des autres variables', rang: 2 },
  survival: { glyph: 'survival', name: 'Analyse de survie', detail: 'Combien de temps avant un événement (départ d’un client, panne, rechute)', rang: 4 },
  panel: { glyph: 'panel', name: 'Données de panel', detail: 'Mêmes individus suivis sur plusieurs périodes (effets fixes ou aléatoires)', rang: 6 },
  quantileRegression: { glyph: 'quantile', name: 'Régression quantile', detail: 'Expliquer les valeurs basses, médianes ou hautes, pas seulement la moyenne', rang: 3 },
  pca: { glyph: 'biplot' },
  ca: { glyph: 'factorMap' },
  mca: { glyph: 'factorMap' },
  transforms: { glyph: 'transform', name: 'Transformations' },
  chart_builder: { glyph: 'chart', name: 'Constructeur de graphiques' },
  user_extension: { glyph: 'code', name: 'Scripts Python / R' },
  timeseries: { glyph: 'forecast', name: 'Séries univariées' },
  timeseries_multivariate: { glyph: 'forecast', name: 'Séries multivariées' },
  simulation: { glyph: 'regression', name: 'Simulation / prédiction' },
  scenarios: { glyph: 'tornado', name: 'Scénarios' },
  bootstrap: { glyph: 'histogram', name: 'Intervalle (bootstrap)' },
  outliers: { glyph: 'boxplots', name: 'Valeurs atypiques' },
  testNormality: { glyph: 'histogram', name: 'Normalité' },
  granger: { glyph: 'forecast', name: 'Causalité de Granger' },
  cointegration: { glyph: 'forecast', name: 'Cointégration' },
  chowTest: { glyph: 'forecast', name: 'Rupture (Chow)' },
  tsDecomposition: { glyph: 'forecast', name: 'Saisonnalité (STL)' },
  garch: { glyph: 'forecast', name: 'Volatilité (GARCH)' },
  regressionDiagnostics: { glyph: 'regression', name: 'Diagnostics de régression' },
  explainability: { glyph: 'regression', name: 'Explication (SHAP)' },
  countModel: { glyph: 'regression', name: 'Comptage (Poisson)' },
  clustering: { glyph: 'biplot', name: 'Groupes (k-means)' },
  hierarchicalClustering: { glyph: 'biplot', name: 'Groupes (CAH)' },
  manifold: { glyph: 'biplot', name: 'Projection (t-SNE)' },
};

/** « Nom (variantes) » ou « Nom — précision » → nom et sous-titre. */
function splitLabel(label: string): { name: string; detail: string | null } {
  const match = label.match(/^(.*?)\s*[(—:]\s*(.*?)\)?$/);
  return match ? { name: match[1], detail: match[2] || null } : { name: label, detail: null };
}

export interface MethodPresentation {
  glyph: GlyphName;
  name: string;
  detail: string;
}

/** Ordre d'affichage dans une famille : les méthodes les plus demandées d'abord. */
export function rangMethode(key: string): number {
  return PRESENTATION[key]?.rang ?? 50;
}

export function presentMethod(analysis: AnalysisCapability): MethodPresentation {
  const preset = PRESENTATION[analysis.key];
  const { name, detail } = splitLabel(analysis.label);
  const shownName = preset?.name ?? name;
  // Une précision déjà contenue dans le nom court n'apporte rien : on montre la description.
  const isRedundant = !detail || (preset?.name !== undefined && preset.name.toLowerCase().includes(detail.toLowerCase()));
  return {
    glyph: preset?.glyph ?? 'chart',
    name: shownName,
    detail: preset?.detail ?? (isRedundant ? analysis.description : detail),
  };
}
