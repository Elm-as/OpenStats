import { AnalysisDoc } from '../types';

export const CAUSAL_SURVIVAL_ANALYSES: AnalysisDoc[] = [
  {
    id: 'cox-proportional-hazards',
    title: 'Modèle de Cox à risques proportionnels',
    category: 'modeling',
    categoryLabel: 'Inférence causale et survie',
    summary: 'Estime l\'effet de plusieurs covariables sur la durée avant la survenance d\'un événement (attrition client, panne, décès).',
    useCase: 'Identifier les facteurs de risque accélérant l\'attrition des abonnés (Churn) dans les télécoms.',
    assumptions: ['Hypothèse de risques proportionnels (le ratio des risques entre deux individus est constant dans le temps)', 'Censure indépendante'],
    formulaTitle: 'Fonction de Risque Instantané de Cox',
    formulaTex: 'h(t | X) = h_0(t) \\exp(\\beta_1 X_1 + \\beta_2 X_2 + \\dots + \\beta_p X_p)',
    variables: [
      { symbol: 'h(t | X)', label: 'Risque instantané de subir l\'événement à l\'instant t sachant les covariables X' },
      { symbol: 'h_0(t)', label: 'Fonction de risque de base non paramétrique à l\'instant t' },
      { symbol: '\\beta_j', label: 'Logarithme du Hazard Ratio associé à la variable X_j' },
      { symbol: '\\exp(\\beta_j)', label: 'Hazard Ratio (HR) : Ratio de risque relatif' },
    ],
    formulaNote: 'Si HR > 1, la variable augmente le risque de survenance de l\'événement (réduit le temps de survie). Si HR < 1, la variable est protectrice.',
    interpretationGuide: [
      {
        metric: 'Hazard Ratio (HR = \\exp(\\beta))',
        description: 'Multiplicateur du risque instantané.',
        thresholds: 'HR = 1 (Aucun effet), HR > 1 (Risque accru), HR < 1 (Facteur protecteur)',
        decisionRule: 'Si HR = 1.45 (p < 0.01), les clients ayant subi une réclamation ont 45% de risque en plus de résilier à tout instant.',
      },
    ],
    practicalExample: {
      context: 'Analyse du risque d\'attrition client selon l\'ancienneté et le nombre d\'incidents techniques.',
      sampleResult: 'HR(Incidents) = 1.38 (p=0.0001), HR(Engagement 2 ans) = 0.42 (p=0.0001).',
      conclusion: 'Chaque incident technique supplémentaire augmente le risque de résiliation de 38%, tandis qu\'un engagement de 2 ans réduit ce risque de 58%.',
    },
  },

  {
    id: 'difference-in-differences',
    title: 'Inférence causale par différence de différences (DiD)',
    category: 'modeling',
    categoryLabel: 'Inférence causale et survie',
    summary: 'Mesure l\'effet causal d\'un traitement ou d\'une réforme en comparant l\'évolution temporelle du groupe traité à celle d\'un groupe de contrôle.',
    useCase: 'Évaluer l\'impact de l\'introduction d\'une nouvelle prime commerciale sur la performance des vendeurs.',
    assumptions: ['Hypothèse de tendances parallèles (Parallel Trends Assumption)', 'Absence d\'effets de débordement entre groupes (SUTVA)'],
    formulaTitle: 'Équation de Régression DiD à Deux Périodes',
    formulaTex: 'Y_{it} = \\beta_0 + \\beta_1 \\text{Treat}_i + \\beta_2 \\text{Post}_t + \\beta_{\\text{DiD}} (\\text{Treat}_i \\times \\text{Post}_t) + \\varepsilon_{it}',
    variables: [
      { symbol: 'Y_{it}', label: 'Variable de résultat observée pour l\'individu i au temps t' },
      { symbol: '\\beta_0', label: 'Niveau de référence moyen pour le groupe de contrôle à la période pré-traitement' },
      { symbol: '\\text{Treat}_i', label: 'Variable binaire (1 si l\'individu appartient au groupe traité, 0 sinon)' },
      { symbol: '\\text{Post}_t', label: 'Variable binaire (1 pour la période après le traitement, 0 avant)' },
      { symbol: '\\beta_{\\text{DiD}}', label: 'Effet Causal Moyen du Traitement sur les Traités (ATT)' },
      { symbol: '\\varepsilon_{it}', label: 'Terme d\'erreur résiduel centré' },
    ],
    formulaNote: 'L\'estimateur DiD calcule : \\beta_{\\text{DiD}} = (\\bar{Y}_{\\text{Traité, Post}} - \\bar{Y}_{\\text{Traité, Pré}}) - (\\bar{Y}_{\\text{Contrôle, Post}} - \\bar{Y}_{\\text{Contrôle, Pré}}).',
    interpretationGuide: [
      {
        metric: 'Coefficient \\beta_{\\text{DiD}} et sa p-value',
        description: 'Impact causal net attribuable exclusivement au traitement.',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Si \\beta_{\\text{DiD}} = +15.2 (p = 0.002), la réforme a augmenté la cible de 15.2 unités nettes par rapport au groupe témoin.',
      },
    ],
    practicalExample: {
      context: 'Évaluation de l\'effet d\'une formation de sécurité sur le nombre d\'accidents du travail dans l\'usine d\'Abidjan (vs usine témoin de San-Pédro).',
      sampleResult: '\\beta_{\\text{DiD}} = -4.5 (p=0.001).',
      conclusion: 'La formation a causé une baisse nette de 4.5 accidents par mois directement attribuable à l\'intervention.',
    },
  },

  {
    id: 'two-stage-least-squares',
    title: 'Variables instrumentales et doubles moindres carrés (2SLS)',
    category: 'modeling',
    categoryLabel: 'Inférence causale et survie',
    summary: 'Corrige le biais d\'endogénéité (variables omises, causalité inverse, erreur de mesure) en utilisant des instruments exogènes Z.',
    useCase: 'Estimer l\'effet réel de l\'éducation sur les salaires en utilisant la distance à l\'université comme variable instrumentale.',
    assumptions: ['Pertinence de l\'instrument (Cov(Z, X) ≠ 0 et F-stat 1ère étape > 10)', 'Exclusion de l\'instrument (Cov(Z, ε) = 0, l\'instrument n\'affecte Y que via X)'],
    formulaTitle: 'Système 2SLS (1ère et 2ème Étape)',
    formulaTex: '\\text{Étape 1: } \\hat{X} = Z(Z^T Z)^{-1} Z^T X, \\quad \\text{Étape 2: } Y = \\hat{X} \\beta_{\\text{2SLS}} + \\varepsilon',
    variables: [
      { symbol: 'Z', label: 'Matrice des variables instrumentales exogènes' },
      { symbol: 'X', label: 'Variable explicative endogène' },
      { symbol: '\\hat{X}', label: 'Projection de X sur l\'espace des instruments (composante exogène purifiée)' },
      { symbol: 'Y', label: 'Variable cible de résultat' },
      { symbol: '\\beta_{\\text{2SLS}}', label: 'Estimation non biaisée de l\'effet causal de X sur Y' },
      { symbol: '\\varepsilon', label: 'Terme d\'erreur structurel' },
    ],
    formulaNote: 'Le test de Wu-Hausman confirme la présence d\'endogénéité, tandis que le test de Sargan-Hansen évalue la validité des instruments.',
    interpretationGuide: [
      {
        metric: 'F-Statistic de 1ère Étape',
        description: 'Force des instruments.',
        thresholds: 'F > 10 (Règle empirique de Staiger-Stock)',
        decisionRule: 'Si F < 10, les instruments sont faibles et l\'estimation 2SLS est biaisée.',
      },
    ],
    practicalExample: {
      context: 'Impact de la dépense R&D sur la croissance des PME avec les subventions régionales comme instrument Z.',
      sampleResult: '1ère étape F = 18.4 > 10. \\beta_{2SLS}(R&D) = +0.45 (p=0.002) vs OLS = +0.12.',
      conclusion: 'L\'estimation OLS classique sous-estimait fortement l\'impact causal. Chaque FCFA investi en R&D génère 0.45 FCFA de croissance net.',
    },
  },
];
