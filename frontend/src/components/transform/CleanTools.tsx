import { useState } from 'react';
import { Eraser, Layers, Wand2, Info } from 'lucide-react';
import CleaningPanel from './CleaningPanel';
import DataPrepPanel from './DataPrepPanel';
import TransformPanel from './TransformPanel';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';

type Tool = 'quick' | 'transform' | 'prep';

const TOOLS: { key: Tool; label: string; hint: string; icon: typeof Eraser }[] = [
  { key: 'quick', label: 'Nettoyage rapide', hint: 'Manquants et valeurs extrêmes', icon: Eraser },
  { key: 'transform', label: 'Transformer une variable', hint: 'Rééquilibrer ou mettre à l’échelle', icon: Wand2 },
  { key: 'prep', label: 'Préparation complète', hint: 'Doublons, normalisation, encodage, sur une copie', icon: Layers },
];

interface Props {
  datasetId: string;
  onDone: () => void;
}

/**
 * Onglet Nettoyer : un seul endroit pour tout ce qui modifie le jeu.
 * Un outil à la fois, choisi dans la colonne de gauche ; chaque
 * traitement produit une nouvelle version, l'originale reste intacte.
 */
export default function CleanTools({ datasetId, onDone }: Props) {
  const [tool, setTool] = useState<Tool>('quick');

  return (
    <div className="os-split">
      <nav className="os-split-nav" aria-label="Outils de nettoyage">
        {TOOLS.map(item => (
          <button
            key={item.key}
            type="button"
            className="os-split-nav-item ui-focusable"
            aria-current={tool === item.key ? 'true' : undefined}
            onClick={() => setTool(item.key)}
          >
            <item.icon aria-hidden="true" />
            <span>
              <span className="os-split-nav-label">{item.label}</span>
              <span className="os-split-nav-hint">{item.hint}</span>
            </span>
          </button>
        ))}
        <p className="os-split-note">
          <Info aria-hidden="true" />
          Chaque traitement crée une nouvelle version du jeu. La version d’origine reste intacte.
        </p>
        <PoigneeLargeur variable="--os-w-onglets" defaut={260} max={440} decalage={16} label="Régler la largeur du menu" />
      </nav>

      <div className="os-split-body">
        {tool === 'quick' && <CleaningPanel datasetId={datasetId} onCleaned={onDone} />}
        {tool === 'transform' && <TransformPanel datasetId={datasetId} onTransformApplied={onDone} />}
        {tool === 'prep' && <DataPrepPanel datasetId={datasetId} />}
      </div>
    </div>
  );
}
