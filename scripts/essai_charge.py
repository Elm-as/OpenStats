"""Essai de charge du service en ligne.

N comptes travaillent en même temps : inscription, import d'un fichier,
aperçu, statistiques descriptives, corrélations, détection Auto, liste des
projets, export. Mesure les temps de réponse et compte les erreurs.

    python scripts/essai_charge.py https://api.exemple.com --comptes 10 --tours 3

Bibliothèque standard seulement. Crée de vrais comptes : à lancer sur la
préproduction, puis supprimer les comptes (ils finissent par @essai-charge.test,
et le script les supprime lui-même à la fin, sauf avec --garder).
"""
from __future__ import annotations

import argparse
import json
import random
import statistics
import threading
import time
import urllib.error
import urllib.request
import uuid
from collections import defaultdict

MESURES: dict[str, list[float]] = defaultdict(list)
ERREURS: dict[str, list[str]] = defaultdict(list)
VERROU = threading.Lock()


def csv_exemple(lignes: int = 2000) -> bytes:
    rng = random.Random()
    sortie = ["age,revenu,depense,region,achat"]
    for _ in range(lignes):
        age = rng.randint(18, 70)
        revenu = round(rng.gauss(250000, 80000))
        sortie.append(f"{age},{revenu},{round(revenu * rng.uniform(.1, .4))},{rng.choice('NSEO')},{rng.randint(0, 1)}")
    return "\n".join(sortie).encode()


def appel(base, etape, methode, chemin, jeton=None, corps=None, fichier=None, attendu=(200, 201)):
    entetes = {"Accept": "application/json"}
    if jeton:
        entetes["Authorization"] = f"Bearer {jeton}"
    donnees = None
    if fichier is not None:
        borne = uuid.uuid4().hex
        entetes["Content-Type"] = f"multipart/form-data; boundary={borne}"
        donnees = (f"--{borne}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"essai.csv\"\r\n"
                   f"Content-Type: text/csv\r\n\r\n").encode() + fichier + f"\r\n--{borne}--\r\n".encode()
    elif corps is not None:
        entetes["Content-Type"] = "application/json"
        donnees = json.dumps(corps).encode()
    requete = urllib.request.Request(base + "/api/v1" + chemin, data=donnees, headers=entetes, method=methode)
    debut = time.perf_counter()
    try:
        with urllib.request.urlopen(requete, timeout=300) as rep:
            contenu, code = rep.read(), rep.status
    except urllib.error.HTTPError as e:
        contenu, code = e.read(), e.code
    except Exception as e:  # réseau, délai
        with VERROU:
            ERREURS[etape].append(type(e).__name__)
        return None
    duree = time.perf_counter() - debut
    with VERROU:
        MESURES[etape].append(duree)
        if code not in attendu:
            ERREURS[etape].append(f"HTTP {code}")
    try:
        return json.loads(contenu) if contenu and contenu[:1] in b"{[" else {}
    except ValueError:
        return {}


def un_compte(base: str, tours: int, garder: bool):
    email = f"{uuid.uuid4().hex[:10]}@essai-charge.test"
    mdp = uuid.uuid4().hex
    rep = appel(base, "inscription", "POST", "/auth/register", corps={"email": email, "password": mdp})
    jeton = (rep or {}).get("token")
    if not jeton:
        return
    for _ in range(tours):
        ds = (appel(base, "import", "POST", "/datasets/upload", jeton, fichier=csv_exemple()) or {}).get("dataset_id")
        if not ds:
            continue
        appel(base, "aperçu", "GET", f"/datasets/{ds}/preview", jeton)
        appel(base, "descriptives", "GET", f"/datasets/{ds}/analysis/descriptive", jeton)
        appel(base, "corrélations", "GET", f"/datasets/{ds}/analysis/correlations", jeton)
        appel(base, "auto (détection)", "GET", f"/datasets/{ds}/auto-pipeline/detect", jeton)
        appel(base, "compteur", "GET", "/auth/me/espace", jeton)
        # Découverte : 2 projets au plus, on libère la place pour le tour suivant.
        appel(base, "suppression projet", "DELETE", f"/datasets/{ds}", jeton, attendu=(200, 204))
    appel(base, "export", "GET", "/auth/me/export", jeton)
    if not garder:
        appel(base, "suppression compte", "DELETE", "/auth/me", jeton, corps={"password": mdp}, attendu=(200, 204))


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("base", help="adresse du serveur, sans /api/v1")
    p.add_argument("--comptes", type=int, default=10)
    p.add_argument("--tours", type=int, default=3)
    p.add_argument("--garder", action="store_true", help="ne pas supprimer les comptes créés")
    a = p.parse_args()
    base = a.base.rstrip("/")

    debut = time.perf_counter()
    fils = [threading.Thread(target=un_compte, args=(base, a.tours, a.garder)) for _ in range(a.comptes)]
    for f in fils:
        f.start()
    for f in fils:
        f.join()
    total = time.perf_counter() - debut

    print(f"\n{a.comptes} comptes en même temps, {a.tours} tours chacun, {total:.1f} s au total\n")
    print(f"{'étape':22} {'appels':>6} {'médiane':>9} {'95 %':>9} {'max':>9} {'erreurs':>8}")
    nb_erreurs = 0
    for etape in sorted(set(MESURES) | set(ERREURS), key=lambda e: list(MESURES).index(e) if e in MESURES else 99):
        d = sorted(MESURES.get(etape, [0]))
        p95 = d[min(len(d) - 1, int(len(d) * .95))]
        nb_erreurs += len(ERREURS.get(etape, []))
        print(f"{etape:22} {len(MESURES.get(etape, [])):>6} {statistics.median(d):>8.2f}s {p95:>8.2f}s {d[-1]:>8.2f}s {len(ERREURS.get(etape, [])):>8}")
    for etape, liste in ERREURS.items():
        print(f"  {etape} : {', '.join(sorted(set(liste)))}")
    raise SystemExit(1 if nb_erreurs else 0)


if __name__ == "__main__":
    main()
