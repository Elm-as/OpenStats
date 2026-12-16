import { useEffect, useRef } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { apiFetch } from '../../lib/apiBase';
import { getCanvasProjetId, setCanvasProjetId } from './canvasSessionStore';

const DELAI_SAUVEGARDE = 1500;

/** Ce qui part sur le serveur : la forme du graphe, sans fonctions ni résultats de calcul. */
export function grapheASauvegarder(nodes: Node[], edges: Edge[]) {
  return {
    nodes: nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      position,
      data: Object.fromEntries(
        Object.entries(data ?? {}).filter(([cle, valeur]) => typeof valeur !== 'function' && !cle.startsWith('run')),
      ),
    })),
    edges: edges.map(({ id, source, target, sourceHandle, targetHandle }) => ({
      id, source, target, sourceHandle, targetHandle,
    })),
  };
}

interface Props {
  datasetId: string | null;
  /** Gabarit ou import en cours : il prime sur le Flux sauvegardé. */
  importEnCours: boolean;
  nodes: Node[];
  edges: Edge[];
  appliquer: (graphe: { nodes: Node[]; edges: Edge[] }) => boolean;
  vider: () => void;
}

/**
 * Un projet = un jeu de données : son Flux est rechargé à l'ouverture et
 * sauvegardé sur le serveur après chaque modification.
 */
export function useFluxProjet({ datasetId, importEnCours, nodes, edges, appliquer, vider }: Props) {
  const charge = useRef<string | null>(null);

  useEffect(() => {
    if (!datasetId) return;
    if (getCanvasProjetId() === datasetId || importEnCours) {
      setCanvasProjetId(datasetId);
      charge.current = datasetId;
      return;
    }
    let annule = false;
    charge.current = null;
    apiFetch(`/datasets/${datasetId}/flux`)
      .then(rep => (rep.ok ? rep.json() : { flux: null }))
      .then(({ flux }) => {
        if (annule) return;
        if (flux?.nodes?.length) appliquer(flux);
        else if (getCanvasProjetId() && getCanvasProjetId() !== datasetId) vider();
        setCanvasProjetId(datasetId);
        charge.current = datasetId;
      })
      .catch(() => {
        if (!annule) charge.current = datasetId;
      });
    return () => {
      annule = true;
    };
    // appliquer et vider changent à chaque rendu : seul le projet compte ici.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datasetId, importEnCours]);

  useEffect(() => {
    if (!datasetId || charge.current !== datasetId || nodes.length === 0) return;
    const minuteur = setTimeout(() => {
      apiFetch(`/datasets/${datasetId}/flux`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(grapheASauvegarder(nodes, edges)),
      }).catch(() => undefined); // hors ligne : on réessaiera à la prochaine modification
    }, DELAI_SAUVEGARDE);
    return () => clearTimeout(minuteur);
  }, [datasetId, nodes, edges]);
}
