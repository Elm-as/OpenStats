import { useMemo, useState } from 'react';
import { Loader2, AlertCircle, RefreshCw, Database } from 'lucide-react';
import { usePreviewDatasetQuery } from '../../store/api';
import type { ColumnProfile } from '../../types';
import ColumnMiniHistogram from './ColumnMiniHistogram';
import SpreadsheetSkeleton from './SpreadsheetSkeleton';
import VariableTypeGlyph, { getVariableTypeMeta } from './VariableTypeGlyph';

interface Props {
  datasetId: string;
  dictionary: ColumnProfile[];
  selectedColumn: string | null;
  onSelectColumn: (colName: string) => void;
}

function isNumericColumn(statType?: string, dtype?: string): boolean {
  if (statType === 'continu' || statType === 'discret') return true;
  if (!dtype) return false;
  return /^(int|float|uint|decimal)/i.test(dtype);
}

function isNumericCell(val: unknown, statType?: string, dtype?: string): boolean {
  if (typeof val === 'number') return true;
  return isNumericColumn(statType, dtype);
}

function formatCellValue(val: unknown, statType?: string): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return String(val);
    if (statType === 'temporel') return String(val);
    return Number.isInteger(val)
      ? val.toLocaleString('fr-FR')
      : val.toLocaleString('fr-FR', { maximumFractionDigits: 4 });
  }
  return String(val);
}

/**
 * Grille tableur haute densité (~32 px) avec en-têtes typés par glyphe,
 * mini-histogrammes de distribution et mise en évidence discrète des NA.
 */
export default function SpreadsheetWorkbench({
  datasetId,
  dictionary,
  selectedColumn,
  onSelectColumn,
}: Props) {
  const [cleaned, setCleaned] = useState(true);
  const [rowLimit, setRowLimit] = useState<number>(100);

  const { data: preview, isLoading, isFetching, error, refetch } = usePreviewDatasetQuery({
    id: datasetId,
    n: rowLimit,
    cleaned,
  });

  const profileMap = useMemo(() => {
    const map: Record<string, ColumnProfile> = {};
    for (const col of dictionary) {
      map[col.nom_brut] = col;
    }
    return map;
  }, [dictionary]);

  const columns = preview?.columns ?? [];
  const rows = preview?.data ?? [];

  const columnValues = useMemo(() => {
    const map: Record<string, unknown[]> = {};
    for (const col of columns) {
      map[col] = rows.map(r => r[col]);
    }
    return map;
  }, [columns, rows]);

  if (isLoading) {
    return <SpreadsheetSkeleton />;
  }

  if (error || !preview) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertCircle className="w-6 h-6" style={{ color: 'var(--ui-danger)' }} />
        <div className="space-y-1">
          <p className="font-medium" style={{ fontSize: 'var(--ui-fs-base)', color: 'var(--ui-text)' }}>
            Impossible de charger l’aperçu du tableur
          </p>
          <p style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-muted)' }}>
            Vérifiez que le moteur analytique local est actif puis réessayez.
          </p>
        </div>
        <button type="button" onClick={() => refetch()} className="ui-btn ui-focusable">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Réessayer</span>
        </button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center">
        <Database className="w-6 h-6" style={{ color: 'var(--ui-text-faint)' }} />
        <p style={{ fontSize: 'var(--ui-fs-sm)', color: 'var(--ui-text-muted)' }}>
          Ce jeu de données ne contient aucune observation exploitable.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div
        tabIndex={0}
        role="region"
        aria-label="Tableur des observations"
        className="flex-1 min-h-0 overflow-auto ui-scroll ui-focusable"
      >
        <table className="ui-table w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              <th
                scope="col"
                className="ui-mono ui-num text-right select-none align-top"
                style={{
                  position: 'sticky',
                  left: 0,
                  top: 0,
                  zIndex: 3,
                  width: 48,
                  minWidth: 48,
                  height: 'auto',
                  padding: '8px 10px',
                  background: 'var(--ui-bg-sunken)',
                  color: 'var(--ui-text-faint)',
                  borderRight: '1px solid var(--ui-border-strong)',
                  borderBottom: '1px solid var(--ui-border-strong)',
                }}
              >
                #
              </th>
              {columns.map(col => {
                const profile = profileMap[col];
                const statType = profile?.type_statistique;
                const dtype = preview.dtypes[col];
                const meta = getVariableTypeMeta(statType);
                const isSelected = selectedColumn === col;
                const isNumericCol = isNumericColumn(statType, dtype);
                const missingPct = Math.round((profile?.taux_nullite ?? 0) * 1000) / 10;

                return (
                  <th
                    key={col}
                    scope="col"
                    onClick={() => onSelectColumn(isSelected ? '' : col)}
                    className={`cursor-pointer select-none transition-colors align-top ${isNumericCol ? 'ui-th-num' : ''}`}
                    style={{
                      minWidth: 144,
                      height: 'auto',
                      padding: '7px 10px 6px',
                      borderRight: '1px solid var(--ui-border)',
                      borderBottom: '1px solid var(--ui-border-strong)',
                      background: isSelected ? 'var(--ui-bg-raised)' : 'var(--ui-bg-panel)',
                      color: isSelected ? 'var(--ui-text)' : 'var(--ui-text-secondary)',
                      boxShadow: isSelected ? 'inset 0 2px 0 var(--ui-accent)' : undefined,
                    }}
                    title={`${col}: ${meta.label}${missingPct > 0 ? ` · ${missingPct} % manquantes` : ''}`}
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <VariableTypeGlyph statType={statType} size={13} />
                        <span
                          className="ui-mono flex-1 min-w-0 truncate text-left"
                          style={{
                            fontWeight: isSelected ? 600 : 500,
                            color: isSelected ? 'var(--ui-text)' : 'var(--ui-text-secondary)',
                          }}
                        >
                          {col}
                        </span>
                        {missingPct > 0 && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ background: 'var(--ui-warning)' }}
                            aria-label={`${missingPct} % de valeurs manquantes`}
                          />
                        )}
                      </div>

                      <ColumnMiniHistogram
                        profile={profile}
                        values={columnValues[col] ?? []}
                        highlighted={isSelected}
                        height={18}
                      />
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx}>
                <th
                  scope="row"
                  className="ui-mono ui-num text-right select-none"
                  style={{
                    position: 'sticky',
                    left: 0,
                    zIndex: 1,
                    top: 'auto',
                    background: 'var(--ui-bg-sunken)',
                    color: 'var(--ui-text-faint)',
                    fontWeight: 400,
                    borderRight: '1px solid var(--ui-border-strong)',
                    borderBottom: '1px solid var(--ui-border)',
                  }}
                >
                  {idx + 1}
                </th>
                {columns.map(col => {
                  const val = row[col];
                  const isMissing = val === null || val === undefined || val === '';
                  const profile = profileMap[col];
                  const statType = profile?.type_statistique;
                  const numeric = isNumericCell(val, statType, preview.dtypes[col]);
                  const isSelected = selectedColumn === col;

                  return (
                    <td
                      key={col}
                      className={`truncate max-w-[260px] ${numeric ? 'ui-td-num' : ''} ${isMissing ? 'ui-cell-na' : ''}`}
                      style={{
                        borderRight: '1px solid var(--ui-border)',
                        background: !isMissing && isSelected ? 'var(--ui-bg-col-selected)' : undefined,
                      }}
                      title={isMissing ? 'Valeur manquante (NA)' : String(val)}
                    >
                      {isMissing ? 'NA' : formatCellValue(val, statType)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pied de tableur sobre */}
      <div
        className="px-3 flex items-center justify-between gap-3 shrink-0"
        style={{
          height: 34,
          background: 'var(--ui-bg-sunken)',
          borderTop: '1px solid var(--ui-border)',
          fontSize: 'var(--ui-fs-xs)',
          color: 'var(--ui-text-muted)',
        }}
      >
        <div className="flex items-center gap-2 ui-num">
          <span>
            Lignes <strong className="ui-mono" style={{ color: 'var(--ui-text)' }}>1–{rows.length.toLocaleString('fr-FR')}</strong> sur{' '}
            <strong className="ui-mono" style={{ color: 'var(--ui-text)' }}>
              {(preview.total_rows ?? rows.length).toLocaleString('fr-FR')}
            </strong>
          </span>
          {isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--ui-accent)' }} />}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="ui-segmented" role="group" aria-label="État des données affichées">
            <button
              type="button"
              aria-pressed={cleaned}
              onClick={() => setCleaned(true)}
              className="ui-segmented-item ui-focusable"
            >
              Nettoyées
            </button>
            <button
              type="button"
              aria-pressed={!cleaned}
              onClick={() => setCleaned(false)}
              className="ui-segmented-item ui-focusable"
            >
              Brutes
            </button>
          </div>

          <select
            value={rowLimit}
            onChange={e => setRowLimit(Number(e.target.value))}
            className="ui-select ui-mono ui-num shrink-0"
            style={{ width: 'auto', minWidth: 96, height: 26, padding: '0 8px' }}
            aria-label="Nombre de lignes affichées"
          >
            <option value={50}>50 lignes</option>
            <option value={100}>100 lignes</option>
            <option value={250}>250 lignes</option>
          </select>
        </div>
      </div>
    </div>
  );
}
