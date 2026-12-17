"""Les analyses de l'Atelier proposees dans Analyser s'executent depuis l'assistant."""

from __future__ import annotations

import io

import numpy as np
import pandas as pd

from app.api.v1.analysis.atelier_capabilities import CLES_ATELIER
from tests.e2e.conftest import upload_test_dataset


def _fichier() -> bytes:
    rng = np.random.default_rng(11)
    n = 60
    tendance = np.cumsum(rng.normal(0, 1, n))
    df = pd.DataFrame({
        "date": pd.date_range("2015-01-01", periods=n, freq="MS").strftime("%Y-%m-%d"),
        "prix": 50 + tendance + rng.normal(0, 0.5, n),
        "production": 30 + 0.8 * tendance + rng.normal(0, 0.5, n),
        "pluie": rng.normal(100, 10, n),
        "visites": rng.poisson(4, n),
    })
    tampon = io.BytesIO()
    df.to_csv(tampon, index=False)
    return tampon.getvalue()


def _config(entree: dict) -> dict:
    config = {}
    for champ in entree["config_fields"]:
        options = champ["options"]
        if champ["type"] == "multiselect":
            config[champ["key"]] = ",".join(options[:2])
        elif champ["key"] == "targetCol" and entree["key"] == "countModel":
            config[champ["key"]] = "visites"
        elif champ["key"] == "period":
            config[champ["key"]] = "12"
        elif options:
            config[champ["key"]] = options[0]
    return config


def test_analyses_atelier_dans_analyser(e2e_client, e2e_headers):
    ds = upload_test_dataset(e2e_client, e2e_headers, {"bytes": _fichier(), "name": "Atelier dans Analyser"})
    dataset_id = ds["dataset_id"]

    capacites = e2e_client.get(f"/api/v1/datasets/{dataset_id}/capabilities", headers=e2e_headers).get_json()
    entrees = {a["key"]: a for a in capacites["analyses"] if a["key"] in CLES_ATELIER}
    assert set(entrees) == set(CLES_ATELIER)

    echecs = {}
    for cle, entree in entrees.items():
        assert entree["available"], cle
        res = e2e_client.post(
            f"/api/v1/datasets/{dataset_id}/analysis/advanced",
            json={"analysis_key": cle, "params": _config(entree)},
            headers=e2e_headers,
        )
        if res.status_code != 200:
            echecs[cle] = res.get_json()
    assert not echecs, echecs
