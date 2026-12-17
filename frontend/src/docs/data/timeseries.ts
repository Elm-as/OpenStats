import { AnalysisDoc } from '../types';

export const TIMESERIES_ANALYSES: AnalysisDoc[] = [
  {
    id: 'univariate-timeseries-suite',
    title: 'Séries temporelles univariées (ARIMA, SARIMA, Holt-Winters, décomposition)',
    category: 'timeseries',
    categoryLabel: 'Séries temporelles',
    summary: 'Décomposition STL (tendance, saisonnalité, résidus), tests de stationnarité, modélisation ARIMA / SARIMA / Holt-Winters et prévisions. Nécessite : 1 variable temporelle ET 1 variable numérique.',
    useCase: 'Décomposer et prédire les ventes mensuelles, la demande d\'électricité ou le nombre de passagers aériens.',
    assumptions: [
      'Pas de trous dans la séquence temporelle',
      'Modèle ARIMA/SARIMA : Résidus bruit blanc (pas d\'autocorrélation restante dans les résidus)',
      'Holt-Winters : Adapté aux séries avec tendance et saisonnalité additive ou multiplicative',
    ],
    formulaTitle: 'Formulation SARIMA(p,d,q)(P,D,Q)_s et Lissage Expérientiel Holt-Winters',
    formulaTex: '\\Phi_P(B^s) \\phi_p(B) (1-B^s)^D (1-B)^d Y_t = \\Theta_Q(B^s) \\theta_q(B) \\varepsilon_t, \\quad \\hat{Y}_{t+h|t} = (l_t + h b_t) s_{t+h-m(k+1)}',
    variables: [
      { symbol: 'Y_t', label: 'Valeur observée de la série à l\'instant t' },
      { symbol: 'B', label: 'Opérateur de retard (Backshift operator : B Y_t = Y_{t-1})' },
      { symbol: 's', label: 'Période de la saisonnalité (ex: s = 12 pour des données mensuelles)' },
      { symbol: 'p, d, q', label: 'Ordres non-saisonniers (AR, Différenciation, MA)' },
      { symbol: 'P, D, Q', label: 'Ordres saisonniers (AR saisonnier, Différenciation saisonnière, MA saisonnier)' },
      { symbol: 'l_t, b_t, s_t', label: 'Composantes de Niveau, Tendance et Saisonnalité du lissage Holt-Winters' },
    ],
    formulaNote: 'La décomposition STL sépare la série en Y_t = T_t + S_t + I_t (Additif) ou Y_t = T_t \\times S_t \\times I_t (Multiplicatif).',
    interpretationGuide: [
      {
        metric: 'Test Ljung-Box sur les résidus',
        description: 'Vérification de l\'absence d\'autocorrélation dans les résidus du modèle.',
        thresholds: 'p-value > 0.05',
        decisionRule: 'Si p > 0.05, les résidus sont un bruit blanc pur : le modèle a capturé toute l\'information temporelle.',
      },
      {
        metric: 'MAPE (Mean Absolute Percentage Error)',
        description: 'Erreur moyenne de prévision exprimée en pourcentage.',
        thresholds: 'MAPE < 10% (Excellente prévision)',
        decisionRule: 'Permet de valider la précision des prévisions futures.',
      },
    ],
    practicalExample: {
      context: 'Prévision de la consommation électrique mensuelle d\'une ville sur 12 mois.',
      sampleResult: 'Décomposition : Saisonnalité forte s=12. Meilleur modèle : SARIMA(1,1,1)(0,1,1)12, MAPE = 4.2%.',
      conclusion: 'Le modèle SARIMA prédit la demande avec 95.8% de précision moyenne et capture fidèlement les pics estivaux.',
    },
  },

  {
    id: 'multivariate-timeseries-suite',
    title: 'Séries temporelles multivariées (VAR, VECM, Johansen, Granger, IRF, FEVD)',
    category: 'timeseries',
    categoryLabel: 'Économétrie et séries temporelles',
    summary: 'Modélisation VAR/VECM, test de causalité au sens de Granger, cointégration de Johansen, Fonctions de Réponse Impulsionnelle (IRF) et Décomposition de Variance (FEVD). Nécessite : 1 variable temporelle ET >= 2 variables numériques.',
    useCase: 'Analyser les interactions complexes entre masse monétaire, inflation, taux d\'intérêt et croissance du PIB.',
    assumptions: [
      'Si toutes les séries sont I(0) : Modèle VAR (Vector Autoregression)',
      'Si les séries sont I(1) et cointégrées (rang r > 0) : Modèle VECM (Vector Error Correction Model)',
    ],
    formulaTitle: 'Formulation VECM et Décomposition de Variance (FEVD)',
    formulaTex: '\\Delta Y_t = \\alpha \\beta^T Y_{t-1} + \\sum_{i=1}^{p-1} \\Gamma_i \\Delta Y_{t-i} + \\varepsilon_t, \\quad \\text{FEVD}_{ij}(h) = \\frac{\\sum_{k=0}^{h-1} (e_i^T \\Theta_k e_j)^2}{\\sum_{k=0}^{h-1} e_i^T \\Sigma_y e_i}',
    variables: [
      { symbol: '\\Delta Y_t', label: 'Vecteur des variations de court terme' },
      { symbol: '\\alpha', label: 'Vitesse de résorption des déséquilibres de long terme (terme de rappel d\'erreur)' },
      { symbol: '\\beta', label: 'Matrice des vecteurs de cointégration de long terme' },
      { symbol: '\\Gamma_i', label: 'Matrices des effets dynamiques de court terme pour la différence i' },
      { symbol: '\\text{FEVD}_{ij}(h)', label: 'Proportion de la variance de l\'erreur de prévision de la variable i expliquée par la variable j à l\'horizon h' },
      { symbol: 'e_i, e_j', label: 'Vecteurs de sélection orthogonaux pour les variables i et j' },
      { symbol: '\\Sigma_y', label: 'Matrice de covariance totale des erreurs de prédiction à l\'horizon h' },
    ],
    formulaNote: 'Les IRF (Fonctions de réponse impulsionnelle) mesurent le profil temporel d\'impact d\'un choc exogène d\'un écart-type sur une variable.',
    interpretationGuide: [
      {
        metric: 'Causalité de Granger (F-Test)',
        description: 'Capacité prédictive croisée entre séries.',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Si p < 0.05, la variable X amène de l\'information significative pour prédire le futur de Y.',
      },
      {
        metric: 'Décomposition FEVD',
        description: 'Origine de la variabilité à long terme.',
        decisionRule: 'Si la variable X explique 45% de la variance de Y à l\'horizon 12 mois, l\'influence de X est majeure.',
      },
    ],
    practicalExample: {
      context: 'Étude des chocs du cours du pétrole sur le taux de change et l\'indice boursier.',
      sampleResult: 'Cointégration r=1. VECM retenu. Causalité Granger : Pétrole -> Taux de change (p=0.001). FEVD : Pétrole explique 38% de la variance du change.',
      conclusion: 'Un choc sur le prix du pétrole met 4 mois à se répercuter pleinement sur le taux de change avant retour à l\'équilibre.',
    },
  },

  {
    id: 'garch-volatility',
    title: 'Modèle GARCH(1,1) de volatilité',
    category: 'timeseries',
    categoryLabel: 'Économétrie et séries temporelles',
    summary: 'Modélise le phénomène d\'agrégation de volatilité (volatility clustering) où les périodes de forte variance succèdent aux périodes stables.',
    useCase: 'Estimer la variance conditionnelle quotidienne des rendements boursiers ou des cours du cacao.',
    assumptions: ['Rendements stationnaires à moyenne nulle ou constante', 'Absence d\'autocorrélation dans les rendements mais présence dans les carrés des rendements'],
    formulaTitle: 'Équation de la Variance Conditionnelle GARCH(1,1)',
    formulaTex: '\\sigma_t^2 = \\omega + \\alpha \\varepsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2, \\quad \\text{avec } \\omega > 0, \\alpha \\ge 0, \\beta \\ge 0',
    variables: [
      { symbol: '\\sigma_t^2', label: 'Variance conditionnelle à l\'instant t' },
      { symbol: '\\omega', label: 'Constante de variance à long terme' },
      { symbol: '\\alpha', label: 'Coefficient ARCH (réponse aux récents chocs du marché \\varepsilon_{t-1}^2)' },
      { symbol: '\\varepsilon_{t-1}^2', label: 'Carré du résidu ou choc du marché au temps t-1' },
      { symbol: '\\beta', label: 'Coefficient GARCH (persistance de la volatilité passée \\sigma_{t-1}^2)' },
    ],
    formulaNote: 'La somme \\alpha + \\beta mesure la persistance totale des chocs de volatilité. Si \\alpha + \\beta \\approx 1, la volatilité est très persistante (Integrated GARCH).',
    interpretationGuide: [
      {
        metric: 'Persistance de la Volatilité (\\alpha + \\beta)',
        description: 'Vitesse d\'atténuation d\'une secousse de marché.',
        thresholds: '\\alpha + \\beta < 1',
        decisionRule: 'Si \\alpha + \\beta = 0.96, un choc de volatilité mettra plusieurs semaines à se dissiper complètement.',
      },
    ],
    practicalExample: {
      context: 'Modélisation du risque sur les rendements journaliers du cours des matières premières.',
      sampleResult: '\\omega = 0.00002, \\alpha = 0.09, \\beta = 0.88 (\\alpha + \\beta = 0.97).',
      conclusion: 'Forte persistance de la volatilité. Une hausse brutale de la variabilité aujourd\'hui annonce des journées très instables sur les 3 prochaines semaines.',
    },
  },
];
