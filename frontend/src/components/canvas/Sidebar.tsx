import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  Grid3x3, Hash, SlidersHorizontal, Stethoscope, Gauge, Equal,
  Database, LineChart, Brain, FileOutput, Eraser, BarChart2,
  Type, Activity, Layers, Wand2, PlayCircle, PieChart, TrendingUp,
  Link2, AlertTriangle, GitCompare, Grid3X3, Sparkles, Target,
  Shuffle, FlaskConical, Zap, Code2, FileBarChart, Radar, Search,
} from 'lucide-react';
import { CANVAS_CATEGORIES, type CanvasCategoryKey } from './canvasCategories';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';

interface SidebarItem {
  type: string;
  label: string;
  icon: React.ElementType;
}

interface SidebarGroup {
  category: CanvasCategoryKey;
  items: SidebarItem[];
}

const SIDEBAR_GROUPS: readonly SidebarGroup[] = [
  {
    category: 'source',
    items: [
      { type: 'dataset', label: 'Source de données', icon: Database },
      { type: 'sql', label: 'Requête SQL', icon: Database },
    ],
  },
  {
    category: 'preparation',
    items: [
      { type: 'typing', label: 'Types des variables', icon: Type },
      { type: 'cleaning', label: 'Nettoyage', icon: Eraser },
      { type: 'transform', label: 'Transformation', icon: Wand2 },
      { type: 'computeVariable', label: 'Variable calculée', icon: Code2 },
      { type: 'python', label: 'Script Python', icon: Code2 },
    ],
  },
  {
    category: 'stats',
    items: [
      { type: 'descriptiveNumeric', label: 'Résumé numérique', icon: BarChart2 },
      { type: 'descriptiveCategorical', label: 'Résumé catégoriel', icon: PieChart },
      { type: 'bootstrap', label: 'Intervalle (bootstrap)', icon: FlaskConical },
      { type: 'correlation', label: 'Matrice de corrélation', icon: TrendingUp },
      { type: 'vif', label: 'Redondance (VIF)', icon: AlertTriangle },
      { type: 'outliers', label: 'Valeurs atypiques', icon: AlertTriangle },
      { type: 'pca', label: 'ACP', icon: Layers },
      { type: 'ca', label: 'AFC', icon: Grid3X3 },
      { type: 'mca', label: 'ACM', icon: Layers },
      { type: 'visualization', label: 'Graphique', icon: FileBarChart },
      { type: 'insights', label: 'Constats rédigés', icon: Zap },
      { type: 'output', label: 'Rapport et export', icon: FileOutput },
    ],
  },
  {
    category: 'tests',
    items: [
      { type: 'testCompareMeans', label: 'Comparer des moyennes', icon: GitCompare },
      { type: 'testAnova', label: 'ANOVA, Kruskal-Wallis', icon: GitCompare },
      { type: 'testCorrelation', label: 'Test de corrélation', icon: Link2 },
      { type: 'testIndependence', label: 'Test d’indépendance', icon: Grid3X3 },
      { type: 'powerAnalysis', label: 'Puissance et effet', icon: Gauge },
      { type: 'equivalenceTest', label: 'Équivalence (TOST)', icon: Equal },
      { type: 'testStationarity', label: 'Stationnarité', icon: Activity },
      { type: 'testNormality', label: 'Normalité', icon: Activity },
      { type: 'granger', label: 'Causalité de Granger', icon: Shuffle },
      { type: 'cointegration', label: 'Cointégration', icon: Shuffle },
      { type: 'chowTest', label: 'Rupture (Chow)', icon: Shuffle },
      { type: 'causal', label: 'Effet causal (PSM, DiD)', icon: GitCompare },
    ],
  },
  {
    category: 'ml',
    items: [
      { type: 'regression', label: 'Régression', icon: TrendingUp },
      { type: 'classification', label: 'Classification', icon: Target },
      { type: 'explainability', label: 'Explication (SHAP)', icon: Target },
      { type: 'regressionDiagnostics', label: 'Diagnostics', icon: Stethoscope },
      { type: 'clustering', label: 'Groupes (k-means)', icon: Radar },
      { type: 'hierarchicalClustering', label: 'Groupes (CAH)', icon: Radar },
      { type: 'timeseries', label: 'Prévision (ARIMA)', icon: LineChart },
      { type: 'tsDecomposition', label: 'Saisonnalité (STL)', icon: LineChart },
      { type: 'garch', label: 'Volatilité (GARCH)', icon: TrendingUp },
      { type: 'multivariateTimeseries', label: 'Plusieurs séries (VAR)', icon: Shuffle },
      { type: 'panel', label: 'Panel (FE / RE)', icon: Grid3x3 },
      { type: 'countModel', label: 'Comptage (Poisson)', icon: Hash },
      { type: 'quantileRegression', label: 'Régression quantile', icon: SlidersHorizontal },
      { type: 'survival', label: 'Survie (KM, Cox)', icon: Activity },
      { type: 'manifold', label: 'Projection (t-SNE)', icon: Layers },
      { type: 'simulation', label: 'Scénarios', icon: PlayCircle },
      { type: 'ai', label: 'Assistant IA', icon: Brain },
      { type: 'extension', label: 'Extension IA', icon: Sparkles },
    ],
  },
];

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const OPEN_KEY = 'openstats_canvas_open_families';
// Ouvert au départ : de quoi construire un premier flux, sans tout déplier.
const DEFAULT_OPEN: CanvasCategoryKey[] = ['source', 'stats'];

function readOpen(): Set<CanvasCategoryKey> {
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null');
    if (Array.isArray(saved)) return new Set(saved);
  } catch { /* préférence illisible : valeurs par défaut */ }
  return new Set(DEFAULT_OPEN);
}

function BlockItem({ item, color }: { item: SidebarItem; color: string }) {
  const Icon = item.icon;
  return (
    <li
      draggable
      onDragStart={event => {
        event.dataTransfer.setData('application/reactflow', item.type);
        event.dataTransfer.effectAllowed = 'move';
      }}
      className="os-blocks-item"
      title={`Glisser « ${item.label} » sur le canvas`}
    >
      <Icon aria-hidden="true" style={{ color }} />
      <span>{item.label}</span>
    </li>
  );
}

/**
 * Palette latérale du Canvas : recherche, puis familles repliables.
 * Toutes les familles restent visibles ; on ouvre celles dont on a besoin
 * (choix mémorisé), la recherche parcourt tous les blocs.
 */
export default function Sidebar() {
  const [open, setOpen] = useState<Set<CanvasCategoryKey>>(readOpen);
  const [query, setQuery] = useState('');
  const needle = normalize(query.trim());

  const toggle = (category: CanvasCategoryKey) => setOpen(prev => {
    const next = new Set(prev);
    if (next.has(category)) next.delete(category); else next.add(category);
    localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
    return next;
  });

  const groups = SIDEBAR_GROUPS.map(group => ({
    ...group,
    items: needle ? group.items.filter(item => normalize(item.label).includes(needle)) : group.items,
  })).filter(group => !needle || group.items.length > 0);

  return (
    <aside className="os-blocks" aria-label="Palette des blocs du pipeline">
      <label className="os-blocks-search">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Chercher un bloc…"
          aria-label="Chercher un bloc"
        />
      </label>

      <div className="os-blocks-list ui-scroll">
        {groups.map(group => {
          const meta = CANVAS_CATEGORIES[group.category];
          const expanded = needle !== '' || open.has(group.category);
          return (
            <section key={group.category} className="os-blocks-group" style={{ '--family': meta.color } as React.CSSProperties}>
              <button
                type="button"
                className="os-blocks-family ui-focusable"
                aria-expanded={expanded}
                onClick={() => toggle(group.category)}
                disabled={needle !== ''}
              >
                <ChevronRight aria-hidden="true" />
                {meta.label}
                <span>{group.items.length}</span>
              </button>
              {expanded && (
                <ul>
                  {group.items.map(item => <BlockItem key={item.type} item={item} color={meta.color} />)}
                </ul>
              )}
            </section>
          );
        })}
        {groups.length === 0 && <p className="os-blocks-empty">Aucun bloc ne correspond.</p>}
      </div>
      <PoigneeLargeur variable="--os-w-blocs" defaut={224} max={460} label="Régler la largeur de la palette de blocs" />
    </aside>
  );
}
