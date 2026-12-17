import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ColumnProfile } from '../../types';
import VariableTypeGlyph, { getVariableTypeMeta } from './VariableTypeGlyph';

interface Props {
  columns: ColumnProfile[];
  selectedColumn: string | null;
  onSelectColumn: (colName: string) => void;
}

/**
 * Index des variables détectées dans le jeu actif.
 * Chaque ligne affiche uniquement le glyphe d'échelle, le nom en monospace
 * et un indicateur numérique discret si des valeurs manquantes existent.
 */
export default function VariableDockList({ columns, selectedColumn, onSelectColumn }: Props) {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return columns;
    return columns.filter(
      col => col.nom_brut.toLowerCase().includes(query) || col.nom_lisible.toLowerCase().includes(query),
    );
  }, [columns, filter]);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        className="px-3 flex items-center justify-between shrink-0"
        style={{ height: 34, borderBottom: '1px solid var(--ui-border)' }}
      >
        <span className="ui-label">Variables</span>
        <span className="ui-mono ui-num" style={{ color: 'var(--ui-text-faint)' }}>
          {columns.length}
        </span>
      </div>

      {columns.length > 6 && (
        <div className="px-2 py-1.5 shrink-0" style={{ borderBottom: '1px solid var(--ui-border)' }}>
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ui-text-faint)' }}
            />
            <input
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Filtrer les variables…"
              className="ui-input w-full"
              style={{ paddingLeft: 26, height: 28, fontSize: 'var(--ui-fs-xs)' }}
              aria-label="Filtrer les variables"
            />
          </div>
        </div>
      )}

      <ul className="flex-1 overflow-y-auto ui-scroll p-1.5 space-y-0.5">
        {filtered.map(col => {
          const meta = getVariableTypeMeta(col.type_statistique);
          const active = selectedColumn === col.nom_brut;
          const missingPct = Math.round((col.taux_nullite || 0) * 100);

          return (
            <li key={col.nom_brut}>
              <button
                type="button"
                onClick={() => onSelectColumn(active ? '' : col.nom_brut)}
                className="ui-focusable w-full flex items-center gap-2 px-2 rounded-[var(--ui-radius-sm)] text-left transition-colors"
                style={{
                  height: 28,
                  background: active ? 'var(--ui-bg-panel)' : 'transparent',
                  color: active ? 'var(--ui-text)' : 'var(--ui-text-secondary)',
                  boxShadow: active ? 'inset 2px 0 0 var(--ui-accent)' : undefined,
                }}
                title={`${col.nom_brut}: ${meta.label} · Cardinalité : ${col.cardinalite.toLocaleString('fr-FR')}`}
              >
                <VariableTypeGlyph statType={col.type_statistique} size={13} />
                <span
                  className="ui-mono flex-1 min-w-0 truncate"
                  style={{
                    fontWeight: active ? 600 : 400,
                    color: active ? 'var(--ui-text)' : 'var(--ui-text-secondary)',
                  }}
                >
                  {col.nom_brut}
                </span>
                {missingPct > 0 && (
                  <span
                    className="ui-mono ui-num shrink-0"
                    style={{ color: 'var(--ui-warning)' }}
                    title={`${missingPct} % de valeurs manquantes`}
                  >
                    {missingPct} %
                  </span>
                )}
              </button>
            </li>
          );
        })}

        {filtered.length === 0 && (
          <li className="px-2 py-4 text-center" style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-faint)' }}>
            Aucune variable correspondante
          </li>
        )}
      </ul>
    </div>
  );
}
