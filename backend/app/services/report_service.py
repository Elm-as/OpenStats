"""
Production des rapports d'analyse (PDF, Word, HTML) pour un jeu de données
ou un pipeline Canvas, avec le moteur `app.core.report`.
"""

from __future__ import annotations

import base64
import binascii
import json
import os
import re
import uuid
from datetime import datetime

from app.config import Config
from app.core.report.assemble import build_report, source_name
from app.services.dataset_service import dataset_manager

FORMATS = {
    "pdf": ("application/pdf", "pdf"),
    "docx": ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"),
    "html": ("text/html", "html"),
}


MENTION_DECOUVERTE = (
    "Rapport produit avec OpenStats, formule Découverte (gratuite). "
    "Les formules Étudiant et Pro produisent des rapports sans cette mention."
)


def _mention_formule() -> str:
    """Mention ajoutée aux rapports des comptes en ligne de la formule Découverte."""
    from flask import current_app, g, has_request_context

    if not has_request_context() or not current_app.config.get("SAAS_MODE"):
        return ""
    user = getattr(g, "current_user", None)
    if user is None:
        return ""
    from app.core.formules import limites
    return MENTION_DECOUVERTE if limites(user.id).get("mention_rapport") else ""


def _render(report, fmt: str) -> bytes:
    mention = _mention_formule()
    if mention:
        from app.core.report.model import Paragraph, Section
        report.sections.append(Section("À propos de ce rapport", [Paragraph(mention)]))
    if fmt == "pdf":
        from app.core.report.render_pdf import render_pdf
        return render_pdf(report)
    if fmt == "docx":
        from app.core.report.render_docx import render_docx
        return render_docx(report)
    from app.core.report.render_html import render_html
    return render_html(report).encode("utf-8")


def _save(dataset_id: str, stem: str, blob: bytes, ext: str) -> tuple[str, str]:
    folder = os.path.join(Config.REPORTS_DIR, dataset_id)
    os.makedirs(folder, exist_ok=True)
    safe = re.sub(r"[^\w.-]+", "_", stem).strip("_") or "rapport"
    filename = f"rapport_{safe}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.{ext}"
    path = os.path.join(folder, filename)
    with open(path, "wb") as handle:
        handle.write(blob)
    return path, filename


MAX_FIGURES = 24


def _figures_path(dataset_id: str) -> str:
    return os.path.join(Config.REPORTS_DIR, dataset_id, "figures.json")


def list_figures(dataset_id: str) -> list[dict]:
    """Graphiques que l'utilisateur a ajoutés au rapport de ce jeu de données."""
    try:
        with open(_figures_path(dataset_id), encoding="utf-8") as handle:
            data = json.load(handle)
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _write_figures(dataset_id: str, items: list[dict]) -> None:
    path = _figures_path(dataset_id)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(items, handle)


def add_figure(dataset_id: str, caption: str, png: str, note: str = "") -> dict:
    """Ajoute un graphique (PNG en base64) ; le plus ancien part au-delà de MAX_FIGURES."""
    raw = png.split(",", 1)[1] if png.startswith("data:") else png
    try:
        decoded = base64.b64decode(raw, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("Image invalide") from exc
    if decoded[:4] != bytes((0x89, 0x50, 0x4E, 0x47)):  # signature PNG
        raise ValueError("Seules les images PNG sont acceptées")
    item = {"id": uuid.uuid4().hex[:12], "caption": (caption or "Graphique").strip()[:200],
            "note": (note or "").strip()[:400], "png": raw}
    items = (list_figures(dataset_id) + [item])[-MAX_FIGURES:]
    _write_figures(dataset_id, items)
    return item


def remove_figure(dataset_id: str, figure_id: str) -> bool:
    items = list_figures(dataset_id)
    kept = [f for f in items if f.get("id") != figure_id]
    _write_figures(dataset_id, kept)
    return len(kept) != len(items)


def build_dataset_report(dataset_id: str, title: str | None = None, figures: list[dict] | None = None,
                         bundle: dict | None = None):
    """Modèle du rapport d'un jeu de données (sans rendu)."""
    ds = dataset_manager.get(dataset_id)
    if ds is None:
        raise LookupError("Jeu de données introuvable")
    df = dataset_manager.get_df(dataset_id)
    if df is None or df.empty:
        raise LookupError("Jeu de données vide")
    bundle = dict(bundle if bundle is not None else dataset_manager.get_export_bundle(dataset_id))
    chosen = figures if figures else list_figures(dataset_id)
    if chosen:
        bundle["figures"] = chosen
    name = source_name(ds)
    return build_report(df, name, bundle, ds.get("profile"), title=title), name


def dataset_report(dataset_id: str, fmt: str, title: str | None = None,
                   figures: list[dict] | None = None, bundle: dict | None = None) -> tuple[str, str, str]:
    """Rapport complet d'un jeu de données. Renvoie (chemin, nom de fichier, type MIME)."""
    if fmt not in FORMATS:
        raise ValueError(f"Format « {fmt} » non pris en charge : pdf, docx ou html.")
    report, name = build_dataset_report(dataset_id, title, figures, bundle)
    mime, ext = FORMATS[fmt]
    path, filename = _save(dataset_id, os.path.splitext(name)[0], _render(report, fmt), ext)
    return path, filename, mime


# Étapes de l'analyse automatique dont le résultat a la même forme qu'un nœud
# du Canvas (mêmes fonctions de calcul).
_ETAPES_AUTO = {"model": "regression", "timeseries": "timeseries",
                "timeseries_multivariate": "multivariateTimeseries", "pca": "pca"}


def auto_bundle(dataset_id: str, steps: dict) -> dict:
    """Export du jeu de données complété par les résultats d'une analyse automatique."""
    nodes = {}
    for cle, etape in (steps or {}).items():
        if not isinstance(etape, dict):
            continue
        op = etape.get("op") or etape.get("type") or cle
        if op in _ETAPES_AUTO:
            nodes[cle] = {"status": etape.get("status"), "result": etape.get("result"), "type": _ETAPES_AUTO[op]}
    bundle = dict(dataset_manager.get_export_bundle(dataset_id))
    for cle, valeur in canvas_bundle(nodes).items():
        if valeur:
            bundle[cle] = valeur
    return bundle


def canvas_bundle(nodes: dict) -> dict:
    """Résultats des nœuds d'un Canvas exécuté, rangés comme un export de jeu de données."""
    bundle: dict = {"analysis": {}, "modeling": {}, "tests": [], "timeseries": {}, "multivariate_timeseries": {},
                    "factor_analysis": {}, "cleaning_log": []}
    for node in (nodes or {}).values():
        if not isinstance(node, dict) or node.get("status") != "success":
            continue
        res, kind = node.get("result") or {}, node.get("type", "")
        if not isinstance(res, dict):
            continue
        if kind == "cleaning" and isinstance(res.get("log"), list):
            bundle["cleaning_log"] = res["log"]
        elif kind in ("regression", "classification") and res.get("ranking"):
            bundle["modeling"] = res
        elif kind == "timeseries":
            bundle["timeseries"] = res
        elif kind == "multivariateTimeseries":
            bundle["multivariate_timeseries"] = res
        elif kind == "pca":
            bundle["factor_analysis"]["pca"] = res
        elif kind.startswith("test") and res.get("p_value") is not None:
            bundle["tests"].append({**res, "parameters": node.get("params") or {}})
    return bundle
