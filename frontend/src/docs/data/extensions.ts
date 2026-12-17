import { AnalysisDoc } from '../types';

export const EXTENSIONS_ANALYSES: AnalysisDoc[] = [
  {
    id: 'chart-builder-custom',
    title: 'Constructeur de graphiques personnalisés',
    category: 'descriptive',
    categoryLabel: 'Visualisation',
    summary: 'Générez des graphiques haute définition entièrement configurables : courbes, histogrammes, boxplots, nuages de points (scatter), barres et heatmaps. Prérequis : >= 1 variable.',
    useCase: 'Créer des visuels clairs et esthétiques pour des présentations de direction ou des rapports de recherche.',
    assumptions: ['Sélection des types de graphiques adaptée aux types des variables (numérique vs catégorielle)'],
    formulaTitle: 'Formulations de l\'Histogramme et du Boxplot (IQR)',
    formulaTex: '\\text{Bin Width} = \\frac{3.5 \\cdot s}{n^{1/3}}, \\quad \\text{Moustaches Boxplot} = [Q_1 - 1.5 \\cdot \\text{IQR}, \\, Q_3 + 1.5 \\cdot \\text{IQR}]',
    variables: [
      { symbol: 'n', label: 'Taille de l\'échantillon (Règle de Scott pour les bacs d\'histogramme)' },
      { symbol: 'Q_1, Q_3', label: '1er et 3ème quartiles de la distribution' },
      { symbol: '\\text{IQR}', label: 'Écart interquartile (Q3 - Q1)' },
    ],
    formulaNote: 'Les points situés au-delà des moustaches [Q1 - 1.5 IQR, Q3 + 1.5 IQR] sont identifiés comme des valeurs potentiellement aberrantes (outliers).',
    interpretationGuide: [
      {
        metric: 'Visualisation des Outliers',
        description: 'Détection visuelle immédiate des points anormaux.',
        decisionRule: 'Permet de valider visuellement si les données doivent faire l\'objet d\'une winsorisation ou d\'un nettoyage.',
      },
    ],
    practicalExample: {
      context: 'Exploration de la distribution des revenus avec un histogramme et une courbe de densité estimée (KDE).',
      sampleResult: 'Visualisation claire d\'un pic à 250 000 FCFA avec une longue traîne à droite.',
      conclusion: 'Le graphique confirme l\'asymétrie positive et justifie le passage au logarithme.',
    },
  },

  {
    id: 'ai-python-script-extensions',
    title: 'Extensions et scripts IA (Python et R)',
    category: 'simulation',
    categoryLabel: 'Extensions IA',
    summary: 'Concevez et exécutez vos propres méthodes d\'analyse personnalisées en Python ou R. Idéal pour répondre à des besoins métier spécifiques non couvers par défaut. Prérequis : Compte actif.',
    useCase: 'Implémenter un algorithme propriétaire de scoring ou appliquer un traitement spécifique non standard.',
    assumptions: ['Script exécuté dans un environnement Python/R isolé et sécurisé avec accès aux librairies pandas, numpy, scipy, statsmodels, scikit-learn'],
    formulaTitle: 'Interface de Pipeline de Script Utilisateur',
    formulaTex: 'f_{\\text{custom}}(D_{\\text{input}}) \\longrightarrow \\{D_{\\text{output}}, \\text{Metrics}, \\text{Plots}\\}',
    variables: [
      { symbol: 'D_{\\text{input}}', label: 'DataFrame d\'entrée injecté automatiquement par le pipeline' },
      { symbol: 'f_{\\text{custom}}', label: 'Fonction de transformation ou d\'analyse écrite par l\'utilisateur' },
    ],
    formulaNote: 'Génère automatiquement le code source reproductible et le Notebook Jupyter correspondant.',
    interpretationGuide: [
      {
        metric: 'Logs d\'exécution du Script',
        description: 'Vérification du code de retour et des sorties standard (stdout/stderr).',
        decisionRule: 'Garantit l\'intégrité et la reproductibilité du traitement personnalisé.',
      },
    ],
    practicalExample: {
      context: 'Exécution d\'un script Python sur-mesure d\'optimisation de portefeuille de Markowitz.',
      sampleResult: 'Calcul de la frontière efficiente et des poids optimaux de Sharpe Ratio.',
      conclusion: 'Le script personnalisé s\'est exécuté au sein du pipeline OpenStats et a intégré ses graphiques directement dans le rapport final.',
    },
  },
];
