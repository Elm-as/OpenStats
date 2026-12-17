import { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Bookmark, X, Trash2, Copy, Check, FileText } from 'lucide-react';
import { RootState } from '../../store';
import {
  removePinnedItem,
  clearAllPinnedItems,
  setPinnedDrawerOpen,
} from '../../store/slices/pinnedNotesSlice';
import { StatusDot } from '../ui/StatusDot';
import { EmptyState } from '../ui/EmptyState';

export function PinnedDrawer() {
  const dispatch = useDispatch();
  const { items, isOpen } = useSelector((state: RootState) => state.pinnedNotes);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyMemo = () => {
    let markdown = '# Carnet de bord de l’Analyste: Synthèse OpenStats\n\n';
    markdown += `*Généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}*\n\n`;

    items.forEach((item, idx) => {
      markdown += `### ${idx + 1}. [${item.category}] ${item.title}\n`;
      if (item.badge) markdown += `**Statut / Métrique :** \`${item.badge}\`\n`;
      if (item.details) markdown += `\n${item.details}\n`;
      markdown += `\n*Épinglé à ${item.created_at}*\n\n---\n\n`;
    });

    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Carnet de bord de l’Analyste">
      <div
        className="absolute inset-0 transition-opacity duration-150"
        style={{ background: 'var(--ui-backdrop)' }}
        onClick={() => dispatch(setPinnedDrawerOpen(false))}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          className="w-screen max-w-md flex flex-col animate-slide-in-right"
          style={{
            background: 'var(--ui-bg-panel)',
            borderLeft: '1px solid var(--ui-border-strong)',
            boxShadow: 'var(--ui-shadow-lg)',
          }}
        >
          {/* En-tête */}
          <div
            className="px-4 py-3 flex items-center justify-between"
            style={{
              background: 'var(--ui-bg-raised)',
              borderBottom: '1px solid var(--ui-border)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <Bookmark className="w-4 h-4 shrink-0" style={{ color: 'var(--ui-accent)' }} aria-hidden="true" />
              <div>
                <h3 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>
                  Carnet de bord de l’Analyste
                </h3>
                <p className="ui-t-muted ui-num" style={{ fontSize: 'var(--ui-fs-xs)' }}>
                  {items.length} élément{items.length > 1 ? 's' : ''} épinglé{items.length > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {items.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyMemo}
                    className="ui-btn ui-btn-ghost ui-btn-icon ui-focusable"
                    title="Copier le mémo complet en Markdown"
                    aria-label="Copier le mémo en Markdown"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 ui-t-success" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch(clearAllPinnedItems())}
                    className="ui-btn ui-btn-ghost ui-btn-icon ui-focusable"
                    title="Tout effacer"
                    aria-label="Tout effacer"
                  >
                    <Trash2 className="w-3.5 h-3.5 ui-t-danger" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => dispatch(setPinnedDrawerOpen(false))}
                className="ui-btn ui-btn-ghost ui-btn-icon ui-focusable"
                title="Fermer"
                aria-label="Fermer le carnet de bord"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Liste des éléments */}
          <div className="flex-1 overflow-y-auto ui-scroll p-3 space-y-2.5">
            {items.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <EmptyState
                  compact
                  icon={<Bookmark />}
                  title="Aucun élément épinglé"
                  description="Épinglez des coefficients, tests statistiques ou résumés pour constituer votre mémo d’analyse."
                />
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="ui-panel p-3 space-y-1.5"
                  style={{ background: 'var(--ui-bg-raised)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <StatusDot tone="neutral" label={item.category} />
                    <div className="flex items-center gap-1.5">
                      <span className="ui-t-muted ui-num" style={{ fontSize: 'var(--ui-fs-xs)' }}>
                        {item.created_at}
                      </span>
                      <button
                        type="button"
                        onClick={() => dispatch(removePinnedItem(item.id))}
                        className="ui-focusable ui-t-muted hover:text-[var(--ui-danger)] transition-colors duration-150 rounded-[3px] p-0.5"
                        title="Retirer du carnet"
                        aria-label="Retirer du carnet"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <h4 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>{item.title}</h4>

                  {item.badge && (
                    <div className="ui-mono ui-t-accent font-semibold">
                      {item.badge}
                    </div>
                  )}

                  {item.details && (
                    <p
                      className="ui-t-secondary line-clamp-3 ui-mono p-2 rounded-[var(--ui-radius-sm)]"
                      style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
                    >
                      {item.details}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="p-3" style={{ borderTop: '1px solid var(--ui-border)', background: 'var(--ui-bg-raised)' }}>
              <button
                type="button"
                onClick={handleCopyMemo}
                className="ui-btn ui-btn-primary w-full justify-center ui-focusable"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                {copied ? 'Mémo copié dans le presse-papier' : 'Copier la synthèse en Markdown'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
