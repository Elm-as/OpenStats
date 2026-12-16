import { AnalysisDoc } from '../types';

export const TESTS_ANALYSES: AnalysisDoc[] = [
  {
    id: 'mean-comparison-suite',
    title: 'Comparaison de moyennes (t de Student, Welch, Mann-Whitney, ANOVA, Kruskal-Wallis)',
    category: 'tests',
    categoryLabel: 'Tests d\'hypothèses',
    summary: 'Compare la moyenne ou la distribution d\'une variable numérique entre plusieurs groupes avec sélection automatique du test statistique adapté. Nécessite : 1 variable de groupement ET 1 variable numérique.',
    useCase: 'Comparer l\'efficacité d\'un traitement ou les ventes moyennes entre 2 ou N agences.',
    assumptions: [
      '2 Groupes + Normalité + Homoscédasticité : Test t de Student',
      '2 Groupes + Normalité + Heteroscédasticité : Test t de Welch',
      '2 Groupes + Non-Normalité : Test U de Mann-Whitney',
      '≥3 Groupes + Normalité + Homoscédasticité : ANOVA à 1 facteur',
      '≥3 Groupes + Non-Normalité / Asymétrie : Test de Kruskal-Wallis',
    ],
    formulaTitle: 'Statistiques de Test : Student (t), Mann-Whitney (U), ANOVA (F) et Kruskal-Wallis (H)',
    formulaTex: 't = \\frac{\\bar{x}_1 - \\bar{x}_2}{s_p \\sqrt{\\frac{1}{n_1} + \\frac{1}{n_2}}}, \\quad U_1 = n_1 n_2 + \\frac{n_1(n_1+1)}{2} - R_1, \\quad F = \\frac{\\text{MS}_{\\text{inter}}}{\\text{MS}_{\\text{intra}}}, \\quad H = \\frac{12}{N(N+1)} \\sum_{i=1}^k \\frac{R_i^2}{n_i} - 3(N+1)',
    variables: [
      { symbol: 't', label: 'Statistique t de Student pour la comparaison de 2 moyennes indépendantes' },
      { symbol: 's_p', label: 'Écart-type combiné (pooled standard deviation)' },
      { symbol: 'U_1', label: 'Statistique du test non paramétrique de Mann-Whitney' },
      { symbol: 'F', label: 'Rapport des variances inter/intra groupes pour l\'ANOVA' },
      { symbol: 'H', label: 'Statistique du test non paramétrique de Kruskal-Wallis à (k-1) ddl' },
      { symbol: 'R_i', label: 'Somme des rangs des observations du groupe i' },
      { symbol: 'n_i', label: 'Nombre d\'observations dans le groupe i' },
      { symbol: 'N', label: 'Taille totale de l\'échantillon réuni' },
    ],
    formulaNote: 'Le moteur sélectionne automatiquement le test adéquat après avoir validé les tests de normalité (Shapiro-Wilk) et d\'homogénéité des variances (Levene).',
    interpretationGuide: [
      {
        metric: 'p-value du test sélectionné',
        description: 'Test de H₀ : Les moyennes/distributions de tous les groupes sont égales.',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Rejet de H₀ : Au moins un groupe diffère significativement des autres.',
      },
      {
        metric: 'Test Post-Hoc (Tukey-HSD / Dunn)',
        description: 'Identification exacte des paires de groupes significativement différentes.',
        thresholds: 'p-adj < 0.05',
        decisionRule: 'Permet de conclure précisément quel groupe surpasse les autres.',
      },
    ],
    practicalExample: {
      context: 'Comparaison des ventes journalières entre 3 zones géographiques (Nord, Sud, Ouest).',
      sampleResult: 'Levene p=0.42 (Variances égales), Shapiro p=0.08 (Normale) -> ANOVA sélectionnée : F = 7.42, p-value = 0.0012.',
      conclusion: 'Différence très significative. Le test de Tukey révèle que la Zone Sud génère un CA supérieur au Nord (p=0.002).',
    },
  },

  {
    id: 'correlation-significance-test',
    title: 'Test de corrélation (significativité de Pearson et Spearman)',
    category: 'tests',
    categoryLabel: 'Tests d\'hypothèses',
    summary: 'Teste si la corrélation r (Pearson) ou ρ (Spearman) observée entre deux variables numériques est statistiquement différente de zéro. Prérequis : 2 variables numériques.',
    useCase: 'Prouver scientifiquement qu\'un lien de corrélation r = 0.35 n\'est pas dû à un simple hasard d\'échantillonnage.',
    assumptions: ['2 variables numériques continues ou ordinales', 'Observations indépendantes'],
    formulaTitle: 'Statistique de Test t pour la Corrélation de Pearson',
    formulaTex: 't = r \\sqrt{\\frac{n - 2}{1 - r^2}} \\sim t(n-2)',
    variables: [
      { symbol: 't', label: 'Statistique suivant une loi de Student à (n-2) degrés de liberté' },
      { symbol: 'r', label: 'Coefficient de corrélation empirique de Pearson' },
      { symbol: 'n', label: 'Taille totale de l\'échantillon' },
    ],
    formulaNote: 'Pour Spearman, la p-value est calculée soit par approximation asymptotique, soit par permutation exacte pour les petits n.',
    interpretationGuide: [
      {
        metric: 'p-value de la corrélation',
        description: 'Test H₀ : r = 0 (Aucune liaison dans la population).',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Si p < 0.05 : Rejet de H₀. La corrélation observée est statistiquement significative.',
      },
    ],
    practicalExample: {
      context: 'Liaison entre le nombre d\'heures de formation des employés et leur score d\'évaluation.',
      sampleResult: 'r = +0.42, t = 3.15, p-value = 0.0024',
      conclusion: 'La corrélation est modérée mais hautement significative. La formation est réellement associée à une meilleure évaluation.',
    },
  },

  {
    id: 'independence-chi2-fisher',
    title: 'Test d\'indépendance (khi-deux, test exact de Fisher)',
    category: 'tests',
    categoryLabel: 'Tests d\'hypothèses',
    summary: 'Teste l\'existence d\'une association statistique entre deux variables catégorielles ou discrètes à partir d\'une table de contingence. Prérequis : >= 2 variables catégorielles.',
    useCase: 'Vérifier si le taux de résiliation (Oui/Non) dépend du type d\'abonnement (Mensuel/Annuel).',
    assumptions: [
      'Si tous les effectifs théoriques E_ij >= 5 : Test du Chi-deux (χ²)',
      'Si un effectif théorique E_ij < 5 dans une table 2x2 : Test exact de Fisher',
    ],
    formulaTitle: 'Statistique χ² de Pearson, Probabilité de Fisher et V de Cramér',
    formulaTex: '\\chi^2 = \\sum_{i=1}^r \\sum_{j=1}^c \\frac{(O_{ij} - E_{ij})^2}{E_{ij}}, \\quad p = \\frac{(a+b)!(c+d)!(a+c)!(b+d)!}{a! b! c! d! n!}, \\quad V = \\sqrt{\\frac{\\chi^2}{N \\min(r-1, c-1)}}',
    variables: [
      { symbol: '\\chi^2', label: 'Statistique de test du Chi-deux à (r-1)(c-1) degrés de liberté' },
      { symbol: 'O_{ij}', label: 'Effectif observé dans la cellule (i, j)' },
      { symbol: 'E_{ij}', label: 'Effectif théorique attendu = (Total Ligne i * Total Colonne j) / N' },
      { symbol: 'a,b,c,d', label: 'Effectifs des 4 cases d\'une table de contingence 2x2 pour le test de Fisher' },
      { symbol: 'V', label: 'Coefficient V de Cramér (intensité de la liaison entre 0 et 1)' },
      { symbol: 'N', label: 'Nombre total d\'observations' },
    ],
    formulaNote: 'Le V de Cramér mesure l\'intensité de la liaison catégorielle (0 = indépendant, 1 = relation parfaite).',
    interpretationGuide: [
      {
        metric: 'p-value (Chi-deux / Fisher)',
        description: 'Test H₀ : Les deux variables sont indépendantes.',
        thresholds: 'p-value < 0.05',
        decisionRule: 'Rejet de H₀ : Les deux caractéristiques qualitatives sont statistiquement liées.',
      },
      {
        metric: 'V de Cramér',
        description: 'Taille de l\'effet pour l\'association catégorielle.',
        thresholds: 'V < 0.1 (Faible), 0.1-0.3 (Moyenne), > 0.3 (Forte)',
        decisionRule: 'Si p < 0.05 et V > 0.3, l\'association est statistiquement et métrologiquement forte.',
      },
    ],
    practicalExample: {
      context: 'Liaison entre la catégorie socioprofessionnelle et le choix d\'une offre bancaire.',
      sampleResult: 'χ² = 24.6, ddl = 4, p-value = 0.0001, V de Cramér = 0.32',
      conclusion: 'Le choix de l\'offre dépend fortement de la catégorie socioprofessionnelle du client.',
    },
  },

  {
    id: 'stationarity-adf-kpss',
    title: 'Tests de stationnarité combinés (ADF et KPSS)',
    category: 'tests',
    categoryLabel: 'Tests d\'hypothèses',
    summary: 'Combine le test Augmented Dickey-Fuller (ADF) et le test KPSS pour une conclusion robuste sur la stationnarité et le degré d\'intégration I(d). Prérequis : 1 variable numérique.',
    useCase: 'Diagnostiquer la stationnarité d\'une série temporelle avant d\'estimer un modèle ARIMA ou econométrique.',
    assumptions: ['Série temporelle ordonnée sans trous dans les dates'],
    formulaTitle: 'Équations des Tests ADF et Statistique KPSS',
    formulaTex: '\\Delta Y_t = \\alpha + \\beta t + \\gamma Y_{t-1} + \\sum_{i=1}^p \\delta_i \\Delta Y_{t-i} + \\varepsilon_t, \\quad \\text{KPSS Stat} = \\frac{\\sum_{t=1}^T S_t^2}{T^2 \\hat{\\sigma}^2}',
    variables: [
      { symbol: '\\gamma', label: 'Paramètre testé dans ADF (H₀ : Racine unitaire / Non stationnaire)' },
      { symbol: 'S_t', label: 'Somme cumulée des résidus dans KPSS (H₀ : Stationnaire)' },
      { symbol: 'T', label: 'Nombre total de périodes temporelles observées' },
      { symbol: '\\hat{\\sigma}^2', label: 'Estimation de la variance de long terme des résidus' },
    ],
    formulaNote: 'Combinaison : Si ADF rejeté (p < 0.05) ET KPSS non rejeté (p > 0.05) -> La série est strictement stationnaire en niveau I(0).',
    interpretationGuide: [
      {
        metric: 'Diagnostic Combiné (ADF + KPSS)',
        description: 'Élimination des erreurs de spécification de tendance.',
        thresholds: 'ADF p < 0.05 & KPSS p > 0.05',
        decisionRule: 'Si non stationnaire, appliquer une première différence ΔY et relancer le test pour confirmer I(1).',
      },
    ],
    practicalExample: {
      context: 'Test de stationnarité sur le cours mensuel du pétrole brut.',
      sampleResult: 'Niveau : ADF p=0.65, KPSS p=0.01 -> Non stationnaire. 1ère différence : ADF p=0.001, KPSS p=0.12 -> Stationnaire I(1).',
      conclusion: 'La série brute est intégrée d\'ordre 1, I(1). Il faut utiliser sa première différence pour les modélisations.',
    },
  },
];
