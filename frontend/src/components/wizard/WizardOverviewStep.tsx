import { useMemo, useState } from 'react';
import { EyeOff, ListFilter, Search, X } from 'lucide-react';
import type { AnalysisCapability } from '../../types';
import { FAMILY_META } from './WizardTypes';
import { FamilyList } from './FamilyList';
import { MethodCards, type CatalogFamily, type CatalogMethod } from './MethodCards';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';
import { rangMethode } from './methodPresentation';

interface CapabilitySummary {
  numeric_count: number;
  discrete_count?: number;
  categorical_count: number;
  binary_count: number;
  temporal_count: number;
  excluded_count?: number;
}

interface WizardOverviewStepProps {
  capabilities: { summary: CapabilitySummary };
  availableCount: number;
  totalCount: number;
  showColumnFilter: boolean;
  setShowColumnFilter: (show: boolean) => void;
  allColumns: string[];
  excludedSet: Set<string>;
  onToggleColumn: (col: string) => void;
  onIncludeAll: () => void;
  onExcludeAll: () => void;
  grouped: Record<string, AnalysisCapability[]>;
  onSelectAnalysis: (analysis: AnalysisCapability) => void;
}

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Catalogue : les familles à gauche, les méthodes de la famille choisie à droite. */
export function WizardOverviewStep(props: WizardOverviewStepProps) {
  const [query, setQuery] = useState('');
  const [chosenFamily, setChosenFamily] = useState<string | null>(null);
  const excludedCount = props.capabilities.summary.excluded_count ?? 0;

  // Ordre fixe des familles : on retrouve chaque méthode au même endroit.
  const families = useMemo<CatalogFamily[]>(() => Object.entries(FAMILY_META)
    .map(([key, meta]) => ({ key, meta, analyses: props.grouped[key] ?? [] }))
    .filter(family => family.analyses.length > 0),
  [props.grouped]);

  const firstUsable = families.find(f => f.analyses.some(a => a.available)) ?? families[0] ?? null;
  const activeFamily = families.find(f => f.key === chosenFamily) ?? firstUsable;
  const needle = normalize(query.trim());

  const methods = useMemo<CatalogMethod[]>(() => {
    if (needle) {
      return families.flatMap(family => family.analyses
        .filter(a => normalize(`${a.label} ${a.description}`).includes(needle))
        .map(analysis => ({ analysis, meta: family.meta })));
    }
    return activeFamily
      ? [...activeFamily.analyses]
          .sort((a, b) => rangMethode(a.key) - rangMethode(b.key))
          .map(analysis => ({ analysis, meta: activeFamily.meta }))
      : [];
  }, [families, activeFamily, needle]);

  const selectFamily = (key: string) => {
    setChosenFamily(key);
    setQuery('');
  };

  const includedCount = props.allColumns.length - excludedCount;

  return (
    <div className="os-cat-layout">
      <aside className="os-cat-side">
        <span className="os-cat-side-title">Familles</span>
        <FamilyList families={families} activeKey={needle ? null : activeFamily?.key ?? null} onSelect={selectFamily} />
        <div className="os-cat-cols">
          <span className="os-cat-side-title">Colonnes prises en compte</span>
          <p className="ui-num">{includedCount} sur {props.allColumns.length}</p>
          <button
            type="button"
            onClick={() => props.setShowColumnFilter(!props.showColumnFilter)}
            className="ui-btn ui-btn-ghost ui-focusable"
            aria-expanded={props.showColumnFilter}
          >
            <ListFilter className="w-3.5 h-3.5" aria-hidden="true" />
            {props.showColumnFilter ? 'Masquer la liste' : 'Choisir les colonnes'}
          </button>
        </div>
        <PoigneeLargeur variable="--os-w-familles" defaut={230} max={420} decalage={16} label="Régler la largeur des familles" />
      </aside>

      <div className="os-catalog">
        <label className="os-cat-search">
          <Search aria-hidden="true" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Chercher une méthode : régression, khi-deux, ACP, Kaplan-Meier…"
            aria-label="Chercher une méthode"
          />
          {query && (
            <button type="button" className="os-cat-search-clear" onClick={() => setQuery('')} aria-label="Effacer la recherche">
              <X aria-hidden="true" />
            </button>
          )}
        </label>

        {props.showColumnFilter && (
          <section className="os-cat-columns" aria-label="Colonnes prises en compte">
            <header>
              <span>Colonnes prises en compte</span>
              <button type="button" onClick={props.onIncludeAll} className="ui-btn ui-btn-ghost ui-focusable">Tout inclure</button>
              <button type="button" onClick={props.onExcludeAll} className="ui-btn ui-btn-ghost ui-focusable">Tout exclure</button>
            </header>
            <div className="os-cat-columns-grid ui-scroll">
              {props.allColumns.map(col => {
                const isExcluded = props.excludedSet.has(col);
                return (
                  <label key={col} className={isExcluded ? 'is-excluded' : undefined}>
                    <input type="checkbox" checked={!isExcluded} onChange={() => props.onToggleColumn(col)} />
                    <span>{col}</span>
                    {isExcluded && <EyeOff aria-hidden="true" />}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        <div className="os-family-title">
          {needle ? (
            <>
              <h2>Résultats</h2>
              <span className="ui-num">{methods.length} méthode{methods.length > 1 ? 's' : ''} pour « {query.trim()} »</span>
            </>
          ) : activeFamily && (
            <>
              <h2>{activeFamily.meta.label}</h2>
              <span>{activeFamily.meta.blurb}</span>
            </>
          )}
        </div>

        <MethodCards methods={methods} onSelectAnalysis={props.onSelectAnalysis} />
      </div>
    </div>
  );
}
