"""
Exécute une PipelineRecipe : appelle les modules backend appropriés.

Note : la persistance des résultats reste à la charge des endpoints qui
mutent l'état du dataset (analysis_results, model_results, etc.).
Ici on agrège les sorties dans un dict.
"""

from __future__ import annotations

from dataclasses import asdict
from typing import Any
import logging

import pandas as pd

from app.core.auto_pipeline.recipe import PipelineRecipe, PipelineStep
from app.core.auto_pipeline.reporting import (
    _build_explainability_payload,
    _build_insights_payload,
    _build_report_payload,
    _collect_pipeline_insights,
    _get_step_output,
)


logger = logging.getLogger(__name__)


def execute_recipe(
    df: pd.DataFrame,
    recipe: PipelineRecipe,
    execute_optional: bool = False,
) -> dict[str, Any]:
    """Exécute chaque étape d'une recipe et retourne les résultats agrégés.

    Args:
        df: DataFrame à analyser (déjà chargé).
        recipe: PipelineRecipe à exécuter.
        execute_optional: si True, exécute aussi les étapes marquées optional.

    Returns:
        dict { step_key: { status, duration_ms, result | error } }
    """
    import time

    results: dict[str, Any] = {
        "title": recipe.title,
        "problem_type": recipe.problem_type,
        "target": recipe.target,
        "recipe": recipe,
        "steps": {},
    }

    # DataFrame travaillé (peut être muté par cleaning/transforms)
    work_df = df.copy()

    for step in recipe.steps:
        if step.optional and not execute_optional:
            results["steps"][step.key] = {
                "status": "skipped",
                "reason": "optional",
                "label": step.label,
            }
            continue

        t0 = time.time()
        step_result: dict[str, Any] = {"label": step.label, "operation": step.operation}

        try:
            output = _dispatch(step, work_df, results)
            # Mutation du df si cleaning ou transform a renvoyé un nouveau df
            if step.operation in ("clean", "transform") and isinstance(output, dict) and "df" in output:
                work_df = output["df"]
                output.pop("df", None)

                # Conservation des données transformées pour les étapes downstream (modélisation, stats)
                if step.operation == "transform":
                    logger.info("Pipeline: %d colonnes prêtes après transformation", work_df.shape[1])

            if _reports_error(output):
                raise StepFailed(output.get("error") or output.get("message") or "Échec sans message")
            step_result["status"] = "success"
            step_result["result"] = output
        except Exception as e:
            logger.exception("Pipeline step %s failed", step.key)
            step_result["status"] = "error"
            step_result["error"] = str(e)

        step_result["duration_ms"] = int((time.time() - t0) * 1000)
        results["steps"][step.key] = step_result

    results.update(_overall_status(results["steps"]))
    return results


class StepFailed(Exception):
    """Une étape a renvoyé un résultat d'erreur au lieu de lever une exception."""


def _reports_error(output: Any) -> bool:
    return isinstance(output, dict) and output.get("status") == "error"


def _overall_status(steps: dict[str, Any]) -> dict[str, Any]:
    """`success` si tout a abouti, `partial` si certaines étapes ont échoué, `error` si toutes."""
    ran = {k: v for k, v in steps.items() if v.get("status") != "skipped"}
    failed = [k for k, v in ran.items() if v.get("status") == "error"]
    if not failed:
        status = "success"
    elif len(failed) == len(ran):
        status = "error"
    else:
        status = "partial"
    return {"status": status, "failed_steps": failed}


# ── Dispatcher ───────────────────────────────────────────────────────────


def _dispatch(step: PipelineStep, df: pd.DataFrame, ctx: dict[str, Any]) -> Any:
    """Aiguille vers la bonne fonction métier."""
    op = step.operation
    params = step.params or {}

    if op == "clean":
        return _exec_clean(df, {**params, "target": ctx.get("target")})

    if op == "descriptive":
        from app.core.analysis import compute_descriptive_stats
        return compute_descriptive_stats(df, bootstrap_ci=params.get("bootstrap_ci", False))

    if op == "correlation":
        from app.core.analysis import compute_correlation_matrix
        return compute_correlation_matrix(df, method=params.get("method", "pearson"))

    if op == "vif":
        from app.core.analysis import compute_vif
        return compute_vif(df)

    if op == "transform_recommend":
        from app.core.transformations import recommend_transforms
        return {"recommendations": recommend_transforms(df)}

    if op == "transform":
        from app.core.transformations import apply_transforms_to_df
        transforms = params.get("transforms", [])
        if not transforms and "column" in params and "transform" in params:
            transforms = [params]
        if not transforms:
            return {"status": "skipped", "message": "Aucune transformation spécifiée"}
        clean_transforms = []
        for t in transforms:
            t_copy = dict(t)
            if t_copy.get("transform") in ("standardize", "minmax", "robust", "quantile", "power"):
                t_copy.setdefault("replace", True)
            clean_transforms.append(t_copy)
        df_res, logs = apply_transforms_to_df(df, clean_transforms)
        return {"logs": logs, "df": df_res}


    if op == "pca":
        from app.core.factor_analysis import run_pca
        return run_pca(df, columns=params.get("columns"))

    if op == "model":
        from app.core.modeling import train_competitive, prepare_data
        target = params["target_col"]
        task_type = params.get("task_type") or params.get("problem_type")
        data = prepare_data(df, target, task_type=task_type)
        result = train_competitive(
            data,
            model_keys=params.get("model_keys"),
            cv_folds=params.get("cv_folds", 5),
            task_type=task_type,
        )
        if result.get("ranking"):
            result["best"] = result["ranking"][0]
        split = data.get("split_info", {})
        result["data_split"] = {
            "train_size": len(data["X_train"]),
            "test_size": len(data["X_test"]),
            "features": data["feature_names"],
            "strategy": split.get("strategy"),
            "temporal_column": split.get("temporal_column"),
            "rows_without_target": data.get("rows_without_target", 0),
        }
        result["target"] = target
        return result

    if op == "count_model":
        from app.core.count_models import ajuster_modele_comptage
        return ajuster_modele_comptage(df, params["target_col"], params.get("covariates") or [])

    if op == "regression_diagnostics":
        from app.core.regression_diagnostics import diagnostiquer_regression
        return diagnostiquer_regression(df, params["target_col"], params.get("feature_cols") or [])

    if op == "panel":
        from app.core.panel_models import fit_panel_models
        return fit_panel_models(
            df,
            entity_col=params["entity_col"],
            time_col=params["time_col"],
            target_col=params["target_col"],
            covariates=params.get("covariates"),
        )

    if op == "timeseries_stationarity":
        from app.core.timeseries.stationarity import test_stationarity
        data = _series_alignees(df, params)
        res = {}
        for c in list(data.columns)[:10]:
            try:
                res[c] = test_stationarity(data[c].dropna())
            except Exception as e:
                res[c] = {"error": str(e)}
        return res

    if op == "timeseries_cointegration":
        from app.core.timeseries.multivariate import test_johansen_cointegration
        data = _series_alignees(df, params)
        if data.shape[1] >= 2:
            res = test_johansen_cointegration(data.dropna())
            res["columns"] = list(data.columns)
            return res
        return {"status": "skipped", "message": "Nécessite au moins 2 séries numériques"}

    if op == "timeseries":
        from app.core.timeseries import run_timeseries_analysis
        return run_timeseries_analysis(
            df,
            date_col=params["date_col"],
            value_col=params["value_col"],
            forecast_steps=params.get("forecast_steps", 10),
        )

    if op == "timeseries_multivariate":
        from app.core.timeseries import run_multivariate_timeseries_analysis
        res = run_multivariate_timeseries_analysis(
            df,
            date_col=params["date_col"],
            value_cols=params["value_cols"],
            forecast_steps=params.get("forecast_steps", 10),
        )
        # Un seul test de Johansen dans le rapport : celui de l'étape dédiée,
        # qui porte sur les seules séries intégrées.
        coint = (ctx.get("steps") or {}).get("timeseries_cointegration") or {}
        if isinstance(res, dict) and coint.get("status") == "success":
            res["johansen_cointegration"] = coint["result"]
        return res

    if op == "survival":
        from app.core.survival_analysis import run_survival_analysis
        return run_survival_analysis(
            df,
            duration_col=params.get("durationCol"),
            event_col=params.get("eventCol"),
            group_col=params.get("groupCol"),
            covariates=params.get("covariates"),
        )

    if op == "causal":
        from app.core.causal_regression import CausalColumns, run_causal_estimate
        columns = CausalColumns(
            outcome=params.get("outcomeCol"),
            treatment=params.get("treatmentCol"),
            time=params.get("timeCol"),
            instrument=params.get("instrumentCol"),
        )
        return run_causal_estimate(df, params.get("method", "did"), columns, params)

    if op == "manifold":
        from app.core.manifold_projection import run_manifold_projection
        return run_manifold_projection(df)

    if op == "explainability":
        return _build_explainability_payload(ctx)

    if op == "insights":
        return _build_insights_payload(ctx)

    if op == "report":
        return _build_report_payload(df, ctx)

    raise ValueError(f"Opération inconnue : {op}")




def _exec_clean(df: pd.DataFrame, params: dict[str, Any]) -> dict[str, Any]:
    """Exécute les actions de cleaning sur le DataFrame."""
    actions = params.get("actions", [])
    cleaned = df.copy()
    summary: dict[str, Any] = {"actions": [], "before_rows": len(df), "before_cols": df.shape[1]}

    if "remove_duplicates" in actions:
        before = len(cleaned)
        cleaned = cleaned.drop_duplicates()
        summary["actions"].append({"action": "remove_duplicates", "removed": before - len(cleaned)})

    if "drop_high_missing_cols" in actions:
        cols = params.get("high_missing_cols", [])
        cols_to_drop = [c for c in cols if c in cleaned.columns]
        cleaned = cleaned.drop(columns=cols_to_drop)
        summary["actions"].append({"action": "drop_high_missing_cols", "dropped": cols_to_drop})

    if "drop_constant_cols" in actions:
        cols = params.get("constant_cols", [])
        cols_to_drop = [c for c in cols if c in cleaned.columns]
        cleaned = cleaned.drop(columns=cols_to_drop)
        summary["actions"].append({"action": "drop_constant_cols", "dropped": cols_to_drop})

    if "impute_missing" in actions:
        # Imputation simple : médiane numériques / mode catégorielles.
        # La cible n'est jamais imputée : ses lignes manquantes sont écartées
        # au moment de la modélisation, et le compte en est donné.
        n_imputed = 0
        target = params.get("target")
        for col in cleaned.columns:
            if col != target and cleaned[col].isna().any():
                if pd.api.types.is_numeric_dtype(cleaned[col]):
                    val = cleaned[col].median()
                else:
                    mode = cleaned[col].mode()
                    val = mode.iloc[0] if not mode.empty else "missing"
                n_filled = cleaned[col].isna().sum()
                cleaned[col] = cleaned[col].fillna(val)
                n_imputed += n_filled
        summary["actions"].append({"action": "impute_missing", "n_imputed": int(n_imputed)})

    summary["after_rows"] = len(cleaned)
    summary["after_cols"] = cleaned.shape[1]
    summary["df"] = cleaned  # retourné pour mutation downstream
    return summary


def _series_alignees(df: pd.DataFrame, params: dict[str, Any]) -> pd.DataFrame:
    """Séries numériques triées par date, sans la colonne de temps.

    Même préparation que la prévision et le VAR : tri par date, une ligne par
    date, valeur manquante remplacée par la précédente. Sans colonne de date,
    l'ordre du fichier est gardé.
    """
    date_col = params.get("date_col")
    cols = params.get("columns") or list(df.select_dtypes(include="number").columns)
    cols = [c for c in cols if c != date_col and c in df.columns]
    if date_col and date_col in df.columns:
        from app.core.timeseries.series_preparation import _prepare_multivariate
        return _prepare_multivariate(df, date_col, cols)
    return df[cols].apply(pd.to_numeric, errors="coerce")
