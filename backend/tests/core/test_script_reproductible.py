"""Le script reproductible d'une analyse automatique retrouve les chiffres de l'application.

On exécute l'analyse Auto sur un fichier annuel (avec des valeurs manquantes),
on génère le script Python avec les résultats, on le lance sur le même fichier,
puis on compare les chiffres clés étape par étape.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from app.core.auto_pipeline import build_recipe, detect_dataset_profile, execute_recipe
from app.core.code_generation.python_script import generate_python_script
from app.core.code_generation.reglages_execution import injecter_reglages


def _fichier_annuel() -> pd.DataFrame:
    rng = np.random.default_rng(7)
    n = 30
    annee = np.arange(1995, 1995 + n)
    prix = 2000 + np.cumsum(rng.normal(0, 150, n))
    precip = 1250 + rng.normal(0, 120, n)
    temp = 26 + rng.normal(0, 0.4, n)
    prix_prod = 0.4 * prix + rng.normal(0, 60, n)
    production = 1.2e6 + 25000 * np.arange(n) + 120 * prix + rng.normal(0, 60000, n)
    df = pd.DataFrame({
        "annee": annee, "production": production, "prix_cacao": prix,
        "precip_mm": precip, "temp_moyen": temp, "prix_prod": prix_prod,
    })
    df.loc[[6, 17], "production"] = np.nan
    return df


@pytest.fixture
def execution(tmp_path, monkeypatch):
    monkeypatch.setenv("MPLBACKEND", "Agg")
    df = _fichier_annuel()
    df.to_csv(tmp_path / "donnees.csv", index=False)
    df = pd.read_csv(tmp_path / "donnees.csv")
    profile = detect_dataset_profile(df, user_hint_target="production")
    recipe = build_recipe(profile, target="production", df=df)
    resultats = execute_recipe(df, recipe)["steps"]

    nodes = [
        {"id": f"node_{i}", "type": s.operation, "data": dict(s.params or {})}
        for i, s in enumerate(recipe.steps)
    ]
    script = generate_python_script(injecter_reglages(nodes, resultats), [], "donnees.csv").code
    monkeypatch.chdir(tmp_path)
    espace: dict = {"__name__": "__main__"}
    exec(compile(script, "script_reproductible.py", "exec"), espace)
    par_op = {e.get("operation"): e.get("result") for e in resultats.values() if e.get("status") == "success"}
    return par_op, espace["RESULTATS"]


def test_stationnarite_identique(execution):
    app, script = execution
    attendu = app.get("timeseries_stationarity")
    if not attendu:
        pytest.skip("étape de stationnarité absente de la recette")
    assert "annee" not in attendu, "la colonne de temps ne doit pas être testée"
    for col, res in attendu.items():
        assert script["stationnarite"][col]["adf_p"] == pytest.approx(res["adf"]["p_value"], abs=1e-5), col
        assert script["stationnarite"][col]["specification"] == res["adf"]["specification"], col


def test_johansen_identique(execution):
    app, script = execution
    attendu = app.get("timeseries_cointegration")
    if not attendu or "trace_tests" not in attendu:
        pytest.skip("étape de cointégration absente de la recette")
    assert script["johansen"]["rang"] == attendu["cointegration_rank"]
    traces = [t["statistic"] for t in attendu["trace_tests"]]
    assert script["johansen"]["trace"] == pytest.approx(traces, abs=1e-4)


def test_arima_identique(execution):
    app, script = execution
    arima = ((app.get("timeseries") or {}).get("models") or {}).get("arima")
    if not arima:
        pytest.skip("prévision absente de la recette")
    assert script["arima"]["ordre"] == list(arima["order"])
    assert script["arima"]["aic"] == pytest.approx(arima["aic"], abs=1e-3)


def test_granger_identique(execution):
    app, script = execution
    granger = (app.get("timeseries_multivariate") or {}).get("granger_causality")
    if not granger:
        pytest.skip("analyse multivariée absente de la recette")
    for d in granger["details"]:
        assert script["granger"][f"{d['cause']}->{d['effect']}"] == pytest.approx(d["p_value"], abs=1e-5)


def test_modele_identique(execution):
    app, script = execution
    modele = app.get("model")
    if not modele:
        pytest.skip("modélisation absente de la recette")
    attendu = (modele.get("best") or modele["ranking"][0])["metrics"]["r2"]
    assert script["modele"]["r2"] == pytest.approx(attendu, abs=1e-4)
