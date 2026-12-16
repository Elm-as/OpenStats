import { Link } from 'react-router-dom';
import { Bookmark, Moon, Rows3, Rows4, Search, Sun } from 'lucide-react';
import type { DatasetSummary } from '../../types';
import DesktopMenuBar from './DesktopMenuBar';
import DatasetSwitcher from './DatasetSwitcher';
import { CompteurFormule } from '../compte/CompteurFormule';

interface Props {
  datasets: DatasetSummary[];
  active: DatasetSummary | null;
  isFetching: boolean;
  onSelectDataset: (id: string) => void;
  onRefresh: () => void;
  onOpenPalette: () => void;
  onMenuAction: (action: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  density: 'compact' | 'comfortable';
  onToggleDensity: () => void;
  pinnedCount: number;
  onTogglePinned: () => void;
}

const isDesktopApp = () =>
  typeof window !== 'undefined'
  && Boolean((window as unknown as { electronAPI?: { isDesktop?: boolean } }).electronAPI?.isDesktop);

/**
 * Barre de titre unique de l'atelier : marque, menus, jeu actif,
 * recherche universelle (Ctrl+K) et préférences.
 * Une grille à trois zones garde la recherche centrée et se replie
 * proprement quand la fenêtre rétrécit.
 */
export default function TitleBar(props: Props) {
  const isDesktop = isDesktopApp();
  const densityLabel = props.density === 'compact' ? 'compacte' : 'confortable';

  return (
    <header className={`os-titlebar${isDesktop ? ' is-desktop' : ''}`}>
      <div className="os-titlebar-start">
        <Link to="/" className="os-brand ui-focusable" title="OpenStats">
          <span className="os-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M4.5 16.5c3.4 0 4.1-9 7.5-9s4.1 6.75 7.5 6.75" />
              <circle cx="19.5" cy="14.25" r="2" fill="var(--ui-accent)" stroke="none" />
            </svg>
          </span>
          <span className="os-brand-name">OpenStats</span>
        </Link>
        <DesktopMenuBar isDesktop={isDesktop} onAction={props.onMenuAction} />
      </div>

      <div className="os-titlebar-center">
        <DatasetSwitcher
          datasets={props.datasets}
          active={props.active}
          isFetching={props.isFetching}
          onSelect={props.onSelectDataset}
          onRefresh={props.onRefresh}
        />
        <button
          type="button"
          className="os-search ui-focusable"
          onClick={props.onOpenPalette}
          title="Rechercher une analyse, une variable ou une commande (Ctrl+K)"
        >
          <Search aria-hidden="true" />
          <span className="os-search-text">Rechercher une analyse, une variable…</span>
          <kbd className="os-search-kbd">Ctrl K</kbd>
        </button>
      </div>

      <div className="os-titlebar-end">
        <button
          type="button"
          className="os-titlebar-icon ui-focusable"
          onClick={props.onToggleDensity}
          title={`Densité ${densityLabel} (Ctrl+Shift+D)`}
          aria-label={`Densité ${densityLabel}`}
        >
          {props.density === 'compact' ? <Rows4 aria-hidden="true" /> : <Rows3 aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="os-titlebar-icon ui-focusable"
          onClick={props.onToggleTheme}
          title="Changer de thème (Ctrl+Shift+T)"
          aria-label={props.theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
        >
          {props.theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
        <CompteurFormule />
        <button
          type="button"
          className={`os-notes ui-focusable${props.pinnedCount > 0 ? ' has-items' : ''}`}
          onClick={props.onTogglePinned}
          title="Carnet : résultats et graphiques épinglés (Ctrl+J)"
        >
          <Bookmark aria-hidden="true" />
          <span>Carnet</span>
          {props.pinnedCount > 0 && <span className="os-notes-count ui-num">{props.pinnedCount}</span>}
        </button>
      </div>
    </header>
  );
}
