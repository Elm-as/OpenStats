import {
  BarChart3,
  TrendingUp,
  AlertTriangle,
  GitCompare,
  Layers,
  PieChart,
  Link2,
  Grid3X3,
  Brain,
  Target,
  Sparkles,
  LineChart as LineChartIcon,
} from 'lucide-react';
import type { GlyphName } from '../viz/StatGlyph';

export type WizardStep = 'overview' | 'select' | 'configure' | 'results';

export interface CategoryMeta {
  label: string;
  icon: typeof BarChart3;
  /** Couleur de famille (token de la palette catégorielle). */
  tone: string;
  /** Phrase courte qui dit à quoi sert la famille. */
  blurb: string;
  /** Pictogramme de la famille dans le ruban. */
  glyph: GlyphName;
}

/**
 * Huit familles, chacune nommée par ce qu'on veut faire. Huit teintes
 * restent distinguables ; onze ne l'étaient pas.
 */
export const FAMILY_META: Record<string, CategoryMeta> = {
  decrire: { label: 'Décrire', icon: BarChart3, tone: 'var(--ui-fam-decrire)', blurb: 'Résumer chaque variable et construire des graphiques.', glyph: 'histogram' },
  relier: { label: 'Relier', icon: TrendingUp, tone: 'var(--ui-fam-relier)', blurb: 'Mesurer la force des liaisons entre variables.', glyph: 'linear' },
  comparer: { label: 'Comparer', icon: GitCompare, tone: 'var(--ui-fam-comparer)', blurb: 'Comparer des groupes, tester l’indépendance ou l’équivalence.', glyph: 'boxplots' },
  modeliser: { label: 'Modéliser', icon: Brain, tone: 'var(--ui-fam-modeliser)', blurb: 'Expliquer ou prédire une variable, puis contrôler le modèle.', glyph: 'regression' },
  reduire: { label: 'Réduire et grouper', icon: Layers, tone: 'var(--ui-fam-reduire)', blurb: 'Résumer beaucoup de variables en quelques axes : ACP, AFC, ACM.', glyph: 'biplot' },
  temps: { label: 'Temps', icon: LineChartIcon, tone: 'var(--ui-fam-temps)', blurb: 'Tendance, saisonnalité, prévision ARIMA et VAR.', glyph: 'forecast' },
  simuler: { label: 'Simuler', icon: Target, tone: 'var(--ui-fam-simuler)', blurb: 'Scénarios, Monte Carlo et prédiction contrefactuelle.', glyph: 'tornado' },
  code: { label: 'Scripts et extensions', icon: Sparkles, tone: 'var(--ui-fam-code)', blurb: 'Scripts Python ou R et extensions assistées.', glyph: 'code' },
};

/** Catégorie du moteur → famille du catalogue. Les transformations vivent dans Données › Nettoyer. */
export const FAMILY_OF: Record<string, string> = {
  descriptive: 'decrire',
  visualization: 'decrire',
  correlation: 'relier',
  hypothesis: 'comparer',
  modeling: 'modeliser',
  diagnostic: 'modeliser',
  factorielle: 'reduire',
  timeseries: 'temps',
  simulation: 'simuler',
  extension: 'code',
  transformation: 'decrire',
};

/** Présentation d'une catégorie du moteur ou d'une famille, selon la clé reçue. */
export const CATEGORY_META: Record<string, CategoryMeta> = {
  ...Object.fromEntries(Object.entries(FAMILY_OF).map(([category, family]) => [category, FAMILY_META[family]])),
  ...FAMILY_META,
};

export const ICON_MAP: Record<string, typeof BarChart3> = {
  bar_chart: BarChart3,
  pie_chart: PieChart,
  trending_up: TrendingUp,
  alert_triangle: AlertTriangle,
  git_compare: GitCompare,
  link: Link2,
  grid: Grid3X3,
  layers: Layers,
};

/** Nombre au format français (virgule décimale, milliers séparés). */
export function fmt(val: number | undefined): string {
  return fmtMetric(val);
}

/** Métrique lisible : milliers groupés sans décimales, petites valeurs à 3 décimales. */
export function fmtMetric(val: number | undefined | null): string {
  if (val == null || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  if (abs >= 1000) return val.toLocaleString('fr-FR', { maximumFractionDigits: 0 });
  if (abs >= 100) return val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return val.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

export function getModelsForType(analysisKey: string) {
  const regression = [
    { key: 'linear_regression', label: 'Régression linéaire (OLS)' },
    { key: 'ridge', label: 'Ridge (L2)' },
    { key: 'lasso', label: 'Lasso (L1)' },
    { key: 'elasticnet', label: 'ElasticNet' },
    { key: 'polynomial_regression', label: 'Régression polynomiale' },
    { key: 'decision_tree', label: 'Arbre de décision' },
    { key: 'random_forest', label: 'Random Forest' },
    { key: 'gradient_boosting', label: 'Gradient Boosting' },
    { key: 'xgboost', label: 'XGBoost' },
    { key: 'lightgbm', label: 'LightGBM' },
    { key: 'svr', label: 'SVR (SVM Régression)' },
    { key: 'knn', label: 'K-Plus proches voisins' },
  ];
  const classification = [
    { key: 'logistic_regression', label: 'Régression logistique' },
    { key: 'decision_tree', label: 'Arbre de décision' },
    { key: 'random_forest', label: 'Random Forest' },
    { key: 'gradient_boosting', label: 'Gradient Boosting' },
    { key: 'adaboost', label: 'AdaBoost' },
    { key: 'xgboost', label: 'XGBoost' },
    { key: 'lightgbm', label: 'LightGBM' },
    { key: 'svm', label: 'Support Vector Machine (SVM)' },
    { key: 'knn', label: 'K-Plus proches voisins' },
    { key: 'lda', label: 'Analyse discriminante linéaire (LDA)' },
    { key: 'qda', label: 'Analyse discriminante quadratique (QDA)' },
  ];
  return analysisKey === 'modeling_regression' ? regression : classification;
}
