import { useMemo, useState } from 'react';
import { Search, HelpCircle } from 'lucide-react';
import {
  ANALYSES_DATA,
  type AnalysisDoc,
} from '../docs/analysesData';
import { AnalysisDocDetail } from '../components/docs/AnalysisDocDetail';
import { EmptyState } from '../components/ui';
import ModuleFrame from '../components/shell/ModuleFrame';
import { PoigneeLargeur } from '../components/ui/PoigneeLargeur';

/**
 * Guide des méthodes statistiques en deux panneaux :
 * liste filtrable à gauche et aperçu détaillé avec formules KaTeX à droite.
 */
// Fiches regroupées par catégorie, dans l'ordre d'apparition des catégories.
const ORDRE_CAT = [...new Set(ANALYSES_DATA.map(a => a.categoryLabel))];
const ORDONNEES = [...ANALYSES_DATA].sort(
  (a, b) => ORDRE_CAT.indexOf(a.categoryLabel) - ORDRE_CAT.indexOf(b.categoryLabel),
);

export default function GuidePage() {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>(ORDONNEES[0]?.id ?? '');

  const filteredAnalyses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return ORDONNEES.filter(item => {
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query)
        || item.summary.toLowerCase().includes(query)
        || item.useCase.toLowerCase().includes(query)
        || item.categoryLabel.toLowerCase().includes(query)
        || item.interpretationGuide.some(
          g => g.metric.toLowerCase().includes(query) || g.description?.toLowerCase().includes(query),
        )
      );
    });
  }, [searchQuery]);

  const activeAnalysis: AnalysisDoc | null = useMemo(() => {
    if (filteredAnalyses.length === 0) return null;
    return filteredAnalyses.find(item => item.id === selectedId) ?? filteredAnalyses[0];
  }, [filteredAnalyses, selectedId]);

  return (
    <ModuleFrame title="Guide des méthodes">
      <div className="grid grid-cols-1 lg:grid-cols-[var(--os-w-guide,300px)_minmax(0,1fr)] gap-6 items-start">
        <aside
          className="ui-panel relative flex flex-col lg:sticky lg:top-0"
          style={{ maxHeight: 'calc(100vh - 124px)' }}
          aria-label="Liste des fiches méthodologiques"
        >
          <div
            className="p-2.5 space-y-2 shrink-0"
            style={{ borderBottom: '1px solid var(--ui-border)', background: 'var(--ui-bg-sunken)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>Méthodes</span>
              <span className="ui-num ui-t-faint">
                {filteredAnalyses.length} sur {ANALYSES_DATA.length}
              </span>
            </div>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ui-text-faint)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Chercher une méthode : Student, ANOVA, ARIMA…"
                className="ui-input w-full"
                style={{ paddingLeft: 30, fontSize: 'var(--ui-fs-xs)' }}
                aria-label="Rechercher une fiche statistique"
              />
            </div>

          </div>

          <ul className="flex-1 overflow-y-auto ui-scroll p-1.5 space-y-0.5">
            {filteredAnalyses.map((item, i) => {
              const isSelected = activeAnalysis?.id === item.id;
              const nouveauGroupe = i === 0 || filteredAnalyses[i - 1].categoryLabel !== item.categoryLabel;
              return (
                <li key={item.id}>
                  {nouveauGroupe && <div className="os-guide-groupe">{item.categoryLabel}</div>}
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="ui-focusable w-full text-left px-2.5 py-2 rounded-[var(--ui-radius-sm)] transition-colors"
                    style={{
                      background: isSelected ? 'var(--ui-bg-raised)' : 'transparent',
                      boxShadow: isSelected ? 'inset 2px 0 0 var(--ui-accent)' : undefined,
                    }}
                  >
                    <div
                      className="truncate"
                      style={{
                        fontSize: 'var(--ui-fs-sm)',
                        fontWeight: isSelected ? 600 : 500,
                        color: isSelected ? 'var(--ui-text)' : 'var(--ui-text-secondary)',
                      }}
                    >
                      {item.title}
                    </div>
                  </button>
                </li>
              );
            })}

            {filteredAnalyses.length === 0 && (
              <li className="py-6 px-3 text-center" style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-faint)' }}>
                Aucune fiche trouvée
              </li>
            )}
          </ul>
          <PoigneeLargeur variable="--os-w-guide" defaut={300} max={560} decalage={12} label="Régler la largeur de la liste des méthodes" />
        </aside>

        <section className="min-w-0">
          {activeAnalysis ? (
            <AnalysisDocDetail analysis={activeAnalysis} />
          ) : (
            <EmptyState
              icon={<HelpCircle />}
              title="Aucune fiche ne correspond à votre recherche"
              description="Essayez un autre terme comme « Student », « régression », « ARIMA » ou « VIF »."
              action={
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="ui-btn ui-focusable"
                >
                  Effacer la recherche
                </button>
              }
            />
          )}
        </section>
      </div>
    </ModuleFrame>
  );
}
