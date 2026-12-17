import { AnalysisDoc } from '../types';

export const SIMULATION_ANALYSES: AnalysisDoc[] = [
  {
    id: 'single-prediction-simulation',
    title: 'Simulation et prédiction d\'un modèle',
    category: 'simulation',
    categoryLabel: 'Simulation et prédiction',
    summary: 'Prédisez les valeurs de la variable cible en saisissant manuellement ou de manière dynamique les valeurs des variables explicatives. Prérequis : Modèle préalablement entraîné.',
    useCase: 'Calculer instantanément l\'estimation du prix d\'un bien ou le risque d\'impayé pour un nouveau dossier client.',
    assumptions: ['Les valeurs d\'entrée saisies doivent respecter la plage de validité des données d\'entraînement'],
    formulaTitle: 'Équation de Prédiction et Intervalle de Confiance',
    formulaTex: '\\hat{y}_0 = x_0^T \\hat{\\beta}, \\quad \\text{IC}_{95\\%}(\\hat{y}_0) = \\hat{y}_0 \\pm t_{c} \\cdot s \\sqrt{1 + x_0^T (X^T X)^{-1} x_0}',
    variables: [
      { symbol: 'x_0', label: 'Vecteur des nouvelles caractéristiques saisies par l\'utilisateur' },
      { symbol: '\\hat{y}_0', label: 'Valeur ponctuelle prédite par le modèle' },
      { symbol: '\\text{IC}_{95\\%}', label: 'Intervalle de confiance à 95% entourant la prédiction' },
    ],
    formulaNote: 'L\'intervalle de prédiction s\'élargit à mesure que le vecteur x_0 s\'éloigne du centre de gravité des données d\'apprentissage.',
    interpretationGuide: [
      {
        metric: 'Borne Inférieure / Borne Supérieure IC95%',
        description: 'Fourchette dans laquelle la valeur réelle se situera avec 95% de probabilité.',
        decisionRule: 'Utile pour planifier les scénarios conservateurs (pire des cas / meilleur des cas).',
      },
    ],
    practicalExample: {
      context: 'Simulation du montant de la prime d\'assurance pour un client de 35 ans avec 0 accident.',
      sampleResult: 'Prime prédite = 185 000 FCFA [IC 95% : 172 000 - 198 000 FCFA]',
      conclusion: 'Le tarif recommandé est de 185 000 FCFA avec une marge de sécurité comprise entre 172k et 198k.',
    },
  },

  {
    id: 'advanced-scenarios-simulation',
    title: 'Scénarios et simulation avancée (tornado, sensibilité, Monte Carlo, stress test)',
    category: 'simulation',
    categoryLabel: 'Simulation et risque',
    summary: 'Analyse d\'impact globale par Tornado chart, analyse de sensibilité uni/bivariée, tirages stochastiques Monte Carlo et Stress-Testing de scénarios de crise. Prérequis : Modèle entraîné.',
    useCase: 'Identifier les variables prédictives les plus critiques et évaluer la résistance du business plan face à un choc macroéconomique majeur.',
    assumptions: ['Définition correcte des lois de probabilité a priori (Normale, Uniforme, PERT, Triangulaire) pour Monte Carlo'],
    formulaTitle: 'Indice de Sensibilité et Valeur à Risque Stochastique (VaR)',
    formulaTex: 'S_j = \\frac{\\partial f(X)}{\\partial X_j} \\cdot \\frac{\\sigma_{X_j}}{\\sigma_Y}, \\quad \\mathbb{E}[f(X)] \\approx \\frac{1}{N} \\sum_{m=1}^N f(X^{(m)})',
    variables: [
      { symbol: 'S_j', label: 'Elasticité/Sensibilité normée de la cible par rapport à la variable X_j' },
      { symbol: 'X^{(m)}', label: 'Tirage aléatoire m selon les lois de probabilités des paramètres incertains' },
      { symbol: 'N', label: 'Nombre de tirages Monte Carlo (ex: 10 000 tirages)' },
    ],
    formulaNote: 'Le diagramme Tornado classe les variables par ordre décroissant de leur amplitude d\'impact sur le résultat final.',
    interpretationGuide: [
      {
        metric: 'Diagramme Tornado (Tornado Chart)',
        description: 'Plage de variation de la cible lorsque chaque paramètre varie de sa valeur min à sa valeur max.',
        decisionRule: 'La barre la plus large en haut du graphique indique la variable prioritaire à surveiller.',
      },
      {
        metric: 'Valeur à Risque (VaR 95%) & Stress Test',
        description: 'Perte maximale observée dans 95% des scénarios de crise.',
        decisionRule: 'Si le stress test entraîne une perte supérieure aux fonds propres, des mesures correctives d\'urgence s\'imposent.',
      },
    ],
    practicalExample: {
      context: 'Stress test de la rentabilité d\'un projet de transport en cas de hausse de 30% du carburant et baisse de 15% de la demande.',
      sampleResult: 'Tornado Chart : Carburant est le facteur #1 d\'impact. Monte Carlo (N=10 000) : Probabilité de déficit = 6.2%, VaR 95% = -4.5M FCFA.',
      conclusion: 'Le projet résiste aux chocs modérés mais nécessite une couverture pétrolière pour annuler le risque de déficit.',
    },
  },
];
