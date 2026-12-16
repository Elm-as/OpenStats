import { useState, useCallback, useEffect, useRef } from 'react';
import {
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
} from '@xyflow/react';
import { useSearchParams } from 'react-router-dom';
import {
  getCanvasSessionSnapshot,
  saveCanvasGraphState,
  setCanvasLastTemplate,
} from './canvasSessionStore';
import { useFluxProjet } from './useFluxProjet';

let idCounter = 1;
const getNextId = () => `node_${idCounter++}`;

interface UseCanvasGraphProps {
  onResetPipeline: () => void;
}

/**
 * Les blocs exposent des ports nommés (« in », « out ») ; un lien de modèle
 * qui ne les désigne pas n'était pas toujours rattaché, et seuls certains
 * liens s'affichaient.
 */
function withPorts(edge: Edge): Edge {
  return { ...edge, sourceHandle: edge.sourceHandle ?? 'out', targetHandle: edge.targetHandle ?? 'in' };
}

export function useCanvasGraph({ onResetPipeline }: UseCanvasGraphProps) {
  const initialSnapshot = getCanvasSessionSnapshot();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialSnapshot.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialSnapshot.edges);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  const [, setLastDroppedId] = useState<string | null>(null);
  const [searchParams] = useSearchParams();

  const onNodeDataChange = useCallback(
    (nodeId: string, key: string, value: string) => {
      setNodes(nds =>
        nds.map(node => {
          if (node.id === nodeId) {
            return {
              ...node,
              data: { ...node.data, [key]: value },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  const onNodeDelete = useCallback(
    (nodeId: string) => {
      setNodes(nds => nds.filter(n => n.id !== nodeId));
      setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
    },
    [setNodes, setEdges]
  );

  const getConnectedDatasetId = useCallback(
    (nodeId: string): string | null => {
      let currentId = nodeId;
      const visited = new Set<string>();

      while (currentId) {
        if (visited.has(currentId)) return null;
        visited.add(currentId);

        const node = nodes.find(n => n.id === currentId);
        if (node?.type === 'dataset' && node.data?.file) {
          return node.data.file as string;
        }

        const parentEdge = edges.find(e => e.target === currentId);
        if (!parentEdge) return null;
        currentId = parentEdge.source;
      }
      return null;
    },
    [nodes, edges]
  );

  const lastTemplateRef = useRef<string | null>(initialSnapshot.lastTemplateEncoded);
  // Vrai des qu'un graphe complet a ete importe : empeche le repli
  // "noeud dataset seul" de l'ecraser au second passage des effets.
  const importedRef = useRef(initialSnapshot.nodes.length > 0);

  useEffect(() => {
    saveCanvasGraphState(nodes, edges);
  }, [nodes, edges]);

  // Réattache les callbacks interactifs aux nœuds restaurés depuis la session.
  useEffect(() => {
    if (initialSnapshot.nodes.length === 0) return;
    setNodes(nds =>
      nds.map(n => ({
        ...n,
        data: {
          ...n.data,
          onChange: onNodeDataChange,
          onDelete: onNodeDelete,
          getConnectedDatasetId,
        },
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyGraph = useCallback((payload: any) => {
    if (!payload?.nodes) return false;
    const importedNodes = payload.nodes.map((n: any) => ({
      ...n,
      data: {
        ...n.data,
        onChange: onNodeDataChange,
        onDelete: onNodeDelete,
        getConnectedDatasetId,
      },
    }));
    const importedEdges = (payload.edges || []).map((e: any) => ({
      ...e,
      type: 'animatedDataEdge',
    }));
    const maxId = importedNodes.reduce((max: number, n: any) => {
      const num = parseInt(String(n.id).replace(/\D+/g, ''), 10);
      return isNaN(num) ? max : Math.max(max, num);
    }, 0);
    idCounter = Math.max(idCounter, maxId + 1);
    importedRef.current = true;
    setNodes(importedNodes);
    setEdges(importedEdges);
    return true;
  }, [onNodeDataChange, onNodeDelete, getConnectedDatasetId, setNodes, setEdges]);

  useEffect(() => {
    const datasetId = searchParams.get('dataset');
    const templateEncoded = searchParams.get('template');

    // Import depuis l'analyse methodique : le graphe transite par sessionStorage,
    // une URL ne pouvant pas porter un pipeline complet sans risque de troncature.
    if (searchParams.get('from') === 'methodology') {
      try {
        const raw = sessionStorage.getItem('openstats_canvas_import');
        if (raw && applyGraph(JSON.parse(raw))) {
          sessionStorage.removeItem('openstats_canvas_import');
          lastTemplateRef.current = 'methodology';
          setCanvasLastTemplate('methodology');
          return;
        }
      } catch (e) {
        console.error('Import du pipeline methodique impossible:', e);
      }
    }

    if (templateEncoded && templateEncoded !== lastTemplateRef.current) {
      lastTemplateRef.current = templateEncoded;
      setCanvasLastTemplate(templateEncoded);
      try {
        const payload = JSON.parse(decodeURIComponent(templateEncoded));
        if (payload.nodes) {
          const templateNodes = payload.nodes.map((n: any) => ({
            ...n,
            data: {
              ...n.data,
              onChange: onNodeDataChange,
              onDelete: onNodeDelete,
              getConnectedDatasetId,
            },
          }));
          const templateEdges = (payload.edges || []).map((e: any) => withPorts({
            ...e,
            type: 'animatedDataEdge',
          }));
          const maxId = templateNodes.reduce((max: number, n: any) => {
            const num = parseInt(n.id.replace('node_', ''), 10);
            return isNaN(num) ? max : Math.max(max, num);
          }, 0);
          idCounter = Math.max(idCounter, maxId + 1);
          setNodes(templateNodes);
          setEdges(templateEdges);
        }
      } catch (e) {
        console.error('Erreur de décodage du template Canvas:', e);
      }
      return;
    }

    if (datasetId && nodes.length === 0 && !importedRef.current) {
      const newNode: Node = {
        id: 'ds_from_dashboard',
        type: 'dataset',
        position: { x: 100, y: 200 },
        data: {
          importMode: 'existing',
          file: datasetId,
          onChange: onNodeDataChange,
          onDelete: onNodeDelete,
          getConnectedDatasetId,
        },
      };
      setNodes([newNode]);
      idCounter = Math.max(idCounter, 2);
    }
  }, [searchParams, getConnectedDatasetId, onNodeDataChange, onNodeDelete, setEdges, setNodes, nodes.length]);

function resolveEdgeStyle(sourceType?: string): { color: string; speed: string; speedOffset: string } {
  if (['dataset', 'cleaning', 'transform', 'computeVariable', 'typing'].includes(sourceType || '')) {
    return { color: '#38bdf8', speed: '2s', speedOffset: '1s' };
  }
  if ([
    'descriptiveNumeric',
    'descriptiveCategorical',
    'correlation',
    'vif',
    'pca',
    'ca',
    'mca',
    'clustering',
  ].includes(sourceType || '')) {
    return { color: '#8b5cf6', speed: '3s', speedOffset: '1.5s' };
  }
  if (['regression', 'classification', 'timeseries', 'multivariateTimeseries', 'simulation'].includes(sourceType || '')) {
    return { color: '#10b981', speed: '1.5s', speedOffset: '0.75s' };
  }
  return { color: '#f59e0b', speed: '2.5s', speedOffset: '1.25s' };
}

  const onConnect = useCallback(
    (params: Connection) => {
      const sourceNode = nodes.find(n => n.id === params.source);
      const edgeStyle = resolveEdgeStyle(sourceNode?.type);
      setEdges(eds =>
        addEdge(
          {
            ...params,
            type: 'animatedDataEdge',
            data: edgeStyle,
          },
          eds
        )
      );
    },
    [nodes, setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (typeof type === 'undefined' || !type) return;

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNodeId = getNextId();
      const newNode: Node = {
        id: newNodeId,
        type,
        position,
        data: {
          onChange: onNodeDataChange,
          onDelete: onNodeDelete,
          getConnectedDatasetId,
        },
      };

      setLastDroppedId(newNodeId);
      setTimeout(() => setLastDroppedId(null), 500);
      setNodes(nds => nds.concat(newNode));
    },
    [reactFlowInstance, setNodes, onNodeDataChange, onNodeDelete, getConnectedDatasetId]
  );

  const loadTemplate = useCallback(
    (templateNodes: Node[], templateEdges: Edge[]) => {
      const injectedNodes = templateNodes.map(n => ({
        ...n,
        data: {
          ...n.data,
          onChange: onNodeDataChange,
          onDelete: onNodeDelete,
          getConnectedDatasetId,
        },
      }));

      const maxId = templateNodes.reduce((max, n) => {
        const num = parseInt(n.id.replace('node_', ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      idCounter = maxId + 1;

      setNodes(injectedNodes);
      setEdges(templateEdges.map(withPorts));
      onResetPipeline();
    },
    [setNodes, setEdges, onNodeDataChange, onNodeDelete, getConnectedDatasetId, onResetPipeline]
  );

  useFluxProjet({
    datasetId: searchParams.get('dataset'),
    importEnCours: Boolean(searchParams.get('template')) || searchParams.get('from') === 'methodology',
    nodes,
    edges,
    appliquer: applyGraph,
    vider: () => {
      importedRef.current = false;
      setEdges([]);
      setNodes([]);
    },
  });

  return {
    reactFlowWrapper,
    nodes,
    setNodes,
    onNodesChange,
    edges,
    setEdges,
    onEdgesChange,
    reactFlowInstance,
    setReactFlowInstance,
    onConnect,
    onDragOver,
    onDrop,
    loadTemplate,
  };
}
