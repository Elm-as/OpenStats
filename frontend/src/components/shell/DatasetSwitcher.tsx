import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Database, FolderOpen, RefreshCw, Search, Upload } from 'lucide-react';
import type { DatasetSummary } from '../../types';
import { Popover } from '../ui';

interface Props {
  datasets: DatasetSummary[];
  active: DatasetSummary | null;
  isFetching: boolean;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}

const formatShape = (dataset: DatasetSummary) =>
  `${dataset.shape.rows.toLocaleString('fr-FR')} × ${dataset.shape.columns}`;

/** Sélecteur du jeu de données actif, au centre de la barre de titre. */
export default function DatasetSwitcher({ datasets, active, isFetching, onSelect, onRefresh }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? datasets.filter(d => d.name.toLowerCase().includes(needle)) : datasets;
  }, [datasets, query]);

  const close = () => setIsOpen(false);

  return (
    <div className="os-dataset">
      <button
        ref={triggerRef}
        type="button"
        className="os-dataset-trigger ui-focusable"
        onClick={() => { setIsOpen(open => !open); setQuery(''); }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Changer de jeu de données"
      >
        <Database className="os-dataset-icon" aria-hidden="true" />
        <span className="os-dataset-name">{active?.name ?? 'Aucun dataset'}</span>
        {active && <span className="os-dataset-shape ui-num">{formatShape(active)}</span>}
        <ChevronDown className="os-dataset-chevron" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="os-titlebar-icon ui-focusable"
        onClick={onRefresh}
        title="Rafraîchir les datasets"
        aria-label="Rafraîchir les datasets"
      >
        <RefreshCw className={isFetching ? 'animate-spin' : undefined} aria-hidden="true" />
      </button>

      <Popover
        isOpen={isOpen}
        onClose={close}
        anchor={triggerRef.current}
        triggerRef={triggerRef}
        ariaLabel="Jeux de données en session"
        className="os-dataset-popover"
      >
        <label className="os-dataset-search">
          <Search aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Filtrer les jeux de données…"
            aria-label="Filtrer les jeux de données"
          />
        </label>
        <ul className="os-dataset-list ui-scroll" role="listbox" aria-label="Jeux de données">
          {filtered.length === 0 && <li className="os-dataset-empty">Aucun jeu ne correspond</li>}
          {filtered.map(dataset => {
            const isSelected = dataset.id === active?.id;
            return (
              <li key={dataset.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="os-dataset-option ui-focusable"
                  onClick={() => { onSelect(dataset.id); close(); }}
                >
                  <span className="os-dataset-option-name">{dataset.name}</span>
                  <span className="ui-num os-dataset-option-shape">{formatShape(dataset)}</span>
                  {isSelected && <Check aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="os-dataset-foot">
          <Link to="/projets" onClick={close} className="ui-btn ui-focusable">
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Tous mes projets
          </Link>
          <Link to="/import" onClick={close} className="ui-btn ui-btn-primary ui-focusable">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Importer
          </Link>
        </div>
      </Popover>
    </div>
  );
}
