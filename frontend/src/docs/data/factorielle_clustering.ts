import { AnalysisDoc } from '../types';

export const FACTORIELLE_CLUSTERING_ANALYSES: AnalysisDoc[] = [
  {
    id: 'pca-principal-component-analysis',
    title: 'ACP : analyse en composantes principales',
    category: 'factorielle',
    categoryLabel: 'Analyse factorielle',
    summary: 'Réduction de dimension pour variables numériques continues. Analyse des valeurs propres, cercle des corrélations et biplot. Prérequis : >= 2 variables numériques.',
    useCase: 'Synthétiser un ensemble de 15 ratios financiers en 2 ou 3 axes synthétiques expliquant la majeure partie de la variance.',
    assumptions: ['Variables quantitatives continues', 'Données centrées-réduites (Moyenne 0, Variance 1)'],
    formulaTitle: 'Diagonalisation de la Matrice de Covariance et Inertie',
    formulaTex: 'C = \\frac{1}{n} X^T X, \\quad C v_k = \\lambda_k v_k, \\quad \\text{Inertie Axe } k = \\frac{\\lambda_k}{\\sum_{j=1}^p \\lambda_j}',
    variables: [
      { symbol: 'C', label: 'Matrice de covariance/corrélation des données centrées-réduites' },
      { symbol: '\\lambda_k', label: 'Valeur propre (Eigenvalue) associée au k-ième composant principal' },
      { symbol: 'v_k', label: 'Vecteur propre (Eigenvector) définissant les combinaisons linéaires des axes' },
      { symbol: 'p', label: 'Nombre total de variables explicatives d\'origine' },
    ],
    formulaNote: 'Règle de Kaiser : Conserver les axes associés aux valeurs propres \\lambda_k > 1.',
    interpretationGuide: [
      {
        metric: 'Variance Expliquée Cumulée',
        description: 'Pourcentage d\'information globale conservée par les axes retenus.',
        thresholds: '> 70%',
        decisionRule: 'Si les axes F1 et F2 cumulent 75% de variance, le plan factoriel 2D restitue fidèlement la structure des données.',
      },
      {
        metric: 'Contributions (CTR) et Cos² (Qualité de représentation)',
        description: 'Degré de représentation des individus et variables sur chaque axe.',
        thresholds: 'Cos² > 0.5',
        decisionRule: 'Une variable avec un Cos² proche de 1 sur l\'axe F1 est parfaitement interprétable sur cet axe.',
      },
    ],
    practicalExample: {
      context: 'Analyse de 10 indicateurs de performance commerciale sur 50 filiales.',
      sampleResult: 'Axe 1 (52% var) = Volume de vente, Axe 2 (24% var) = Rentabilité marginale.',
      conclusion: 'Le plan F1-F2 résume 76% de l\'information et permet de typologiser immédiatement les filiales performantes vs déficitaires.',
    },
  },

  {
    id: 'ca-correspondence-analysis',
    title: 'AFC : analyse factorielle des correspondances',
    category: 'factorielle',
    categoryLabel: 'Analyse factorielle',
    summary: 'Étudie les associations entre deux variables catégorielles via la décomposition d\'une table de contingence en profil-lignes et profil-colonnes. Prérequis : 2 variables catégorielles.',
    useCase: 'Visualiser les affinités entre catégories de métiers et modes de transport préférés.',
    assumptions: ['Deux variables qualitatives catégorielles', 'Table de contingence avec effectifs positifs'],
    formulaTitle: 'Écart au Chi-Deux (d_ij) et Décomposition en Valeurs Singulières (SVD)',
    formulaTex: 'd_{ij} = \\frac{O_{ij} - E_{ij}}{\\sqrt{E_{ij}}}, \\quad Z = D_r^{-1/2} (P - r c^T) D_c^{-1/2} = U \\Lambda V^T',
    variables: [
      { symbol: 'd_{ij}', label: 'Écart d\'association normé entre la ligne i et la colonne j' },
      { symbol: 'P', label: 'Matrice des fréquences relatives (O_{ij} / N)' },
      { symbol: 'r, c', label: 'Vecteurs des marges des lignes et des colonnes' },
      { symbol: '\\Lambda', label: 'Matrice des valeurs singulières (valeurs propres \\lambda_k = \\sigma_k^2)' },
      { symbol: 'U, V', label: 'Matrices des coordonnées factorielles orthogonales pour les lignes et les colonnes' },
    ],
    formulaNote: 'L\'inertie totale de la table est égale à \\chi^2 / N.',
    interpretationGuide: [
      {
        metric: 'Proximité sur la carte factorielle AFC',
        description: 'Distance du Chi-deux entre modalités lignes et colonnes.',
        decisionRule: 'Deux modalités proches sur la carte AFC indiquent une forte association statistique préférentielle.',
      },
    ],
    practicalExample: {
      context: 'Analyse des préférences de marques de voiture selon les tranches d\'âge.',
      sampleResult: 'Axe F1 (68% d\'inertie) oppose les jeunes (Marques sportives) aux séniors (Marques confort).',
      conclusion: 'L\'AFC met en évidence une très forte polarisation de la marque A auprès des moins de 30 ans.',
    },
  },

  {
    id: 'mca-multiple-correspondence-analysis',
    title: 'ACM : analyse des correspondances multiples',
    category: 'factorielle',
    categoryLabel: 'Analyse factorielle',
    summary: 'Analyse factorielle pour plusieurs variables catégorielles. Analyse du nuage des modalités, ratios de corrélation η² et contributions. Prérequis : >= 2 variables catégorielles.',
    useCase: 'Découvrir la structure sous-jacente des réponses à un sondage d\'opinion composé de 20 questions à choix multiples.',
    assumptions: ['Variables exclusivement qualitatives/catégorielles', 'Données encodées sous forme de Tableau Disjonctif Complet (TDC)'],
    formulaTitle: 'Matrice de Burt (B) et Rapport de Corrélation η²',
    formulaTex: 'B = X^T X, \\quad \\eta^2(V, F_k) = \\frac{\\text{SSB}(V, F_k)}{\\text{SST}(F_k)}',
    variables: [
      { symbol: 'B', label: 'Matrice de Burt croisant toutes les variables catégorielles 2 à 2' },
      { symbol: 'X', label: 'Tableau Disjonctif Complet (TDC) d\'encodage binaire des modalités' },
      { symbol: '\\eta^2', label: 'Rapport de corrélation entre la variable qualitative V et l\'axe factoriel F_k' },
      { symbol: '\\text{SSB}, \\text{SST}', label: 'Somme des carrés inter-classes (Between) et totale (Total) pour la liaison avec l\'axe' },
    ],
    formulaNote: 'La correction de Benzécri ou de Green permet de corriger la sous-estimation de la variance expliquée par les axes d\'ACM.',
    interpretationGuide: [
      {
        metric: 'Modalités contributives',
        description: 'Modalités dont la contribution dépasse la contribution moyenne (1 / K).',
        decisionRule: 'Seules les modalités fortement contributives servent à nommer et interpréter la signification de l\'axe.',
      },
    ],
    practicalExample: {
      context: 'Typologie des comportements d\'achat à partir de 15 questions d\'habitudes de consommation.',
      sampleResult: 'Axe 1 (Comportement Éco-responsable) réunit les modalités "Bio", "Vrac" et "Paiement local".',
      conclusion: 'L\'ACM identifie 3 profils types de consommateurs structurant l\'ensemble du marché.',
    },
  },

  {
    id: 'tsne-dbscan',
    title: 'Projection t-SNE et regroupement DBSCAN',
    category: 'clustering',
    categoryLabel: 'Regroupement non linéaire',
    summary: 'Combine la réduction non-linéaire de dimension t-SNE pour la visualisation 2D et le clustering fondé sur la densité DBSCAN. Prérequis : >= 2 variables numériques.',
    useCase: 'Découvrir des formes complexes de clusters non-sphériques (ex: détection de communautés ou cartographie de gènes).',
    assumptions: ['Nécessite le réglage des hyperparamètres Perplexité (t-SNE) et Epsilon / MinSamples (DBSCAN)'],
    formulaTitle: 'Distribution t de Student dans t-SNE et Condition de Densité DBSCAN',
    formulaTex: 'q_{ij} = \\frac{(1 + ||y_i - y_j||^2)^{-1}}{\\sum_{k \\ne l} (1 + ||y_k - y_l||^2)^{-1}}, \\quad |N_\\varepsilon(p)| \\ge \\text{MinPts}',
    variables: [
      { symbol: 'q_{ij}', label: 'Probabilité de jointure entre les points projetés y_i et y_j dans l\'espace 2D réduit' },
      { symbol: 'N_\\varepsilon(p)', label: 'Voisinage de rayon Epsilon autour du point p' },
      { symbol: 'MinPts', label: 'Nombre minimal de points voisins exigés pour former un cœur de cluster' },
    ],
    formulaNote: 'DBSCAN identifie automatiquement les points isolés comme du bruit (outliers), évitant de forcer chaque point dans un cluster.',
    interpretationGuide: [
      {
        metric: 'Points de Bruit (Noise Points / Label -1)',
        description: 'Observations aberrantes qui n\'appartiennent à aucune zone de forte densité.',
        decisionRule: 'Permet de nettoyer les anomalies extrêmes du jeu de données.',
      },
    ],
    practicalExample: {
      context: 'Segmentation de profils d\'utilisateurs à partir de 50 variables comportementales.',
      sampleResult: 't-SNE Perplexité = 30. DBSCAN (Eps=0.5, MinPts=10) isole 4 clusters denses et 3% de bruit.',
      conclusion: 'Découverte de 4 segments comportementaux denses et d\'un groupe de 3% d\'utilisateurs atypiques (bruit).',
    },
  },
];
