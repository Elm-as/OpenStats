export type CanvasCategoryKey = 'source' | 'preparation' | 'stats' | 'tests' | 'ml';
export type CanvasPortType = 'dataset' | 'stats' | 'model' | 'report';

export interface CanvasCategoryMeta {
  key: CanvasCategoryKey;
  label: string;
  color: string;
  outPortType: CanvasPortType;
  outPortLabel: string;
  outPortColor: string;
}

/**
 * Les 5 catégories canoniques du Canvas Nodal, calées sur la palette
 * « instrument de laboratoire » (sans indigo, violet ni cyan néon).
 */
export const CANVAS_CATEGORIES: Record<CanvasCategoryKey, CanvasCategoryMeta> = {
  source: {
    key: 'source',
    label: 'Source',
    color: 'var(--ui-type-binary)',
    outPortType: 'dataset',
    outPortLabel: 'Sortie : jeu de données',
    outPortColor: 'var(--ui-type-binary)',
  },
  preparation: {
    key: 'preparation',
    label: 'Préparation',
    color: 'var(--ui-type-categorical)',
    outPortType: 'dataset',
    outPortLabel: 'Sortie : données préparées',
    outPortColor: 'var(--ui-type-categorical)',
  },
  stats: {
    key: 'stats',
    label: 'Décrire',
    color: 'var(--ui-accent)',
    outPortType: 'stats',
    outPortLabel: 'Sortie : table statistique',
    outPortColor: 'var(--ui-accent)',
  },
  tests: {
    key: 'tests',
    label: 'Tests statistiques',
    color: 'var(--ui-type-temporal)',
    outPortType: 'report',
    outPortLabel: 'Sortie : résultat de test',
    outPortColor: 'var(--ui-type-temporal)',
  },
  ml: {
    key: 'ml',
    label: 'Modèles',
    color: 'var(--ui-type-discrete)',
    outPortType: 'model',
    outPortLabel: 'Sortie : modèle & prévisions',
    outPortColor: 'var(--ui-type-discrete)',
  },
};

export const INPUT_PORT_META = {
  type: 'dataset' as CanvasPortType,
  label: 'Entrée : jeu de données',
  color: 'var(--ui-type-binary)',
};

/**
 * Déduit la catégorie canonique d'un nœud à partir de son libellé affiché
 * afin d'unifier les couleurs d'en-tête et le typage des ports.
 */
export function resolveCategoryFromTitle(title: string): CanvasCategoryMeta {
  const low = title.toLowerCase();
  if (low.includes('source') || low.includes('dataset') || low.includes('sql')) {
    return CANVAS_CATEGORIES.source;
  }
  if (
    low.includes('type')
    || low.includes('nettoyage')
    || low.includes('transform')
    || low.includes('calcul')
    || low.includes('python')
  ) {
    return CANVAS_CATEGORIES.preparation;
  }
  if (
    low.includes('test')
    || low.includes('anova')
    || low.includes('moyenne')
    || low.includes('indépendance')
    || low.includes('puissance')
    || low.includes('équivalence')
    || low.includes('stationnarité')
    || low.includes('normalité')
    || low.includes('chow')
    || low.includes('granger')
    || low.includes('cointégration')
    || low.includes('causal')
  ) {
    return CANVAS_CATEGORIES.tests;
  }
  if (
    low.includes('régression')
    || low.includes('regression')
    || low.includes('classif')
    || low.includes('shap')
    || low.includes('cluster')
    || low.includes('arima')
    || low.includes('var')
    || low.includes('garch')
    || low.includes('survie')
    || low.includes('panel')
    || low.includes('poisson')
    || low.includes('quantile')
    || low.includes('manifold')
    || low.includes('simulation')
    || low.includes('ia')
  ) {
    return CANVAS_CATEGORIES.ml;
  }
  return CANVAS_CATEGORIES.stats;
}
