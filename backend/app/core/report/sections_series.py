"""
Séries temporelles : stationnarité, validation hors échantillon des modèles de
prévision face à la prévision naïve, figure de la prévision ; puis, pour le
multivarié, cointégration et causalités de Granger.
"""

from __future__ import annotations

from app.core.report import figures
from app.core.report.context import ReportContext
from app.core.report.fmt import join_fr, num, pval
from app.core.report.model import Figure, Finding, Paragraph, Section, SectionResult, Table

WINDOW = 365
FREQ = {"D": "quotidienne", "W": "hebdomadaire", "M": "mensuelle", "MS": "mensuelle", "Q": "trimestrielle",
        "QS": "trimestrielle", "A": "annuelle", "Y": "annuelle", "YS": "annuelle", "AS": "annuelle", "H": "horaire"}


def _model_label(key: str, model: dict) -> str:
    name = model.get("model") or key
    order = model.get("order")
    if order:
        name += f"({','.join(str(o) for o in order)})"
    seasonal = model.get("seasonal_order")
    if seasonal:
        name += f"({','.join(str(o) for o in seasonal[:3])})[{seasonal[3]}]"
    return name


def _stationarity_text(st: dict, var: str) -> str:
    adf, kpss = st.get("adf") or {}, st.get("kpss") or {}
    if not adf:
        return ""
    stationary = adf.get("is_stationary") and kpss.get("is_stationary", True)
    return (f"La série {var} est {'stationnaire' if stationary else 'non stationnaire'} en niveau "
            f"(ADF : p = {pval(adf.get('p_value'))}"
            + (f" ; KPSS : p = {pval(kpss.get('p_value'))}" if kpss else "") + ").")


def timeseries_section(ctx: ReportContext) -> SectionResult | None:
    ts = ctx.bundle.get("timeseries") or {}
    models = ts.get("models") or {}
    if not models:
        return None
    var = ts.get("value_col", "la série")
    best_key = ts.get("best_model") or next(iter(models))
    best = models.get(best_key) or {}
    backtest = ts.get("backtest") or {}
    metrics = backtest.get("metriques") or {}
    freq = FREQ.get(str(ts.get("frequency", "")).upper(), "")
    out = SectionResult(method=(
        f"La série {var} ({ts.get('n_observations', '?')} observations{', fréquence ' + freq if freq else ''}) "
        f"est testée en stationnarité (ADF, KPSS), puis modélisée par {join_fr([_model_label(k, m) for k, m in models.items()])}. "
        + (f"Les modèles sont départagés par leur erreur de prévision hors échantillon sur {backtest.get('n_origines')} origines "
           f"glissantes à horizon {backtest.get('horizon')}, comparée à la prévision naïve." if metrics else
           "Les modèles sont départagés par critère d’information.")))

    text = [_stationarity_text(ts.get("stationarity") or {}, var)]
    naive = metrics.get("reference_naive") or {}
    best_m = metrics.get(best_key) or {}
    label = _model_label(best_key, best)
    if best_m and naive:
        beats = backtest.get("bat_la_reference_naive")
        text.append(f"{label} obtient la plus faible erreur (RMSE = {num(best_m.get('rmse'))}), "
                    + (f"soit {num(best_m.get('gain_vs_naive', 0) * 100, 0)} % de mieux que la prévision naïve."
                       if beats else f"sans faire mieux que la prévision naïve (RMSE = {num(naive.get('rmse'))})."))
        out.findings.append(Finding(text[-1], 2))
        if not beats:
            out.limits.append(f"Aucun modèle de prévision de {var} ne bat la prévision naïve : les prévisions "
                              "n’apportent pas d’information au-delà de la dernière valeur observée.")
    forecast = best.get("forecast") or {}
    if forecast.get("values"):
        steps = len(forecast["values"])
        text.append(f"Sur {steps} pas, la prévision atteint {num(forecast['values'][-1])}"
                    + (f" (IC 95 % : {num(forecast['lower_ci'][-1])} à {num(forecast['upper_ci'][-1])})."
                       if forecast.get("lower_ci") else "."))
    blocks = [Paragraph(" ".join(t for t in text if t))]

    if metrics:
        rows, styles = [], []
        for key in backtest.get("classement") or [k for k in metrics if k != "reference_naive"]:
            m = metrics.get(key) or {}
            rows.append([_model_label(key, models.get(key, {})), num(m.get("rmse")), num(m.get("mae")), num(m.get("mape"), 2)])
            styles.append("best" if key == best_key else "")
        if naive:
            rows.append(["Référence : prévision naïve", num(naive.get("rmse")), num(naive.get("mae")), num(naive.get("mape"), 2)])
            styles.append("ref sep")
        blocks.append(Table(f"Erreurs de prévision hors échantillon pour {var}", ["Modèle", "RMSE", "MAE", "MAPE (%)"],
                            rows, row_styles=styles,
                            note=f"Moyenne sur {backtest.get('n_origines')} origines glissantes, horizon {backtest.get('horizon')}."))
    history = best.get("history") or {}
    if history.get("values"):
        notes = []
        if len(history["values"]) > WINDOW:
            history = {"dates": history["dates"][-WINDOW:], "values": history["values"][-WINDOW:]}
            notes.append(f"Seules les {WINDOW} dernières observations sont tracées.")
        if forecast.get("lower_ci"):
            notes.append("La zone ombrée est l’intervalle de confiance à 95 % de la prévision.")
        blocks.append(Figure(f"Série {var} observée et prévision du modèle {label}",
                             figures.series(history, title_y=var, forecast=forecast), note=" ".join(notes)))
    out.section = Section(f"Série temporelle : {var}", blocks)
    return out


def multivariate_section(ctx: ReportContext) -> SectionResult | None:
    mv = ctx.bundle.get("multivariate_timeseries") or {}
    cols = mv.get("value_cols") or []
    if not cols or not mv.get("models"):
        return None
    best_key = mv.get("best_model") or next(iter(mv["models"]))
    best = mv["models"].get(best_key) or {}
    out = SectionResult(method=(
        f"Les dynamiques croisées de {join_fr(cols)} sont étudiées par un modèle {best.get('model', best_key.upper())}"
        + (f" à {best.get('lag_order')} retards" if best.get("lag_order") else "")
        + ", après tests de stationnarité, test de cointégration de Johansen et tests de causalité de Granger."))
    text = []
    if mv.get("recommendation"):
        text.append(mv["recommendation"])
    joh = mv.get("johansen_cointegration") or {}
    if joh:
        rank = joh.get("cointegration_rank", 0)
        if joh.get("columns"):
            text.append(f"Le test de Johansen porte sur {join_fr(joh['columns'])}.")
        text.append("Le test de Johansen ne met en évidence aucune relation de long terme." if not joh.get("has_cointegration")
                    else f"Le test de Johansen retient {rank} relation{'s' if rank > 1 else ''} de cointégration.")
    granger = [d for d in ((mv.get("granger_causality") or {}).get("details") or []) if d.get("significant")]
    blocks = [Paragraph(" ".join(text))] if text else []
    if granger:
        out.findings.append(Finding(f"{granger[0]['cause']} précède {granger[0]['effect']} au sens de Granger "
                                    f"(p {pval(granger[0]['p_value'])}).", 3))
        blocks.append(Table("Causalités de Granger significatives", ["Cause", "Effet", "Retard", "p"],
                            [[d["cause"], d["effect"], str(d.get("optimal_lag", "—")), pval(d["p_value"])] for d in granger[:12]],
                            note="Causalité au sens de Granger : les valeurs passées de la cause améliorent la prévision de l’effet. "
                                 "Ce n’est pas une preuve de causalité au sens strict.", left=(0, 1)))
        out.limits.append("La causalité de Granger est prédictive, pas structurelle : elle n’établit pas de lien de cause à effet.")
    else:
        blocks.append(Paragraph("Aucune causalité de Granger n’est significative au seuil de 5 %."))
    out.section = Section("Séries temporelles multivariées", blocks)
    return out
