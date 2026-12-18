"""Analyses de l'Atelier proposees aussi dans Analyser.

Chaque entree reprend l'executeur du bloc correspondant de l'Atelier : memes
calculs, memes resultats. Les noms des champs sont ceux des blocs.
"""

from __future__ import annotations

from typing import Any

# Cles executables par la route /analysis/advanced, en plus des analyses avancees.
CLES_ATELIER = (
    "bootstrap", "outliers", "testNormality", "chowTest", "granger", "cointegration",
    "clustering", "hierarchicalClustering", "explainability", "regressionDiagnostics",
    "tsDecomposition", "garch", "countModel", "manifold",
)


def _champ(key: str, label: str, options: list[str], *, multi: bool = False, optional: bool = False) -> dict[str, Any]:
    champ: dict[str, Any] = {"key": key, "label": label, "type": "multiselect" if multi else "select", "options": options}
    if optional:
        champ["optional"] = True
    return champ


def _entree(key, label, description, category, icon, ok, requires, fields):
    return {
        "key": key, "label": label, "description": description, "category": category, "icon": icon,
        "available": ok, "requires": requires, "config_fields": fields,
        "reason": None if ok else f"Nécessite {requires}",
    }


def build_atelier_capabilities(numeric_cols: list[str], temporal_cols: list[str], all_cols: list[str]) -> list[dict[str, Any]]:
    """Construit les capacites des analyses de l'Atelier absentes d'Analyser."""
    n_num = len(numeric_cols)
    a_date = len(temporal_cols) >= 1
    return [
        _entree("bootstrap", "Intervalle de confiance (bootstrap)",
                "Intervalle de confiance d'une moyenne ou d'une médiane par rééchantillonnage",
                "descriptive", "bar_chart", n_num >= 1, "1 variable numérique",
                [_champ("column", "Variable", numeric_cols),
                 _champ("statistic", "Statistique", ["mean", "median"])]),
        _entree("outliers", "Valeurs atypiques (Isolation Forest)",
                "Repère les individus atypiques sur l'ensemble des variables numériques",
                "descriptive", "alert_triangle", n_num >= 1, "1 variable numérique", []),
        _entree("testNormality", "Test de normalité",
                "Shapiro-Wilk, Jarque-Bera et d'Agostino sur une variable",
                "hypothesis", "activity", n_num >= 1, "1 variable numérique",
                [_champ("col", "Variable à tester", numeric_cols)]),
        _entree("granger", "Causalité de Granger",
                "Une série aide-t-elle à prévoir une autre ?",
                "timeseries", "trending_up", n_num >= 2, "2 variables numériques",
                [_champ("valueCols", "Séries à tester", numeric_cols, multi=True)]),
        _entree("cointegration", "Cointégration (Johansen)",
                "Relation de long terme entre plusieurs séries",
                "timeseries", "trending_up", n_num >= 2 and a_date, "1 date et 2 variables numériques",
                [_champ("dateCol", "Variable date", temporal_cols),
                 _champ("valueCols", "Séries", numeric_cols, multi=True)]),
        _entree("chowTest", "Rupture structurelle (Chow)",
                "La relation change-t-elle à une date donnée ?",
                "timeseries", "trending_up", n_num >= 2 and a_date, "1 date et 2 variables numériques",
                [_champ("dateCol", "Variable date", temporal_cols),
                 _champ("targetCol", "Variable expliquée", numeric_cols)]),
        _entree("tsDecomposition", "Saisonnalité (STL)",
                "Sépare tendance, saisonnalité et résidus",
                "timeseries", "trending_up", n_num >= 1 and a_date, "1 date et 1 variable numérique",
                [_champ("dateCol", "Variable date", temporal_cols),
                 _champ("valueCol", "Variable", numeric_cols),
                 _champ("period", "Période", ["4", "7", "12", "24", "52"])]),
        _entree("garch", "Volatilité (GARCH)",
                "Volatilité conditionnelle d'une série de rendements",
                "timeseries", "trending_up", n_num >= 1, "1 variable numérique",
                [_champ("valueCol", "Variable", numeric_cols)]),
        _entree("regressionDiagnostics", "Diagnostics de régression",
                "Vérifie les hypothèses d'une régression linéaire (résidus, hétéroscédasticité)",
                "diagnostic", "alert_triangle", n_num >= 2, "2 variables numériques",
                [_champ("targetCol", "Variable expliquée", numeric_cols),
                 _champ("featureCols", "Variables explicatives", numeric_cols, multi=True, optional=True)]),
        _entree("explainability", "Explication du modèle (SHAP)",
                "Quelles variables pèsent le plus dans les prédictions ?",
                "modeling", "sparkles", n_num >= 2, "2 variables",
                [_champ("targetCol", "Variable cible", all_cols)]),
        _entree("countModel", "Modèle de comptage (Poisson)",
                "Expliquer un nombre d'événements, avec binomiale négative si surdispersion",
                "modeling", "trending_up", n_num >= 2, "1 comptage et 1 variable explicative",
                [_champ("targetCol", "Variable de comptage", numeric_cols)]),
        _entree("clustering", "Groupes (k-means)",
                "Regroupe les individus qui se ressemblent",
                "factorielle", "layers", n_num >= 2, "2 variables numériques", []),
        _entree("hierarchicalClustering", "Groupes (CAH)",
                "Classification ascendante hiérarchique avec dendrogramme",
                "factorielle", "layers", n_num >= 2, "2 variables numériques",
                [_champ("n_clusters", "Nombre de groupes", ["2", "3", "4", "5", "6"], optional=True)]),
        _entree("manifold", "Projection (t-SNE)",
                "Représente les individus sur un plan pour voir des groupes",
                "factorielle", "layers", n_num >= 2, "2 variables numériques", []),
    ]
