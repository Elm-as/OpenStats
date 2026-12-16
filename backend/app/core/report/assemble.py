"""
Assemble un rapport à partir de ce qui a réellement été calculé.

Chaque analyse disponible apporte sa section, sa phrase de méthode, ses
constats et ses limites ; une analyse absente n'apporte rien. Le rapport
grandit donc avec le travail fait, sans section vide ni texte de remplissage.
"""

from __future__ import annotations

import base64
import importlib
import re
from typing import Callable

import pandas as pd

from app.core.report.context import ReportContext, build_context
from app.core.report.fmt import num, plural, today
from app.core.report.model import Bullets, Figure, Paragraph, Report, Section, SectionResult
from app.core.report.sections_data import correlation_section, data_section, period_of
from app.core.report.sections_factor import pca_section
from app.core.report.sections_models import models_section
from app.core.report.sections_series import multivariate_section, timeseries_section
from app.core.report.sections_tests import tests_section

RESULT_SECTIONS: list[Callable[[ReportContext], SectionResult | None]] = [
    correlation_section, tests_section, models_section, timeseries_section, multivariate_section, pca_section,
]


def _safe(builder, ctx) -> SectionResult | None:
    """Une analyse au format inattendu ne doit pas empêcher le reste du rapport."""
    try:
        return builder(ctx)
    except Exception:  # pragma: no cover - journalisé par l'appelant
        import logging
        logging.getLogger(__name__).exception("Section de rapport ignorée : %s", builder.__name__)
        return None


def _versions() -> str:
    parts = ["OpenStats"]
    for module, label in (("pandas", "pandas"), ("sklearn", "scikit-learn"), ("statsmodels", "statsmodels"), ("scipy", "SciPy")):
        try:
            parts.append(f"{label} {importlib.import_module(module).__version__}")
        except Exception:
            continue
    return ", ".join(parts)


def _as_list(value) -> list:
    """Journal rangé en liste. Les anciennes analyses automatiques l'ont enregistré
    sous la forme {"logs": [...]}."""
    if isinstance(value, dict):
        value = value.get("logs") or value.get("actions") or []
    return list(value) if isinstance(value, list) else []


def _cleaning_lines(bundle: dict) -> list[str]:
    lines = []
    for entry in _as_list(bundle.get("cleaning_log")) + _as_list(bundle.get("transform_logs")):
        if isinstance(entry, str):
            lines.append(entry)
        elif isinstance(entry, dict):
            text = entry.get("description") or entry.get("message") or entry.get("operation") or entry.get("action")
            if not text and entry.get("label"):
                text = f"{entry['column']} : {entry['label']}" if entry.get("column") else entry["label"]
            if text:
                lines.append(str(text))
    return lines[:20]


def _user_figures(bundle: dict) -> SectionResult | None:
    """Graphiques construits dans l'application et joints à la demande de rapport."""
    blocks = []
    for item in bundle.get("figures") or []:
        try:
            png = base64.b64decode(str(item.get("png", "")).split(",")[-1])
        except Exception:
            continue
        if png:
            blocks.append(Figure(item.get("caption") or "Graphique", png, note=item.get("note", "")))
    return SectionResult(section=Section("Graphiques", blocks)) if blocks else None


def source_name(dataset: dict) -> str:
    """Nom de fichier tel que l'utilisateur l'a déposé, sans le préfixe de stockage."""
    raw = dataset.get("original_filename") or dataset.get("name") or "jeu de données"
    return re.sub(r"^[0-9a-f]{8,}_", "", str(raw))


def build_report(df: pd.DataFrame, name: str, bundle: dict | None = None, profile: dict | None = None,
                 title: str | None = None) -> Report:
    bundle = bundle or {}
    ctx = build_context(df, name, bundle, profile)
    data = data_section(ctx)
    results = [r for r in (_safe(b, ctx) for b in RESULT_SECTIONS) if r and r.section]
    figures = _user_figures(bundle)
    if figures:
        results.append(figures)

    sections: list[Section] = [data.section]
    method_blocks: list = []
    cleaning = _cleaning_lines(bundle)
    if cleaning:
        method_blocks.append(Paragraph(f"Les données ont été préparées en {plural(len(cleaning), 'opération')} :"))
        method_blocks.append(Bullets(cleaning, ordered=True))
    method_blocks += [Paragraph(r.method) for r in results if r.method]
    if method_blocks:
        sections.append(Section("Méthode", method_blocks))
    sections += [r.section for r in results]

    limits: list[str] = []
    for text in data.limits + [l for r in results for l in r.limits]:
        if text not in limits:
            limits.append(text)
    if limits:
        sections.append(Section("Limites", [Bullets(limits, ordered=True)]))

    annex = [b for r in results for b in r.annex]
    annex.append(Paragraph(f"Rapport produit le {today()} par OpenStats à partir du fichier {name} "
                           f"({plural(ctx.n, 'observation')}, {plural(df.shape[1], 'variable')}). "
                           f"Logiciels : {_versions()}. Les découpages aléatoires utilisent la graine 42 ; "
                           "relancer les mêmes analyses sur le même fichier redonne les mêmes résultats."))
    sections.append(Section("Annexe", annex))

    findings = sorted([f for f in data.findings] + [f for r in results for f in r.findings], key=lambda f: f.priority)
    meta = [("Observations", num(ctx.n, 0)), ("Variables", num(df.shape[1], 0))]
    if period_of(ctx):
        meta.append(("Période", period_of(ctx)))
    meta.append(("Analyses", num(len(results), 0)))
    meta.append(("Date", today()))
    return Report(title=title or f"Rapport d’analyse : {name}", source=name, meta=meta,
                  essentials=[f.text for f in findings[:5]], sections=sections, software=_versions())
