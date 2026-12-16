"""
Traduction des noeuds d'econometrie, series temporelles et causalite en Python.
"""

from __future__ import annotations

from typing import Any

from app.core.code_generation.emitter import CodeBlock, py_cols, py_literal
from app.core.code_generation.python_nodes_prep import columns_helper, target_helper

PANDAS = "import pandas as pd"
PLT = "import matplotlib.pyplot as plt"
SM = "import statsmodels.api as sm"


AIDES_TEMPORELLES = """RESULTATS = globals().setdefault('RESULTATS', {})


def lire_dates(brut):
    \"\"\"Dates lues comme l'application : une annee seule (1995) est une annee.\"\"\"
    num = pd.to_numeric(brut, errors='coerce')
    if num.notna().mean() > 0.9 and ((num.dropna() % 1 == 0) & num.dropna().between(1000, 3000)).all():
        return pd.to_datetime(num.astype('Int64').astype(str), format='%Y', errors='coerce')
    txt = brut.astype(str).str.strip()
    if txt[brut.notna()].str.fullmatch(r'\\d{4}').mean() > 0.9:
        return pd.to_datetime(txt, format='%Y', errors='coerce')
    return pd.to_datetime(brut, errors='coerce')


def series_temporelles(df, date_col, colonnes):
    \"\"\"Meme preparation que l'application : tri par date, une ligne par date,
    valeur manquante remplacee par la precedente (puis la suivante au debut).\"\"\"
    if not date_col:
        return df[colonnes].apply(pd.to_numeric, errors='coerce')
    dates = lire_dates(df[date_col])
    t = df[colonnes].astype(float).set_axis(dates.values)
    t = t[dates.notna().values].sort_index()
    t = t[~t.index.duplicated(keep='last')]
    freq = pd.infer_freq(t.index) if len(t) > 2 else None
    if freq:
        t = t.asfreq(freq)
    return t.ffill().bfill()


def stationnarite(s):
    \"\"\"ADF avec constante, ou constante + tendance si seule celle-ci rejette la
    racine unitaire ; KPSS avec la meme specification (regle de l'application).\"\"\"
    s = s.dropna()
    adf_c = adfuller(s, autolag='AIC', regression='c')
    adf_ct = adfuller(s, autolag='AIC', regression='ct')
    tendance = adf_ct[1] < 0.05 and adf_c[1] >= 0.05
    adf = adf_ct if tendance else adf_c
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        kp = kpss(s, regression='ct' if tendance else 'c', nlags='auto')
    return {'specification': 'constante + tendance' if tendance else 'constante',
            'adf_p': float(adf[1]), 'kpss_p': float(kp[1]),
            'stationnaire': bool(adf[1] < 0.05)}"""

IMPORTS_TEMPORELS = [
    PANDAS,
    "import warnings",
    "from statsmodels.tsa.stattools import adfuller, kpss",
    AIDES_TEMPORELLES,
]


def _date(params: dict[str, Any]) -> str:
    d = params.get("date_col") or params.get("dateCol")
    return py_literal(str(d)) if d else "None"


def _sans_date(cols: list[str], params: dict[str, Any]) -> list[str]:
    d = params.get("date_col") or params.get("dateCol")
    return [c for c in cols if c != d]


def emit_stationarity(params: dict[str, Any]) -> CodeBlock:
    cols = _sans_date(columns_helper(params, "columns"), params)
    subset = py_cols(cols) if cols else "[c for c in df.select_dtypes(include='number').columns if c != " + _date(params) + "]"
    return CodeBlock(
        imports=IMPORTS_TEMPORELS,
        body=[
            "# Tests de stationnarite (ADF et KPSS)",
            f"_ts = series_temporelles(df, {_date(params)}, {subset})",
            "RESULTATS['stationnarite'] = {}",
            "for col in list(_ts.columns)[:10]:",
            "    _r = stationnarite(_ts[col])",
            "    RESULTATS['stationnarite'][col] = _r",
            "    print(f\"{col:20s} ADF p={_r['adf_p']:.4f} ({_r['specification']})  KPSS p={_r['kpss_p']:.4f}\")",
        ],
    )


def emit_cointegration(params: dict[str, Any]) -> CodeBlock:
    cols = _sans_date(columns_helper(params, "columns"), params)
    subset = py_cols(cols) if cols else "[c for c in df.select_dtypes(include='number').columns if c != " + _date(params) + "][:5]"
    return CodeBlock(
        imports=IMPORTS_TEMPORELS + ["from statsmodels.tsa.vector_ar.vecm import coint_johansen"],
        body=[
            "# Test de cointegration de Johansen (constante, 1 retard en differences)",
            f"_data = series_temporelles(df, {_date(params)}, {subset}).dropna()",
            "_res = coint_johansen(_data, det_order=0, k_ar_diff=1)",
            "_rang = 0",
            "for i, stat in enumerate(_res.lr1):",
            "    print(f'r <= {i} : trace={stat:.3f}  seuil 5%={_res.cvt[i, 1]:.3f}')",
            "    if stat > _res.cvt[i, 1] and _rang == i:",
            "        _rang = i + 1",
            "print('Relations de cointegration retenues :', _rang)",
            "RESULTATS['johansen'] = {'rang': _rang, 'trace': [float(x) for x in _res.lr1]}",
        ],
    )


def emit_timeseries(params: dict[str, Any]) -> CodeBlock:
    value = target_helper(params) or params.get("value_col")
    steps = int(params.get("forecast_steps", 10) or 10)
    if not value:
        return CodeBlock(
            body=["# Prevision : aucune variable a prevoir configuree."],
            note="serie manquante",
        )
    body = [
        "# Prevision temporelle (ARIMA)",
        f"_serie = series_temporelles(df, {_date(params)}, [{py_literal(value)}])[{py_literal(value)}].dropna()",
    ]
    ordre = params.get("_ordre_arima")
    if ordre:
        body += [f"_best = {tuple(int(x) for x in ordre)}  # ordre retenu par l'application"]
    else:
        body += [
            "# d fixe par stationnarite, (p, q) par AIC, comme l'application",
            "_d, _test = 0, _serie.copy()",
            "while _d < 2 and len(_test) >= 10 and not (stationnarite(_test)['stationnaire']):",
            "    _test = _test.diff().dropna(); _d += 1",
            "_best, _best_aic = (1, _d, 1), float('inf')",
            "for _p in range(3):",
            "    for _q in range(3):",
            "        if _p == 0 and _q == 0:",
            "            continue",
            "        try:",
            "            with warnings.catch_warnings():",
            "                warnings.simplefilter('ignore')",
            "                _fit = ARIMA(_serie, order=(_p, _d, _q)).fit()",
            "        except Exception:",
            "            continue",
            "        if _fit.aic < _best_aic:",
            "            _best_aic, _best = _fit.aic, (_p, _d, _q)",
        ]
    body += [
        "with warnings.catch_warnings():",
        "    warnings.simplefilter('ignore')",
        "    _model = ARIMA(_serie, order=_best).fit()",
        "print('Ordre ARIMA :', _best, ' AIC :', round(_model.aic, 3))",
        "RESULTATS['arima'] = {'ordre': list(_best), 'aic': float(_model.aic)}",
        f"print(_model.get_forecast(steps={steps}).summary_frame())",
    ]
    return CodeBlock(
        imports=IMPORTS_TEMPORELS + ["from statsmodels.tsa.arima.model import ARIMA"],
        body=body,
    )


def emit_multivariate_timeseries(params: dict[str, Any]) -> CodeBlock:
    cols = _sans_date(columns_helper(params, "value_cols", "columns"), params)
    subset = py_cols(cols) if cols else "[c for c in df.select_dtypes(include='number').columns if c != " + _date(params) + "][:5]"
    regime = params.get("_regime_granger")
    body = [
        "# Causalite de Granger par paires (retard choisi par le BIC, 4 au plus)",
        f"_data = series_temporelles(df, {_date(params)}, {subset})",
        "_diff = pd.DataFrame(index=_data.index)",
        "for col in _data.columns:",
        "    _s, _o = _data[col], 0",
        "    while _o < 2 and not stationnarite(_s)['stationnaire']:",
        "        _s, _o = _s.diff().dropna(), _o + 1",
        "    _diff[col] = _s.reindex(_data.index)",
        "_diff = _diff.dropna()",
        "_tous_stationnaires = all(stationnarite(_data[c])['stationnaire'] and stationnarite(_data[c])['kpss_p'] > 0.05 for c in _data.columns)",
    ]
    if regime:
        body.append(f"_g = _data if {py_literal(regime)} == 'levels' else _diff  # regime retenu par l'application")
    else:
        body.append("_g = _data if _tous_stationnaires else _diff")
    body += [
        "RESULTATS['granger'] = {}",
        "for _cause in _g.columns:",
        "    for _effet in _g.columns:",
        "        if _cause == _effet:",
        "            continue",
        "        _paire = _g[[_effet, _cause]].dropna()",
        "        if len(_paire) < 9:",
        "            continue",
        "        _lag = max(1, int(VAR(_paire.to_numpy()).select_order(4).selected_orders['bic']))",
        "        with warnings.catch_warnings():",
        "            warnings.simplefilter('ignore')",
        "            _p = grangercausalitytests(_paire, maxlag=[_lag])[_lag][0]['ssr_ftest'][1]",
        "        RESULTATS['granger'][f'{_cause}->{_effet}'] = float(_p)",
        "        if _p < 0.05:",
        "            print(f'{_cause} precede {_effet} (retard {_lag}, p={_p:.4f})')",
    ]
    return CodeBlock(
        imports=IMPORTS_TEMPORELS + [
            "from statsmodels.tsa.api import VAR",
            "from statsmodels.tsa.stattools import grangercausalitytests",
        ],
        body=body,
    )


def emit_survival(params: dict[str, Any]) -> CodeBlock:
    duration = params.get("durationCol") or params.get("duration_col")
    event = params.get("eventCol") or params.get("event_col")
    if not duration or not event:
        return CodeBlock(
            body=[
                "# Analyse de survie : colonnes duree/evenement non"
                " configurees."
            ],
            note="colonnes duree/evenement manquantes",
        )
    return CodeBlock(
        imports=[PANDAS, PLT, "from lifelines import KaplanMeierFitter"],
        body=[
            "# Analyse de survie (Kaplan-Meier)",
            (
                f"_sub = df[[{py_literal(str(duration))},"
                f" {py_literal(str(event))}]]"
                ".dropna()"
            ),
            "_km = KaplanMeierFitter()",
            (
                f"_km.fit(_sub[{py_literal(str(duration))}],"
                f" event_observed=_sub[{py_literal(str(event))}])"
            ),
            "print(_km.median_survival_time_)",
            "_km.plot_survival_function()",
            "plt.title('Courbe de survie'); plt.tight_layout(); plt.show()",
        ],
    )


def emit_causal(params: dict[str, Any]) -> CodeBlock:
    treat = params.get("treatmentCol") or params.get("treatment_col")
    outcome = params.get("outcomeCol") or params.get("outcome_col")
    period = params.get("timeCol") or params.get("time_col")
    if not (treat and outcome and period):
        return CodeBlock(
            body=[
                "# Inference causale : colonnes"
                " traitement/resultat/periode non configurees."
            ],
            note="colonnes DiD manquantes",
        )
    return CodeBlock(
        imports=[PANDAS, SM],
        body=[
            "# Inference causale : difference des differences",
            (
                f"_sub = df[[{py_literal(str(outcome))}, {py_literal(str(treat))},"
                f" {py_literal(str(period))}]]"
                ".dropna().copy()"
            ),
            (
                f"_sub['_interaction'] = _sub[{py_literal(str(treat))}] *"
                f" _sub[{py_literal(str(period))}]"
            ),
            (
                f"_X = sm.add_constant(_sub[[{py_literal(str(treat))},"
                f" {py_literal(str(period))}, '_interaction']])"
            ),
            f"_did = sm.OLS(_sub[{py_literal(str(outcome))}], _X).fit()",
            "print(_did.summary())",
            "print('Effet causal (ATT) :', round(_did.params['_interaction'], 6))",
        ],
    )


def emit_hypothesis(params: dict[str, Any]) -> CodeBlock:
    group = params.get("groupCol") or params.get("group_col")
    value = target_helper(params) or params.get("valueCol")
    if not (group and value):
        return CodeBlock(
            body=["# Test d'hypothese : colonnes groupe/valeur non configurees."],
            note="colonnes de test manquantes",
        )
    return CodeBlock(
        imports=[PANDAS, "from scipy import stats"],
        body=[
            "# Comparaison de groupes",
            (
                f"_groupes = [g[{py_literal(str(value))}].dropna().values "
                f"for _, g in df[[{py_literal(str(group))},"
                f" {py_literal(str(value))}]]"
                ".dropna()"
                f".groupby({py_literal(str(group))}, observed=True)]"
            ),
            "_groupes = [g for g in _groupes if len(g) >= 3]",
            "if len(_groupes) == 2:",
            (
                "    _stat, _p = stats.ttest_ind(_groupes[0], _groupes[1],"
                " equal_var=False)"
            ),
            "    print(f'Test t de Welch : t={_stat:.4f}  p={_p:.4g}')",
            "elif len(_groupes) > 2:",
            "    _stat, _p = stats.f_oneway(*_groupes)",
            "    print(f'ANOVA : F={_stat:.4f}  p={_p:.4g}')",
            "else:",
            "    print('Pas assez de groupes exploitables.')",
        ],
    )
