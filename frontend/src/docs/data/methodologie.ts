import { AnalysisDoc } from '../types';

/**
 * Concepts propres aux moteurs d'analyse automatique.
 *
 * Ces notions ne figurent dans aucun manuel de statistiques classique parce
 * qu'elles répondent à un problème créé par l'automatisation : quand une
 * machine teste des dizaines d'hypothèses et corrige les données toute seule,
 * il faut pouvoir dire ce que les résultats valent.
 */
export const METHODOLOGIE_ANALYSES: AnalysisDoc[] = [
  {
    id: 'fdr-benjamini-hochberg',
    title: 'Contrôle des fausses découvertes (Benjamini-Hochberg)',
    category: 'methodologie',
    categoryLabel: 'Méthodologie et fiabilité',
    summary:
      'Corrige le seuil de significativité quand de nombreuses hypothèses sont testées dans une même session. Contrôle la proportion attendue de faux positifs parmi les découvertes retenues, plutôt que la probabilité d\'en commettre un seul.',
    useCase:
      'Indispensable dès que l\'analyse est automatisée. Une analyse automatique teste couramment 40 à 60 hypothèses sur un jeu de 10 variables : à 5 %, deux ou trois ressortiraient « significatives » par pur hasard. Appliqué à l\'ensemble de la session, jamais test par test.',
    assumptions: [
      'Les p-values sont valides individuellement (le test sous-jacent est correctement appliqué)',
      'Tous les tests effectués sont comptés, y compris ceux qui n\'ont rien donné',
      'Les tests peuvent être dépendants (BH reste valide sous dépendance positive)',
    ],
    formulaTitle: 'Procédure de Benjamini-Hochberg',
    formulaTex:
      'p_{(1)} \\le p_{(2)} \\le \\dots \\le p_{(m)}, \\quad k = \\max\\left\\{ i : p_{(i)} \\le \\frac{i}{m}\\alpha \\right\\}, \\quad q_{(i)} = \\min_{j \\ge i} \\left\\{ \\min\\left(1, \\frac{m}{j} p_{(j)}\\right) \\right\\}',
    variables: [
      { symbol: 'm', label: 'Nombre total d\'hypothèses testées dans la session' },
      { symbol: 'p_{(i)}', label: 'i-ème p-value par ordre croissant' },
      { symbol: '\\alpha', label: 'Taux de fausses découvertes accepté (5 % par défaut)' },
      { symbol: 'k', label: 'Rang du dernier test rejeté : les k premiers sont retenus' },
      { symbol: 'q_{(i)}', label: 'q-value : plus petit FDR auquel ce test serait retenu' },
    ],
    formulaNote:
      'La q-value est rendue monotone par le minimum courant depuis la droite, ce qui garantit qu\'un test moins significatif ne peut pas obtenir une q-value inférieure à un test plus significatif. Le calcul est délégué à statsmodels et validé contre lui.',
    interpretationGuide: [
      {
        metric: 'q-value',
        description: 'Équivalent de la p-value après correction pour la multiplicité.',
        thresholds: 'q ≤ 0,05',
        decisionRule: 'La découverte est retenue. Parmi l\'ensemble des découvertes retenues, on accepte que 5 % en moyenne soient de faux positifs.',
      },
      {
        metric: 'Nombre d\'hypothèses testées (m)',
        description: 'Dénominateur affiché à l\'écran. Plus il est grand, plus la correction est sévère.',
        decisionRule: 'Un résultat obtenu après 200 tests vaut moins qu\'un résultat obtenu après 3. Le lire avant de conclure.',
      },
      {
        metric: 'Découverte « non confirmée »',
        description: 'Significative isolément, mais qui ne survit pas à la correction.',
        decisionRule: 'À traiter comme une piste, pas comme un résultat. La confirmer sur de nouvelles données avant d\'en tirer une décision.',
      },
      {
        metric: 'Mesure « descriptive »',
        description: 'Information mutuelle, importance de variable : aucune p-value associée.',
        decisionRule: 'Exclue de la correction car ce n\'est pas un test d\'hypothèse. Ne pas la compter comme un résultat confirmé.',
      },
    ],
    practicalExample: {
      context:
        'Exploration d\'un jeu de 12 variables économiques, cible « PIB ». Le moteur exécute 10 sondes et produit 8 tests d\'hypothèse.',
      sampleResult:
        '8 hypothèses testées — 4 survivent à un FDR de 5 %. Une corrélation à r = +0,28 (p = 0,041) obtient q = 0,082 et n\'est pas retenue.',
      conclusion:
        'Isolément, cette corrélation serait déclarée significative. Compte tenu des 8 regards portés sur les données, elle est compatible avec le hasard : on ne la retient pas.',
    },
  },

  {
    id: 'validation-origine-glissante',
    title: 'Validation par origine glissante (séries temporelles)',
    category: 'methodologie',
    categoryLabel: 'Méthodologie et fiabilité',
    summary:
      'Évalue une prévision en respectant l\'ordre du temps : le modèle est entraîné sur le début de la série, prédit l\'horizon suivant, puis l\'origine avance. Seule méthode honnête pour juger un prévisionniste.',
    useCase:
      'Toute comparaison de modèles de prévision. Une validation croisée classique mélange les périodes et entraîne le modèle sur des dates postérieures à celles qu\'il prédit — le score obtenu est alors sans rapport avec sa performance réelle.',
    assumptions: [
      'Les observations sont ordonnées chronologiquement',
      'L\'horizon d\'évaluation correspond à l\'usage visé',
      'Au moins 12 observations d\'entraînement avant la première origine',
    ],
    formulaTitle: 'Erreur absolue moyenne sur fenêtres glissantes',
    formulaTex:
      '\\text{MAE} = \\frac{1}{K}\\sum_{k=1}^{K} \\frac{1}{h}\\sum_{j=1}^{h} \\left| y_{t_k + j} - \\hat{y}_{t_k + j \\mid t_k} \\right|, \\qquad \\text{skill} = 1 - \\frac{\\text{MAE}_{\\text{modèle}}}{\\text{MAE}_{\\text{persistance}}}',
    variables: [
      { symbol: 't_k', label: 'Origine de la k-ième fenêtre : fin de la période d\'entraînement' },
      { symbol: 'h', label: 'Horizon de prévision, en nombre de périodes' },
      { symbol: 'K', label: 'Nombre de fenêtres évaluées' },
      { symbol: '\\hat{y}_{t+j \\mid t}', label: 'Prévision à j périodes, faite avec les seules données jusqu\'à t' },
      { symbol: '\\text{skill}', label: 'Part de l\'erreur de la référence qui est évitée' },
    ],
    formulaNote:
      'La notation « | t » est essentielle : la prévision n\'utilise que l\'information disponible à la date t. C\'est ce qui distingue une évaluation honnête d\'un ajustement rétrospectif.',
    interpretationGuide: [
      {
        metric: 'MAE',
        description: 'Erreur moyenne, dans l\'unité de la variable prédite.',
        decisionRule: 'Plus bas est meilleur. Ne se compare qu\'entre modèles sur la même série et le même horizon.',
      },
      {
        metric: 'Skill vs persistance',
        description: 'Gain relatif face à « demain ressemblera à aujourd\'hui ».',
        thresholds: 'skill > 0',
        decisionRule: 'Le modèle apporte quelque chose. Si skill ≤ 0, la persistance fait aussi bien : le modèle est inutilement complexe.',
      },
      {
        metric: 'Écart-type entre fenêtres',
        description: 'Stabilité de la performance selon la période évaluée.',
        decisionRule: 'Un écart-type du même ordre que la MAE signale un modèle instable, performant sur certaines périodes seulement.',
      },
    ],
    practicalExample: {
      context:
        'Série mensuelle de ventes sur 140 points, saisonnalité annuelle. 4 fenêtres, horizon 4 mois.',
      sampleResult:
        'SARIMA : MAE = 3,005 · Holt-Winters : MAE = 3,027 · Persistance : MAE = 6,262.',
      conclusion:
        'SARIMA évite 52 % de l\'erreur de la persistance : la saisonnalité est réellement exploitable. L\'écart avec Holt-Winters (0,7 %) ne justifie pas le modèle le plus complexe.',
    },
  },

  {
    id: 'reference-naive',
    title: 'Référence naïve et gain d\'un modèle',
    category: 'methodologie',
    categoryLabel: 'Méthodologie et fiabilité',
    summary:
      'Point de comparaison minimal auquel tout modèle est confronté : la moyenne en régression, la classe majoritaire en classification, la dernière valeur observée en prévision. Sans elle, un score n\'est pas interprétable.',
    useCase:
      'Toute comparaison de modèles. Un R² de 0,3 peut être excellent sur un phénomène bruité et catastrophique sur une relation déterministe ; une exactitude de 95 % est nulle si 95 % des observations appartiennent à la même classe.',
    assumptions: [
      'La référence est évaluée avec exactement le même découpage que les modèles',
      'La référence n\'utilise aucune variable explicative',
    ],
    formulaTitle: 'Références et gain',
    formulaTex:
      'R^2 = 1 - \\frac{\\sum(y_i - \\hat{y}_i)^2}{\\sum(y_i - \\bar{y})^2}, \\qquad \\text{gain} = \\text{score}_{\\text{modèle}} - \\text{score}_{\\text{référence}}',
    variables: [
      { symbol: '\\bar{y}', label: 'Moyenne de l\'échantillon d\'entraînement (référence en régression)' },
      { symbol: '\\hat{y}_i', label: 'Prédiction du modèle pour l\'observation i' },
      { symbol: 'R^2', label: 'Part de variance expliquée ; négatif si le modèle fait pire que la moyenne' },
      { symbol: '\\text{gain}', label: 'Écart au point de comparaison : c\'est lui qui se lit, pas le score brut' },
    ],
    formulaNote:
      'Un R² négatif n\'est pas une anomalie de calcul : il signifie que le modèle prédit moins bien que la moyenne. C\'est un résultat, et il doit être affiché comme tel.',
    interpretationGuide: [
      {
        metric: 'Gain vs référence',
        thresholds: 'gain > 0,02',
        decisionRule: 'Le modèle apporte quelque chose. En dessous, les variables disponibles n\'expliquent pas la cible — c\'est une conclusion, pas un échec technique.',
      },
      {
        metric: 'Exactitude équilibrée',
        description: 'Moyenne des taux de bonne détection par classe.',
        decisionRule: 'À préférer à l\'exactitude simple dès qu\'une classe domine. La référence « classe majoritaire » y obtient 0,5, quel que soit le déséquilibre.',
      },
      {
        metric: 'Écart-type entre plis',
        description: 'Variabilité du score selon le découpage de validation.',
        decisionRule: 'Un écart-type supérieur au gain rend la comparaison entre modèles non concluante.',
      },
    ],
    practicalExample: {
      context: 'Régression sur une cible construite comme du bruit pur, 300 observations, 2 variables.',
      sampleResult: 'Meilleur modèle : Lasso, R² = −0,031. Référence (moyenne) : −0,031. Gain : +0,000.',
      conclusion:
        'Aucun modèle ne dépasse la moyenne. Sans la référence affichée, un R² de −0,031 aurait pu passer pour un problème de réglage ; avec elle, la conclusion est nette : il n\'y a rien à prédire.',
    },
  },

  {
    id: 'boucle-correction-gravite',
    title: 'Boucle de correction et gravité cumulée',
    category: 'methodologie',
    categoryLabel: 'Méthodologie et fiabilité',
    summary:
      'Diagnostique les problèmes statistiques, applique des transformations correctrices, re-diagnostique, et recommence tant que la qualité progresse. La gravité cumulée mesure ce qui reste à corriger.',
    useCase:
      'Préparation automatique d\'un jeu de données avant modélisation : doublons, lacunes, valeurs extrêmes, asymétrie, colinéarité, non-stationnarité, hétéroscédasticité.',
    assumptions: [
      'Chaque problème détecté connaît ses remèdes possibles',
      'Le jeu de données d\'origine est conservé : toute correction est réversible',
      'Aucune écriture sans validation explicite de l\'utilisateur',
    ],
    formulaTitle: 'Gravité cumulée et critère d\'arrêt',
    formulaTex:
      'G_t = \\sum_{i \\in \\mathcal{I}_t} s_i, \\qquad \\text{poursuivre si } G_{t} - G_{t+1} \\ge \\delta \\text{ et } t < T_{\\max}',
    variables: [
      { symbol: 'G_t', label: 'Gravité cumulée à l\'itération t : somme des gravités des problèmes restants' },
      { symbol: '\\mathcal{I}_t', label: 'Ensemble des problèmes détectés à l\'itération t' },
      { symbol: 's_i', label: 'Gravité du problème i, normalisée entre 0 et 1' },
      { symbol: '\\delta', label: 'Gain minimal exigé pour retenir une itération (0,02)' },
      { symbol: 'T_{\\max}', label: 'Plafond d\'itérations (5 par défaut)' },
    ],
    formulaNote:
      'Une itération dont le gain est inférieur à δ est annulée : ses corrections ne figurent pas dans le résultat final, et le rapport le signale explicitement. Une correction sans effet mesurable ne doit pas donner l\'illusion d\'avoir amélioré les données.',
    interpretationGuide: [
      {
        metric: 'Gravité initiale → finale',
        decisionRule: 'Mesure l\'ampleur du nettoyage. Une gravité finale élevée signale des problèmes que les transformations disponibles ne résolvent pas.',
      },
      {
        metric: 'Itération « annulée »',
        description: 'Corrections tentées mais écartées faute de gain.',
        decisionRule: 'Information utile : elle indique que la piste a été explorée sans succès, pas qu\'elle a été oubliée.',
      },
      {
        metric: 'Problèmes bloquants restants',
        description: 'Colinéarité, non-stationnarité, hétéroscédasticité : ils invalident les tests d\'un modèle.',
        decisionRule: 'S\'il en reste, les coefficients et intervalles de confiance du modèle ne sont pas fiables. Interpréter avec prudence.',
      },
      {
        metric: 'Colonnes retirées',
        decisionRule: 'Vérifier qu\'aucune variable d\'intérêt métier n\'a été écartée comme redondante. L\'arbitrage privilégie la variable la plus liée à la cible.',
      },
    ],
    practicalExample: {
      context: 'Jeu de 522 lignes, 8 colonnes, comportant doublons, colonne constante, identifiant, variables asymétriques et une paire redondante.',
      sampleResult:
        'Gravité 6,63 → 1,20 en 2 itérations. Colonnes retirées : budget_copie, code_client, inutile. Arrêt : plus aucun remède disponible.',
      conclusion:
        'Le nettoyage a résolu l\'essentiel. Les problèmes restants (valeurs extrêmes) ne sont pas bloquants pour la modélisation, mais méritent un examen manuel.',
    },
  },

  {
    id: 'information-mutuelle',
    title: 'Information mutuelle (sélection de variables)',
    category: 'methodologie',
    categoryLabel: 'Méthodologie et fiabilité',
    summary:
      'Mesure la dépendance entre deux variables sans supposer de forme fonctionnelle. Détecte les liaisons non linéaires que la corrélation de Pearson manque complètement.',
    useCase:
      'Classer les variables explicatives par pertinence avant analyse. Remplace le choix arbitraire des « n premières colonnes » par un ordre fondé sur le lien réel avec la cible.',
    assumptions: [
      'Au moins 8 observations complètes par variable',
      'Les variables qualitatives sont encodées ; leur cardinalité reste raisonnable',
    ],
    formulaTitle: 'Information mutuelle normalisée',
    formulaTex:
      'I(X;Y) = \\sum_{x}\\sum_{y} p(x,y) \\log \\frac{p(x,y)}{p(x)\\,p(y)}, \\qquad \\tilde{I} = \\frac{I(X;Y)}{H(Y)}',
    variables: [
      { symbol: 'I(X;Y)', label: 'Information mutuelle : réduction d\'incertitude sur Y apportée par X' },
      { symbol: 'p(x,y)', label: 'Densité conjointe des deux variables' },
      { symbol: 'H(Y)', label: 'Entropie de la cible, utilisée pour normaliser' },
      { symbol: '\\tilde{I}', label: 'Information mutuelle normalisée entre 0 et 1' },
    ],
    formulaNote:
      'I(X;Y) = 0 si et seulement si X et Y sont indépendantes. Contrairement à la corrélation, l\'information mutuelle ne suppose aucune linéarité et n\'a pas de signe : elle dit qu\'un lien existe, pas dans quel sens.',
    interpretationGuide: [
      {
        metric: 'IM normalisée',
        thresholds: 'IM > 0,25',
        decisionRule: 'Lien substantiel avec la cible. La variable mérite d\'entrer dans le modèle.',
      },
      {
        metric: 'IM élevée avec |r| faible',
        description: 'Signature d\'une relation non linéaire.',
        thresholds: 'IM > 0,25 et |r| < 0,25',
        decisionRule: 'Une régression linéaire manquera cette variable. Envisager un terme quadratique, un découpage en classes, ou un modèle à base d\'arbres.',
      },
      {
        metric: 'IM nulle',
        decisionRule: 'Aucune dépendance détectable, de quelque forme que ce soit. Plus concluant qu\'une corrélation nulle.',
      },
    ],
    practicalExample: {
      context: 'Cible construite comme le carré d\'une variable X, plus du bruit. 300 observations.',
      sampleResult: 'Information mutuelle normalisée : 1,00. Corrélation de Pearson : r = +0,085.',
      conclusion:
        'Pearson conclurait à l\'absence de lien et la variable serait écartée. L\'information mutuelle détecte une dépendance parfaite : c\'est la forme de la relation, pas son existence, que la corrélation ne sait pas voir.',
    },
  },
];
