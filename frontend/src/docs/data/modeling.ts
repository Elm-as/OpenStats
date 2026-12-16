import { AnalysisDoc } from '../types';

export const MODELING_ANALYSES: AnalysisDoc[] = [
  {
    id: 'predictive-regression-suite',
    title: 'Modélisation prédictive : régression (linéaire, Ridge, Lasso, RF, XGBoost)',
    category: 'modeling',
    categoryLabel: 'Modélisation et apprentissage automatique',
    summary: 'Prédiction d\'une variable cible numérique continue. Sélection et comparaison multi-algorithmes (OLS, Ridge, Lasso, Random Forest, XGBoost). Prérequis : Variable cible continue + >= 1 variable explicative.',
    useCase: 'Prédire les prix de biens immobiliers, les volumes de consommation électrique ou le chiffre d\'affaires futur.',
    assumptions: [
      'Régression Linéaire OLS : Linéarité, Homoscédasticité, Indépendance, Absence de multicolinéarité',
      'Régularisation Ridge / Lasso : Tolère la colinéarité (Pénalités L2/L1)',
      'Random Forest / XGBoost : Capte les non-linéarités complexes et interactions sans hypothèses de distribution',
    ],
    formulaTitle: 'Pénalités de Régularisation Ridge (L2), Lasso (L1) et Métriques RMSE / MAE',
    formulaTex: '\\min_{\\beta} \\left\\{ \\sum_{i=1}^n (y_i - x_i^T \\beta)^2 + \\lambda_1 \\sum_{j=1}^p |\\beta_j| + \\lambda_2 \\sum_{j=1}^p \\beta_j^2 \\right\\}, \\quad \\text{RMSE} = \\sqrt{\\frac{1}{n}\\sum_{i=1}^n (y_i - \\hat{y}_i)^2}, \\quad \\text{MAE} = \\frac{1}{n}\\sum_{i=1}^n |y_i - \\hat{y}_i|',
    variables: [
      { symbol: 'y_i', label: 'Valeur réelle observée de la variable cible pour l\'individu i' },
      { symbol: 'x_i^T \\beta', label: 'Prédiction linéaire du modèle pour l\'individu i' },
      { symbol: '\\lambda_1', label: 'Poids de la pénalité Lasso L1 (Sélection automatique de variables)' },
      { symbol: '\\lambda_2', label: 'Poids de la pénalité Ridge L2 (Réduction de variance des coefficients)' },
      { symbol: '\\text{RMSE}', label: 'Racine de l\'erreur quadratique moyenne' },
      { symbol: '\\text{MAE}', label: 'Erreur absolue moyenne' },
    ],
    formulaNote: 'Le modèle Lasso effectue automatiquement une sélection de variables en annulant les coefficients des variables peu informatives.',
    interpretationGuide: [
      {
        metric: 'R² (Coefficient de Détermination en Validation Croisée)',
        description: 'Pourcentage de variance de la cible expliqué par le meilleur modèle.',
        thresholds: 'Plus proche de 1.0 est le meilleur',
        decisionRule: 'Comparer le R² d\'entraînement et de test pour éliminer tout surapprentissage (Overfitting).',
      },
      {
        metric: 'RMSE (Root Mean Square Error) & MAE (Mean Absolute Error)',
        description: 'Erreur moyenne de prédiction exprimée dans l\'unité de départ de la cible.',
        thresholds: 'Valeur minimale',
        decisionRule: 'Choisir l\'algorithme minimisant le RMSE sur l\'échantillon de test.',
      },
    ],
    practicalExample: {
      context: 'Prédiction du temps de livraison (en minutes) en fonction de la distance, du trafic et de la météo.',
      sampleResult: 'XGBoost gagne avec R² Test = 0.88, RMSE = 3.2 min, MAE = 2.1 min (vs OLS R² Test = 0.71).',
      conclusion: 'Le modèle XGBoost offre une précision nettement supérieure grâce à la prise en compte des interactions non-linéaires du trafic.',
    },
  },

  {
    id: 'predictive-classification-suite',
    title: 'Modélisation prédictive : classification (logistique, RF, XGBoost, SVM)',
    category: 'modeling',
    categoryLabel: 'Modélisation et apprentissage automatique',
    summary: 'Prédiction d\'une variable cible catégorielle ou binaire. Sélection automatique et évaluation multi-modèles (Logistique, Random Forest, XGBoost, SVM). Prérequis : Variable cible catégorielle + >= 1 variable explicative.',
    useCase: 'Prédire le risque de défaut de paiement (Oui/Non), le churn client ou le type de pathologie.',
    assumptions: [
      'Variable cible qualitative (binaire ou multiclasse)',
      'Nécessite le rééquilibrage de classe (SMOTE / Poids de classe) si la cible est très déséquilibrée',
    ],
    formulaTitle: 'Équation Logit, Séparateur à Vaste Marge SVM et Slack Variables \\xi_i',
    formulaTex: 'P(Y=1|X) = \\frac{1}{1 + e^{-X^T \\beta}}, \\quad \\min_{w, b, \\xi} \\left\\{ \\frac{1}{2}||w||^2 + C \\sum_{i=1}^n \\xi_i \\right\\}',
    variables: [
      { symbol: 'P(Y=1|X)', label: 'Probabilité que l\'observation appartienne à la classe positive' },
      { symbol: 'w, b', label: 'Hyperplan séparateur optimal pour le modèle Support Vector Machine (SVM)' },
      { symbol: 'C', label: 'Paramètre de régularisation et d\'arbitrage des erreurs de marge' },
      { symbol: '\\xi_i', label: 'Variables d\'écart (slack variables) tolérant des erreurs de classification en cas de non-séparabilité' },
    ],
    formulaNote: 'Pour la régression logistique, les exponentielles des coefficients exp(β_j) s\'interprètent directement comme des Odds Ratios.',
    interpretationGuide: [
      {
        metric: 'Matrice de Confusion & Score F1',
        description: 'Mesure de la précision globale et du rappel sur chaque classe.',
        thresholds: 'F1-Score > 0.80',
        decisionRule: 'Privilégier le Rappel (Recall) si le coût de faux négatifs est critique (ex: Détection de maladie ou de fraude).',
      },
      {
        metric: 'Aire sous la Courbe ROC (AUC)',
        description: 'Capacité de discrimination globale du classifieur.',
        thresholds: 'AUC > 0.85 (Excellente discrimination)',
        decisionRule: 'Une AUC de 0.90 garantit que le modèle ordonne correctement les individus à risque.',
      },
    ],
    practicalExample: {
      context: 'Prédiction du risque de résiliation bancaire (Churn = 1).',
      sampleResult: 'Random Forest F1-Score = 0.84, AUC = 0.91. Top variables : Ancienneté, Solde, Nombre de produits.',
      conclusion: 'Le modèle Random Forest prédit le churn avec 91% d\'AUC, permettant d\'anticiper les résiliations 3 mois à l\'avance.',
    },
  },

  {
    id: 'shap-explainability',
    title: 'Valeurs SHAP (Shapley additive explanations)',
    category: 'modeling',
    categoryLabel: 'Explicabilité IA',
    summary: 'Mesure l\'impact exact de chaque variable sur la prédiction individuelle d\'un modèle complexe de Machine Learning (XGBoost, Random Forest). Prérequis : Modèle entraîné.',
    useCase: 'Expliquer à un client pourquoi son score de crédit ou son prêt a été refusé par un algorithme d\'IA.',
    assumptions: ['Théorie des jeux coopératifs de Shapley', 'Additive feature attribution property'],
    formulaTitle: 'Valeur SHAP pour la caractéristique i',
    formulaTex: '\\phi_i = \\sum_{S \\subseteq F \\setminus \\{i\\}} \\frac{|S|!(|F| - |S| - 1)!}{|F|!} \\left[ f(S \\cup \\{i\\}) - f(S) \\right]',
    variables: [
      { symbol: '\\phi_i', label: 'Contribution marginale de la caractéristique i à la prédiction' },
      { symbol: 'F', label: 'Ensemble total des caractéristiques' },
      { symbol: 'S', label: 'Sous-ensemble de caractéristiques ne contenant pas i' },
      { symbol: 'f(S)', label: 'Prédiction du modèle restreinte au sous-ensemble S' },
    ],
    formulaNote: 'La somme de toutes les valeurs SHAP d\'une observation est égale à la différence entre la prédiction individuelle et la prédiction moyenne du jeu de données.',
    interpretationGuide: [
      {
        metric: 'SHAP Value positive (ϕ_i > 0)',
        description: 'La variable augmente la valeur prédite par le modèle.',
        decisionRule: 'Contribue à pousser la prédiction vers la classe positive ou une valeur haute.',
      },
      {
        metric: 'SHAP Value négative (ϕ_i < 0)',
        description: 'La variable diminue la valeur prédite par le modèle.',
        decisionRule: 'Contribue à réduire la prédiction.',
      },
    ],
    practicalExample: {
      context: 'Explication du refus d\'un prêt immobilier par un modèle XGBoost.',
      sampleResult: 'SHAP(Revenu) = +0.12, SHAP(Ratio endettement) = -0.45, SHAP(Incidents paiement) = -0.30',
      conclusion: 'Le rejet du prêt est principalement causé par le ratio d\'endettement trop élevé (-0.45) et les récents incidents de paiement (-0.30).',
    },
  },
];
