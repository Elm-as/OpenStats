import React, { useRef, useState } from 'react';
import { Menu, type MenuEntry } from '../ui/Menu';
import {
  Play,
  Loader2,
  Share2,
  Save,
  FileCode,
  Undo2,
  Redo2,
  LayoutGrid,
  Map,
  Search,
  FolderDown,
  FolderUp,
  MoreHorizontal,
} from 'lucide-react';

interface CanvasActionToolbarProps {
  nodesCount: number;
  isRunning: boolean;
  isSharing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  showMiniMap: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onAutoLayout: () => void;
  onToggleMiniMap: () => void;
  onOpenSearch: () => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (file: File) => void;
  onOpenGlobalCodeModal: () => void;
  onSaveTemplate: () => void;
  onShare: () => void;
  onRun: () => void;
}

export function CanvasActionToolbar(props: CanvasActionToolbarProps) {
  const isDisabled = props.nodesCount === 0;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      props.onImportWorkspace(file);
      e.target.value = '';
    }
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);

  const entries: MenuEntry[] = [
    { kind: 'item', id: 'layout', label: 'Ranger les blocs automatiquement', icon: <LayoutGrid size={14} />, onSelect: props.onAutoLayout, disabled: isDisabled },
    { kind: 'item', id: 'search', label: 'Rechercher un bloc', shortcut: 'Ctrl+F', icon: <Search size={14} />, onSelect: props.onOpenSearch, disabled: isDisabled },
    { kind: 'item', id: 'minimap', label: props.showMiniMap ? 'Masquer la mini-carte' : 'Afficher la mini-carte', icon: <Map size={14} />, onSelect: props.onToggleMiniMap },
    { kind: 'separator', id: 'sep1' },
    { kind: 'item', id: 'template', label: 'Enregistrer comme gabarit', icon: <Save size={14} />, onSelect: props.onSaveTemplate, disabled: isDisabled },
    { kind: 'item', id: 'open', label: 'Ouvrir un fichier .openstats', icon: <FolderUp size={14} />, onSelect: () => fileInputRef.current?.click() },
    { kind: 'item', id: 'export', label: 'Enregistrer en fichier .openstats', icon: <FolderDown size={14} />, onSelect: props.onExportWorkspace, disabled: isDisabled },
  ];

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <input
        ref={fileInputRef}
        type="file"
        accept=".openstats,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={props.onUndo} disabled={!props.canUndo} title="Annuler (Ctrl+Z)" aria-label="Annuler">
        <Undo2 size={14} />
      </button>
      <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={props.onRedo} disabled={!props.canRedo} title="Rétablir (Ctrl+Y)" aria-label="Rétablir">
        <Redo2 size={14} />
      </button>
      <button
        ref={moreRef}
        type="button"
        className="ui-btn ui-btn-ghost ui-focusable"
        onClick={() => setMenuOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title="Plus d’actions"
      >
        <MoreHorizontal size={14} /> Plus
      </button>
      <Menu isOpen={menuOpen} onClose={() => setMenuOpen(false)} anchor={moreRef.current} triggerRef={moreRef} entries={entries} ariaLabel="Plus d’actions" placement="bottom-end" />

      <span className="ui-sep" aria-hidden />

      <button type="button" className="ui-btn ui-focusable" onClick={props.onOpenGlobalCodeModal} disabled={isDisabled} title="Voir et télécharger le script Python ou R de tout le flux">
        <FileCode size={13} /> Code
      </button>
      <button type="button" className="ui-btn ui-focusable" onClick={props.onShare} disabled={props.isSharing || isDisabled} title="Créer un lien de lecture seule">
        {props.isSharing ? <Loader2 size={13} className="animate-spin" /> : <Share2 size={13} />}
        Partager
      </button>
      <button type="button" className="ui-btn ui-btn-primary ui-focusable" onClick={props.onRun} disabled={props.isRunning || isDisabled}>
        {props.isRunning ? (<><Loader2 size={13} className="animate-spin" /> Exécution…</>) : (<><Play size={13} fill="currentColor" /> Exécuter</>)}
      </button>
    </div>
  );
}
