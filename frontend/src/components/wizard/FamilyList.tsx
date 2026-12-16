import type { CSSProperties } from 'react';
import { StatGlyph } from '../viz/StatGlyph';
import type { CatalogFamily } from './MethodCards';

interface Props {
  families: CatalogFamily[];
  activeKey: string | null;
  onSelect: (key: string) => void;
}

/** Ce qui manque, en quelques mots, quand une famille n'a aucune méthode utilisable. */
const WHY_EMPTY: Record<string, string> = {
  temps: 'Il faut une colonne de date',
  simuler: 'Entraînez d’abord un modèle',
  comparer: 'Il faut une variable de groupe',
  relier: 'Il faut deux variables numériques',
  modeliser: 'Il faut une variable à expliquer',
  reduire: 'Il faut plusieurs variables numériques',
};

/** Liste verticale des familles : glyphe, nom et nombre de méthodes utilisables. */
export function FamilyList({ families, activeKey, onSelect }: Props) {
  return (
    <nav className="os-famlist" aria-label="Familles d’analyses">
      {families.map(family => {
        const available = family.analyses.filter(a => a.available).length;
        // Famille vide sur ce jeu : on dit tout de suite ce qui manque.
        const why = available === 0 ? (WHY_EMPTY[family.key] ?? 'Indisponible sur ce jeu') : null;
        const detail = available === 0 ? (family.analyses[0]?.reason ?? family.analyses[0]?.requires) : null;
        return (
          <button
            key={family.key}
            type="button"
            aria-current={family.key === activeKey ? 'true' : undefined}
            className={`os-famlist-item ui-focusable${available === 0 ? ' is-locked' : ''}`}
            style={{ '--family': family.meta.tone } as CSSProperties}
            onClick={() => onSelect(family.key)}
            title={detail ? `${family.meta.label} : ${detail}` : family.meta.blurb}
          >
            <StatGlyph name={family.meta.glyph} className="os-famlist-glyph" />
            <span className="os-famlist-label">
              {family.meta.label}
              {why && <span className="os-famlist-why">{why}</span>}
            </span>
            <span className="os-famlist-count ui-num">{available}</span>
          </button>
        );
      })}
    </nav>
  );
}
