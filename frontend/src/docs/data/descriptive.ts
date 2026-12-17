import { AnalysisDoc } from '../types';

export const DESCRIPTIVE_ANALYSES: AnalysisDoc[] = [
  {
    id: 'mean-std-skewness',
    title: 'Statistiques descriptives (variables numériques)',
    category: 'descriptive',
    categoryLabel: 'Statistiques descriptives',
    summary: 'Synthétise la tendance centrale (moyenne, médiane), la dispersion (écart-type, variance, IQR) et la forme (asymétrie/skewness, aplatissement/kurtosis) d\'une variable numérique.',
    useCase: 'Comprendre le profil de distribution de données financières, de ventes ou de mesures physiques avant tout traitement. Prérequis : >= 1 variable numérique.',
    assumptions: ['Données quantitatives continues ou discrètes', 'Pas de valeurs manquantes non traitées'],
    formulaTitle: 'Moyenne (x̄), Variance (s²), Écart-Type (s), Skewness (S) et Kurtosis (K)',
    formulaTex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n}x_i, \\quad s^2 = \\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2, \\quad s = \\sqrt{s^2}, \\quad S = \\frac{\\frac{1}{n}\\sum_{i=1}^n(x_i-\\bar{x})^3}{s^3}, \\quad K = \\frac{\\frac{1}{n}\\sum_{i=1}^n(x_i-\\bar{x})^4}{s^4}',
    variables: [
      { symbol: '\\bar{x}', label: 'Moyenne empirique de l\'échantillon' },
      { symbol: 'n', label: 'Taille totale de l\'échantillon' },
      { symbol: 'x_i', label: 'Observation numéro i' },
      { symbol: 's^2', label: 'Variance corrigée de l\'échantillon' },
      { symbol: 's', label: 'Écart-type corrigé (dispersion dans l\'unité d\'origine)' },
      { symbol: 'S', label: 'Coefficient d\'asymétrie de Fisher (Skewness)' },
      { symbol: 'K', label: 'Coefficient d\'aplatissement de Pearson (Kurtosis)' },
    ],
    formulaNote: 'Le Skewness (S) mesure l\'asymétrie (S > 0 : étalement vers la droite). Le Kurtosis (K) mesure l\'épaisseur des queues de distribution (K = 3 pour une loi normale).',
    interpretationGuide: [
      {
        metric: 'Moyenne vs Médiane',
        description: 'Écart entre tendance centrale classique et médiane résistante aux valeurs aberrantes.',
        thresholds: 'Si |Moyenne - Médiane| > 0.5 * s',
        decisionRule: 'Présence de valeurs extrêmes (outliers) ou asymétrie marquée. Préférer la médiane.',
      },
      {
        metric: 'Écart-type (s) & Coefficient de Variation (CV = s/x̄)',
        description: 'Mesure de la variabilité relative autour de la moyenne.',
        thresholds: 'CV > 30%',
        decisionRule: 'Forte hétérogénéité des données dans l\'échantillon.',
      },
      {
        metric: 'Skewness (S - Asymétrie)',
        description: 'Direction de la déviation par rapport à la symétrie gaussienne.',
        thresholds: 'S ∈ [-0.5, 0.5] ~ symétrique',
        decisionRule: 'Si S > 1 : Asymétrie positive forte. Une transformation log(x) est recommandée.',
      },
      {
        metric: 'Kurtosis (K - Aplatissement)',
        description: 'Concentration des valeurs extrêmes dans les queues de distribution.',
        thresholds: 'K = 3 (Normale Mésokurtique), K > 3 (Leptokurtique / Outliers fréquents)',
        decisionRule: 'Si K > 3, la distribution possède des queues lourdes. Attention aux risques de valeurs extrêmes.',
      },
    ],
    practicalExample: {
      context: 'Analyse du panier moyen de commande sur un site e-commerce.',
      sampleResult: 'Moyenne = 45 000 FCFA, Médiane = 22 000 FCFA, s = 38 000 FCFA, Skewness S = +2.4, Kurtosis K = 8.1',
      conclusion: 'Le panier moyen est fortement tiré vers le haut par une minorité de gros acheteurs (S = 2.4) avec des valeurs très extrêmes (K = 8.1). La médiane (22 000 FCFA) reflète mieux la dépense du client typique.',
    },
  },

  {
    id: 'pearson-correlation',
    title: 'Corrélation de Pearson',
    category: 'descriptive',
    categoryLabel: 'Corrélations',
    summary: 'Mesure la force et la direction de la relation linéaire entre deux variables numériques. Prérequis : >= 2 variables numériques.',
    useCase: 'Identifier des dépendances financières ou déterminer si l\'augmentation du budget pub augmente de manière linéaire le chiffre d\'affaires.',
    assumptions: ['Relation linéaire entre les deux variables', 'Normalité bivariée des distributions', 'Absence d\'outliers extrêmes destructeurs'],
    formulaTitle: 'Coefficient de Corrélation de Pearson (r) et Statistique t',
    formulaTex: 'r = \\frac{\\sum_{i=1}^n (x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum_{i=1}^n (x_i - \\bar{x})^2} \\sqrt{\\sum_{i=1}^n (y_i - \\bar{y})^2}}, \\quad t = r \\sqrt{\\frac{n-2}{1-r^2}}',
    variables: [
      { symbol: 'r', label: 'Coefficient de corrélation compris strictement entre -1 et +1' },
      { symbol: 'x_i, y_i', label: 'Valeurs observées des variables X et Y' },
      { symbol: '\\bar{x}, \\bar{y}', label: 'Moyennes respectives des variables X et Y' },
      { symbol: 't', label: 'Statistique de test suivant une loi de Student à (n-2) degrés de liberté' },
    ],
    formulaNote: 'Un r de +1 indique une relation linéaire positive parfaite, 0 aucune corrélation linéaire, et -1 une relation inverse parfaite.',
    interpretationGuide: [
      {
        metric: 'Coefficient r',
        description: 'Intensité de la liaison linéaire.',
        thresholds: '|r| > 0.7 (Forte), 0.4 - 0.7 (Modérée), < 0.3 (Faible)',
        decisionRule: 'Si |r| > 0.7, forte association linéaire entre les deux variables.',
      },
      {
        metric: 'p-value du test de corrélation',
        description: 'Test H₀ : r = 0 (Aucune liaison dans la population).',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Si p-value < 0.05, le coefficient de corrélation observée est statistiquement significatif.',
      },
    ],
    practicalExample: {
      context: 'Liaison entre dépense publicitaire (X) et chiffre d\'affaires (Y).',
      sampleResult: 'r = 0.84, t = 5.42, p-value = 0.0002',
      conclusion: 'Il existe une très forte corrélation positive statistiquement significative. Augmenter le budget pub est fortement associé à la hausse des ventes.',
    },
  },

  {
    id: 'spearman-correlation',
    title: 'Corrélation de Spearman',
    category: 'descriptive',
    categoryLabel: 'Corrélations',
    summary: 'Mesure la relation monotone (non forcément linéaire) à partir des rangs. Tolère les valeurs aberrantes et n\'impose pas la normalité. Prérequis : >= 2 variables numériques.',
    useCase: 'Évaluer la dépendance entre deux scores de satisfaction ou variables ordinales non normales.',
    assumptions: ['Relation monotone (croissante ou décroissante)', 'Variables quantitatives ou ordinales'],
    formulaTitle: 'Coefficient de Corrélation de Rang de Spearman (ρ) et Écart des Rangs (d_i)',
    formulaTex: '\\rho = 1 - \\frac{6 \\sum_{i=1}^n d_i^2}{n(n^2 - 1)}, \\quad \\text{où } d_i = \\text{rg}(x_i) - \\text{rg}(y_i)',
    variables: [
      { symbol: '\\rho', label: 'Coefficient de Spearman compris entre -1 et +1' },
      { symbol: 'd_i', label: 'Différence entre les rangs attribués à x_i et y_i' },
      { symbol: 'n', label: 'Nombre total d\'observations' },
      { symbol: '\\text{rg}(x_i)', label: 'Rang de la valeur x_i au sein du classement général de X' },
    ],
    formulaNote: 'Particulièrement utile lorsque les données comportent des outliers ou des lois très étalées (comme les revenus).',
    interpretationGuide: [
      {
        metric: 'Coefficient Spearman (ρ)',
        description: 'Intensité de la monotonie.',
        thresholds: '|ρ| > 0.7 (Forte liaison monotone)',
        decisionRule: 'Si Spearman > Pearson, la relation est fortement monotone mais non strictement linéaire.',
      },
    ],
    practicalExample: {
      context: 'Liaison entre le rang d\'ancienneté des employés et leur score de performance.',
      sampleResult: 'Spearman ρ = 0.76 (p = 0.001) vs Pearson r = 0.58',
      conclusion: 'Excellente relation monotone. Le rang d\'ancienneté prédit très fidèlement la progression du score de performance.',
    },
  },

  {
    id: 'vif-multicollinearity',
    title: 'Facteur d\'inflation de la variance (VIF)',
    category: 'descriptive',
    categoryLabel: 'Diagnostics',
    summary: 'Détecte la redondance et la colinéarité excessive entre les variables explicatives. Prérequis : >= 2 variables numériques.',
    useCase: 'Nettoyer les variables prédictives avant de former un modèle de régression ou de scoring d\'octroi de crédit.',
    assumptions: ['Modèle de régression avec au moins 2 variables explicatives'],
    formulaTitle: 'Facteur d\'Inflation de la Variance (VIF_j) et R_j²',
    formulaTex: '\\text{VIF}_j = \\frac{1}{1 - R_j^2}, \\quad \\text{Tolérance}_j = 1 - R_j^2',
    variables: [
      { symbol: '\\text{VIF}_j', label: 'VIF de la variable explicative X_j' },
      { symbol: 'R_j^2', label: 'Coefficient de détermination de la régression de X_j sur toutes les autres variables X' },
      { symbol: '\\text{Tolérance}_j', label: 'Proportion de variance de X_j non expliquée par les autres variables (1 / VIF)' },
    ],
    formulaNote: 'Un VIF élevé indique que la variable X_j peut être quasi-parfaitement prédite par les autres variables, ce qui rend la régression instable.',
    interpretationGuide: [
      {
        metric: 'VIF',
        description: 'Degré d\'inflation de la variance des coefficients.',
        thresholds: 'VIF = 1 (Pas de colinéarité), 1 < VIF < 5 (Modéré), VIF > 5 à 10 (Sévère)',
        decisionRule: 'Si VIF > 5 (ou 10), supprimer ou combiner la variable X_j avec une autre variable correlée.',
      },
    ],
    practicalExample: {
      context: 'Prédiction du prix d\'une maison avec la surface totale (X1) et la surface des pièces (X2).',
      sampleResult: 'VIF(Surface pièces) = 12.4, Tolérance = 0.08',
      conclusion: 'Forte multicolinéarité détectée. La variable "Surface des pièces" est redondante (92% expliquée par X1) et doit être retirée.',
    },
  },

  {
    id: 'data-transformations',
    title: 'Transformations de données (log, z-score, Box-Cox, winsorisation)',
    category: 'descriptive',
    categoryLabel: 'Transformations',
    summary: 'Corrige l\'asymétrie, réduit l\'impact des outliers et normalise les échelles de variables numériques. Prérequis : >= 1 variable numérique.',
    useCase: 'Stabiliser la variance d\'un chiffre d\'affaires ou normaliser les données avant l\'apprentissage automatique.',
    assumptions: ['Box-Cox nécessite des valeurs strictement positives (x > 0)'],
    formulaTitle: 'Standardisation Z-Score, Transformation Box-Cox et Winsorisation',
    formulaTex: 'z = \\frac{x - \\bar{x}}{s}, \\quad y^{(\\lambda)} = \\begin{cases} \\frac{y^\\lambda - 1}{\\lambda} & \\text{si } \\lambda \\ne 0 \\\\ \\ln(y) & \\text{si } \\lambda = 0 \\end{cases}, \\quad x_{\\text{win}} = \\min(\\max(x, Q_{0.01}), Q_{0.99})',
    variables: [
      { symbol: 'z', label: 'Variable standardisée (Moyenne = 0, Écart-Type = 1)' },
      { symbol: '\\lambda', label: 'Paramètre de puissance optimal estimé par maximum de vraisemblance' },
      { symbol: 'x_{\\text{win}}', label: 'Valeur winsorisée bornée par les quantiles 1% et 99%' },
      { symbol: 'Q_{0.01}, Q_{0.99}', label: 'Quantiles à 1% et 99% de la distribution' },
    ],
    formulaNote: 'La Winsorisation remplace les valeurs extrêmes (< 1er percentile ou > 99e percentile) par les seuils limites correspondants.',
    interpretationGuide: [
      {
        metric: 'Test de Shapiro-Wilk post-transformation',
        description: 'Vérification de l\'amélioration de la normalité.',
        thresholds: 'p-value > 0.05',
        decisionRule: 'Si p > 0.05 après transformation Box-Cox / Log, la variable est désormais conforme aux hypothèses gaussiennes.',
      },
    ],
    practicalExample: {
      context: 'Normalisation de la distribution du revenu des ménages (fortement étalée à droite).',
      sampleResult: 'Skewness initial = +3.1 -> Skewness après Log = +0.12',
      conclusion: 'La transformation logarithmique a éliminé l\'asymétrie. La variable transformed_log_revenu peut être intégrée dans un modèle linéaire.',
    },
  },
];
