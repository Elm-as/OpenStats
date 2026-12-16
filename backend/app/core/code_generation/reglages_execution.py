"""
Choix faits par l'application pendant une analyse automatique, transmis au script.

Le script reproductible ne doit pas refaire ses propres choix : il reprend ceux
de l'exécution (transformations appliquées, variables retenues, découpage,
modèle gagnant, ordre ARIMA, régime du VAR) pour retrouver les mêmes chiffres.
"""

from __future__ import annotations

import copy
from typing import Any


def _par_operation(resultats: dict[str, Any]) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for cle, etape in (resultats or {}).items():
        if not isinstance(etape, dict) or etape.get("status") != "success":
            continue
        res = etape.get("result")
        if isinstance(res, dict):
            out[etape.get("operation") or cle] = res
    return out


def _reglages_modele(res: dict[str, Any]) -> dict[str, Any] | None:
    from app.core.modeling_registry import CLASSIFICATION_MODELS, REGRESSION_MODELS

    split = res.get("data_split") or {}
    best = res.get("best") or (res.get("ranking") or [{}])[0]
    task = res.get("task_type") or best.get("task_type") or "regression"
    registre = REGRESSION_MODELS if task == "regression" else CLASSIFICATION_MODELS
    info = registre.get(best.get("model_key") or res.get("best_model_key") or "")
    if not info or not split.get("features") or task != "regression":
        return None
    cls = info["class"]
    return {
        "target": res.get("target"),
        "features": list(split["features"]),
        "temporal_column": split.get("temporal_column") if split.get("strategy") == "time" else None,
        "train_size": int(split.get("train_size") or 0),
        "model_name": best.get("model_name"),
        "module": cls.__module__.rsplit("._", 1)[0],
        "classe": cls.__name__,
        "params": dict(best.get("best_params") or {}),
        "needs_scaling": bool(info.get("needs_scaling")),
        "r2": (best.get("metrics") or {}).get("r2"),
    }


def injecter_reglages(nodes: list[dict[str, Any]], resultats: dict[str, Any]) -> list[dict[str, Any]]:
    """Copie des nœuds, complétés des choix faits pendant l'exécution."""
    par_op = _par_operation(resultats)
    out = copy.deepcopy(nodes)
    for node in out:
        op = node.get("type")
        res = par_op.get(op)
        if res is None:
            continue
        data = node.setdefault("data", {})
        if op == "transform":
            data["transforms"] = [
                {"column": log["column"], "transform": log["transform"]}
                for log in res.get("logs") or []
                if isinstance(log, dict) and log.get("success") and log.get("column")
            ]
        elif op == "model":
            reglages = _reglages_modele(res)
            if reglages:
                data["_app"] = reglages
        elif op == "timeseries":
            ordre = ((res.get("models") or {}).get("arima") or {}).get("order")
            if ordre:
                data["_ordre_arima"] = list(ordre)
        elif op == "timeseries_multivariate":
            regime = (res.get("granger_causality") or {}).get("data_regime")
            if regime:
                data["_regime_granger"] = regime
    return out
