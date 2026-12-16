"""
Endpoints d'export de code reproductible et de rapport PDF pour le Canvas.
"""

from __future__ import annotations

import logging
from flask import request, jsonify, send_file

from app.api.v1 import api_v1_bp
from app.api.v1.canvas.graph import _topo_sort
from app.services.dataset_service import dataset_manager

logger = logging.getLogger(__name__)


@api_v1_bp.route("/canvas/export_code", methods=["POST"])
def export_canvas_code():
    """Génère le script Python, R ou Jupyter Notebook reproductible pour un Canvas."""
    data = request.get_json() or {}
    nodes = data.get("nodes", [])
    edges = data.get("edges", [])
    language = (data.get("language") or "python").lower()
    dataset_name = data.get("dataset_name") or "dataset.csv"
    if isinstance(data.get("results"), dict):
        # Analyse automatique exécutée : le script reprend ses choix.
        from app.core.code_generation.reglages_execution import injecter_reglages
        nodes = injecter_reglages(nodes, data["results"])

    ordered_node_ids = _topo_sort(nodes, edges)
    node_map = {n["id"]: n for n in nodes}
    steps = []

    for nid in ordered_node_ids:
        node = node_map.get(nid)
        if not node:
            continue
        stype = node.get("type", "")
        ndata = node.get("data", {})
        label = ndata.get("title") or ndata.get("label") or stype
        steps.append({
            "type": stype,
            "operation": stype,
            "params": ndata,
            "label": label,
        })

    # Python et Notebook passent par l'assembleur commun : ordre topologique sur
    # les aretes reelles, imports collectes, identifiants echappes, noeuds non
    # traduits signales au lieu d'etre remplaces par un no-op silencieux.
    if language == "notebook":
        from app.core.code_generation.notebook_script import generate_notebook

        nb_json = generate_notebook(nodes, edges, dataset_name)
        return jsonify({
            "success": True,
            "language": "notebook",
            "filename": "pipeline_analyse.ipynb",
            "notebook_json": nb_json,
            "unsupported_nodes": nb_json["metadata"]["openstats"]["unsupported_nodes"],
        })

    if language == "r":
        from app.core.code_generation.r_script import generate_r_script

        result = generate_r_script(nodes, edges, dataset_name)
        return jsonify({
            "success": True,
            "language": "r",
            "filename": "script_analyse.R",
            "code": result.code,
            "unsupported_nodes": sorted(set(result.unsupported)),
            "notes": result.notes,
        })

    from app.core.code_generation.python_script import generate_python_script

    result = generate_python_script(nodes, edges, dataset_name)
    return jsonify({
        "success": True,
        "language": "python",
        "filename": "script_analyse.py",
        "code": result.code,
        "unsupported_nodes": sorted(set(result.unsupported)),
        "notes": result.notes,
    })


@api_v1_bp.route("/canvas/report", methods=["POST"])
def generate_canvas_report():
    """Génère le rapport PDF complet d'un canvas exécuté."""
    body = request.get_json()
    if not body:
        return jsonify({"success": False, "error": "Body JSON requis"}), 400

    dataset_id = body.get("dataset_id")
    if not dataset_id:
        return jsonify({"success": False, "error": "dataset_id requis"}), 400

    nodes = body.get("nodes", {})
    if not nodes:
        return jsonify({"success": False, "error": "Aucun résultat de nœud (nodes) fourni"}), 400

    ds = dataset_manager.get(dataset_id)
    if not ds:
        return jsonify({"success": False, "error": "Dataset introuvable"}), 404

    from app.services.report_service import canvas_bundle, dataset_report
    fmt = (body.get("format") or "pdf").lower()
    try:
        output_path, filename, mime = dataset_report(
            dataset_id, fmt, title=body.get("title"), figures=body.get("figures"), bundle=canvas_bundle(nodes),
        )
        return send_file(output_path, as_attachment=True, download_name=filename, mimetype=mime)
    except Exception as e:
        logger.exception("Erreur lors de la génération du rapport Canvas")
        return jsonify({"success": False, "error": str(e)}), 500
