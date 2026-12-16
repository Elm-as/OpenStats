import { StatGlyph } from '../viz/StatGlyph';

interface Props {
  profile: {
    temporal_cols?: string[];
    numeric_cols?: string[];
    binary_cols?: string[];
    discrete_cols?: string[];
  };
  columns: string[];
  selectedTarget: string | null;
  onSelectTarget: (column: string | null) => void;
}

type ColumnKind = 'temporal' | 'binary' | 'continuous' | 'discrete' | 'categorical';

const KIND_META: Record<ColumnKind, { label: string; color: string }> = {
  continuous: { label: 'continue', color: 'var(--ui-type-continuous)' },
  discrete: { label: 'discrète', color: 'var(--ui-type-discrete)' },
  categorical: { label: 'catégorielle', color: 'var(--ui-type-categorical)' },
  binary: { label: 'binaire', color: 'var(--ui-type-binary)' },
  temporal: { label: 'temporelle', color: 'var(--ui-type-temporal)' },
};

const GROUPS: { key: string; title: string; hint: string; kinds: ColumnKind[] }[] = [
  { key: 'nombre', title: 'Un nombre', hint: 'OpenStats cherche ce qui le fait varier (régression).', kinds: ['continuous', 'discrete'] },
  { key: 'categorie', title: 'Une catégorie', hint: 'OpenStats cherche ce qui permet de la prévoir (classification).', kinds: ['binary', 'categorical'] },
  { key: 'temps', title: 'Une date', hint: 'Rarement une cible : préférez « Sans cible ».', kinds: ['temporal'] },
];

/**
 * Choix de la variable à expliquer, rangé par question : un nombre,
 * une catégorie, ou rien (exploration). Le type se lit à la ligne,
 * plus besoin de légende.
 */
export function TargetPicker({ profile, columns, selectedTarget, onSelectTarget }: Props) {
  const kindOf = (column: string): ColumnKind => {
    if (profile.temporal_cols?.includes(column)) return 'temporal';
    if (profile.binary_cols?.includes(column)) return 'binary';
    if (profile.numeric_cols?.includes(column)) return 'continuous';
    if (profile.discrete_cols?.includes(column)) return 'discrete';
    return 'categorical';
  };

  const chip = (column: string) => {
    const kind = kindOf(column);
    return (
      <button
        key={column}
        type="button"
        className="os-target-chip ui-focusable"
        aria-pressed={selectedTarget === column}
        onClick={() => onSelectTarget(column)}
        title={`${column} : variable ${KIND_META[kind].label}`}
      >
        <span className="os-target-swatch" style={{ background: KIND_META[kind].color }} aria-hidden="true" />
        {column}
      </button>
    );
  };

  return (
    <div className="os-target-groups">
      {GROUPS.map(group => {
        const cols = columns.filter(c => group.kinds.includes(kindOf(c)));
        if (cols.length === 0) return null;
        return (
          <div key={group.key} className="os-target-row" role="group" aria-label={group.title}>
            <div className="os-target-row-head">
              <strong>{group.title}</strong>
              <span>{group.hint}</span>
            </div>
            <div className="os-target-chips">{cols.map(chip)}</div>
          </div>
        );
      })}
      <div className="os-target-row" role="group" aria-label="Sans cible">
        <div className="os-target-row-head">
          <strong>Rien en particulier</strong>
          <span>OpenStats explore les liens entre toutes les variables.</span>
        </div>
        <div className="os-target-chips">
          <button
            type="button"
            className="os-target-chip is-free ui-focusable"
            aria-pressed={selectedTarget === null}
            onClick={() => onSelectTarget(null)}
          >
            <StatGlyph name="factorMap" className="os-target-free-glyph" />
            Sans cible : explorer
          </button>
        </div>
      </div>
    </div>
  );
}

/** Légende des types de variables, à placer dans l'en-tête de section. */
export function TypeLegend() {
  return (
    <ul className="os-target-legend" aria-label="Légende des types">
      {(['continuous', 'discrete', 'categorical', 'binary'] as ColumnKind[]).map(kind => (
        <li key={kind}>
          <span className="os-target-swatch" style={{ background: KIND_META[kind].color }} aria-hidden="true" />
          {KIND_META[kind].label}
        </li>
      ))}
    </ul>
  );
}
