import { Node, Edge } from '@xyflow/react';

export interface CanvasTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  nodes: Node[];
  edges: Edge[];
}

export const TEMPLATES: CanvasTemplate[] = [
  {
    id: 'blank',
    name: 'Canvas vierge',
    description: 'Partez de zéro et construisez votre propre pipeline d\'analyse.',
    icon: '',
    nodes: [],
    edges: [],
  },
  {
    id: 'sales_analysis',
    name: 'Analyse des ventes',
    description: 'Pipeline type pour nettoyer et analyser des données de ventes (corrélations, tendances).',
    icon: '',
    nodes: [
      { id: 'node_1', type: 'dataset', position: { x: 50, y: 150 }, data: { label: 'Source de données' } },
      { id: 'node_2', type: 'cleaning', position: { x: 300, y: 150 }, data: { label: 'Nettoyage des données' } },
      { id: 'node_3', type: 'descriptiveNumeric', position: { x: 550, y: 50 }, data: { label: 'Statistiques descriptives' } },
      { id: 'node_4', type: 'correlation', position: { x: 550, y: 250 }, data: { label: 'Analyse de corrélation' } },
      { id: 'node_5', type: 'insights', position: { x: 850, y: 150 }, data: { label: 'Génération insights IA' } },
      { id: 'node_6', type: 'output', position: { x: 1100, y: 150 }, data: { label: 'Export rapport PDF' } },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', type: 'animatedDataEdge' },
      { id: 'e2-3', source: 'node_2', target: 'node_3', type: 'animatedDataEdge' },
      { id: 'e2-4', source: 'node_2', target: 'node_4', type: 'animatedDataEdge' },
      { id: 'e3-5', source: 'node_3', target: 'node_5', type: 'animatedDataEdge' },
      { id: 'e4-5', source: 'node_4', target: 'node_5', type: 'animatedDataEdge' },
      { id: 'e5-6', source: 'node_5', target: 'node_6', type: 'animatedDataEdge' },
    ],
  },
  {
    id: 'student_project',
    name: 'Projet Étudiant',
    description: 'Idéal pour un mémoire ou un projet (ACP, statistiques, tests d\'hypothèses).',
    icon: '',
    nodes: [
      { id: 'node_1', type: 'dataset', position: { x: 50, y: 150 }, data: { label: 'Données étude' } },
      { id: 'node_2', type: 'typing', position: { x: 300, y: 150 }, data: { label: 'Vérification types' } },
      { id: 'node_3', type: 'pca', position: { x: 550, y: 50 }, data: { label: 'Analyse composantes principales' } },
      { id: 'node_4', type: 'testCompareMeans', position: { x: 550, y: 250 }, data: { label: 'Comparaison moyennes (T-Test)' } },
      { id: 'node_5', type: 'visualization', position: { x: 850, y: 150 }, data: { label: 'Génération graphiques' } },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e2-3', source: 'node_2', target: 'node_3', type: 'animatedDataEdge', data: { color: '#6366f1', speed: '2s', speedOffset: '1s' } },
      { id: 'e2-4', source: 'node_2', target: 'node_4', type: 'animatedDataEdge', data: { color: '#6366f1', speed: '2s', speedOffset: '1s' } },
      { id: 'e3-5', source: 'node_3', target: 'node_5', type: 'animatedDataEdge', data: { color: '#06b6d4', speed: '3s', speedOffset: '1.5s' } },
      { id: 'e4-5', source: 'node_4', target: 'node_5', type: 'animatedDataEdge', data: { color: '#ef4444', speed: '2.5s', speedOffset: '1.25s' } },
    ],
  },
  {
    id: 'quick_cleaning',
    name: 'Nettoyage rapide',
    description: 'Pipeline express : détection de types, nettoyage automatique, transformation et statistiques de contrôle.',
    icon: '',
    nodes: [
      { id: 'node_1', type: 'dataset', position: { x: 50, y: 150 }, data: { label: 'Fichier source' } },
      { id: 'node_2', type: 'typing', position: { x: 300, y: 150 }, data: { label: 'Détection de types' } },
      { id: 'node_3', type: 'cleaning', position: { x: 550, y: 80 }, data: { label: 'Nettoyage Auto', strategy: 'auto' } },
      { id: 'node_4', type: 'transform', position: { x: 550, y: 250 }, data: { label: 'Normalisation' } },
      { id: 'node_5', type: 'descriptiveNumeric', position: { x: 850, y: 150 }, data: { label: 'Statistiques de contrôle' } },
      { id: 'node_6', type: 'output', position: { x: 1100, y: 150 }, data: { label: 'Export résultat' } },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', type: 'animatedDataEdge', data: { color: '#10b981', speed: '2s', speedOffset: '1s' } },
      { id: 'e2-3', source: 'node_2', target: 'node_3', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e2-4', source: 'node_2', target: 'node_4', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e3-5', source: 'node_3', target: 'node_5', type: 'animatedDataEdge', data: { color: '#f59e0b', speed: '2s', speedOffset: '1s' } },
      { id: 'e4-5', source: 'node_4', target: 'node_5', type: 'animatedDataEdge', data: { color: '#ec4899', speed: '2s', speedOffset: '1s' } },
      { id: 'e5-6', source: 'node_5', target: 'node_6', type: 'animatedDataEdge', data: { color: '#10b981', speed: '1.5s', speedOffset: '0.75s' } },
    ],
  },
  {
    id: 'full_statistical_analysis',
    name: 'Analyse statistique complète',
    description: 'Pipeline exhaustif : détection de types, descriptif, corrélations, VIF, ACP, ACM, clustering, régression et classification.',
    icon: '',
    nodes: [
      { id: 'node_1', type: 'dataset', position: { x: 50, y: 280 }, data: { label: 'Source de données' } },
      { id: 'node_2', type: 'typing', position: { x: 260, y: 280 }, data: { label: 'Détection de types' } },
      { id: 'node_2b', type: 'cleaning', position: { x: 470, y: 280 }, data: { label: 'Nettoyage des données', mode: 'auto' } },
      { id: 'node_3', type: 'descriptiveNumeric', position: { x: 700, y: 120 }, data: { label: 'Stats descriptives (num.)' } },
      { id: 'node_4', type: 'descriptiveCategorical', position: { x: 700, y: 440 }, data: { label: 'Stats descriptives (cat.)' } },
      { id: 'node_5', type: 'correlation', position: { x: 950, y: 60 }, data: { label: 'Matrice de corrélation', method: 'pearson' } },
      { id: 'node_6', type: 'vif', position: { x: 950, y: 240 }, data: { label: 'VIF (Multicolinéarité)' } },
      { id: 'node_7', type: 'pca', position: { x: 1200, y: 60 }, data: { label: 'ACP', nComponents: 'auto' } },
      { id: 'node_8', type: 'mca', position: { x: 1200, y: 440 }, data: { label: 'ACM' } },
      { id: 'node_9', type: 'clustering', position: { x: 1450, y: 250 }, data: { label: 'Clustering', method: 'kmeans' } },
      { id: 'node_10', type: 'regression', position: { x: 1700, y: 150 }, data: { label: 'Régression', models: 'auto' } },
      { id: 'node_11', type: 'classification', position: { x: 1700, y: 380 }, data: { label: 'Classification', models: 'auto' } },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', type: 'animatedDataEdge', data: { color: '#10b981', speed: '2s', speedOffset: '1s' } },
      { id: 'e2-2b', source: 'node_2', target: 'node_2b', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e2b-3', source: 'node_2b', target: 'node_3', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e2b-4', source: 'node_2b', target: 'node_4', type: 'animatedDataEdge', data: { color: '#38bdf8', speed: '2s', speedOffset: '1s' } },
      { id: 'e3-5', source: 'node_3', target: 'node_5', type: 'animatedDataEdge', data: { color: '#3b82f6', speed: '2.5s', speedOffset: '1.25s' } },
      { id: 'e3-6', source: 'node_3', target: 'node_6', type: 'animatedDataEdge', data: { color: '#f97316', speed: '2.5s', speedOffset: '1.25s' } },
      { id: 'e5-7', source: 'node_5', target: 'node_7', type: 'animatedDataEdge', data: { color: '#06b6d4', speed: '3s', speedOffset: '1.5s' } },
      { id: 'e4-8', source: 'node_4', target: 'node_8', type: 'animatedDataEdge', data: { color: '#06b6d4', speed: '3s', speedOffset: '1.5s' } },
      { id: 'e6-9', source: 'node_6', target: 'node_9', type: 'animatedDataEdge', data: { color: '#06b6d4', speed: '2.5s', speedOffset: '1.25s' } },
      { id: 'e7-9', source: 'node_7', target: 'node_9', type: 'animatedDataEdge', data: { color: '#06b6d4', speed: '2.5s', speedOffset: '1.25s' } },
      { id: 'e9-10', source: 'node_9', target: 'node_10', type: 'animatedDataEdge', data: { color: '#8b5cf6', speed: '1.5s', speedOffset: '0.75s' } },
      { id: 'e9-11', source: 'node_9', target: 'node_11', type: 'animatedDataEdge', data: { color: '#8b5cf6', speed: '1.5s', speedOffset: '0.75s' } },
    ],
  },
];

const LOCAL_STORAGE_KEY = 'openstats_user_templates';

export const getUserTemplates = (): CanvasTemplate[] => {
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Failed to load user templates', err);
  }
  return [];
};

export interface SaveUserTemplateOptions {
  name: string;
  description: string;
  nodes: Node[];
  edges: Edge[];
}

export const saveUserTemplate = (opts: SaveUserTemplateOptions) => {
  const { name, description, nodes, edges } = opts;
  const existing = getUserTemplates();
  const newTemplate: CanvasTemplate = {
    id: `custom_${Date.now()}`,
    name,
    description,
    icon: '',
    nodes,
    edges,
  };
  const updated = [newTemplate, ...existing];
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  return newTemplate;
};
