import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, CircleHelp, Loader2, PanelLeftOpen, Play, SlidersHorizontal } from 'lucide-react';
import WizardContextualHelp from '../WizardContextualHelp';
import type { AnalysisCapability } from '../../../types';
import { StatGlyph } from '../../viz/StatGlyph';
import { CATEGORY_META } from '../WizardTypes';
import { presentMethod } from '../methodPresentation';
import { PoigneeLargeur } from '../../ui/PoigneeLargeur';

interface Props {
  analysis: AnalysisCapability;
  /** Ligne sous le titre : variantes de la méthode ou état de l'exécution. */
  subtitle?: string;
  onBack: () => void;
  /** Colonne de réglages ; absente pour les méthodes sans paramètre. */
  settings?: ReactNode;
  /** Bouton d'exécution, affiché en pied de la colonne de réglages. */
  run?: { label: string; disabled: boolean; busy: boolean; onRun: () => void };
  /** Un résultat est affiché : les réglages se replient en rail pour lui laisser la place. */
  hasResult?: boolean;
  children: ReactNode;
}

/**
 * Cadre commun de toutes les analyses : une barre (retour, famille, méthode),
 * puis réglages à gauche et résultat à droite, sur le même écran.
 * Ctrl+Entrée relance l'analyse.
 */
export function AnalysisWorkspace({ analysis, subtitle, onBack, settings, run, hasResult = false, children }: Props) {
  const family = CATEGORY_META[analysis.category];
  const method = presentMethod(analysis);
  const [showHelp, setShowHelp] = useState(false);
  const [railed, setRailed] = useState(false);

  // Replier à l'arrivée d'un résultat ; l'utilisateur peut rouvrir (Ctrl+B).
  useEffect(() => { setRailed(hasResult); }, [hasResult]);

  useEffect(() => {
    if (!settings || !hasResult) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setRailed(value => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settings, hasResult]);

  useEffect(() => {
    if (!run) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !run.disabled && !run.busy) {
        event.preventDefault();
        run.onRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run]);

  return (
    <div className="os-ws" style={{ '--family': family?.tone ?? 'var(--ui-accent)' } as CSSProperties}>
      <header className="os-ws-head">
        <button type="button" className="ui-btn ui-focusable os-ws-back" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />Analyses
        </button>
        {family && <span className="os-ws-crumb">{family.label} /</span>}
        <span className="os-ws-glyph" aria-hidden="true"><StatGlyph name={method.glyph} /></span>
        <div className="os-ws-title">
          <h2>{method.name}</h2>
          <p>{subtitle ?? method.detail}</p>
        </div>
        <button
          type="button"
          className="ui-btn ui-focusable os-ws-help"
          aria-pressed={showHelp}
          onClick={() => setShowHelp(open => !open)}
        >
          <CircleHelp className="w-4 h-4" aria-hidden="true" />Hypothèses
        </button>
      </header>
      {showHelp && <div className="os-ws-helpbox"><WizardContextualHelp analysis={analysis} /></div>}

      <div className={`os-ws-body${settings ? '' : ' is-full'}${settings && railed ? ' is-rail' : ''}`}>
        {settings && railed && (
          <aside className="os-ws-rail" aria-label="Réglages repliés">
            <button
              type="button"
              className="ui-btn ui-focusable os-ws-rail-btn"
              title="Afficher les réglages (Ctrl+B)"
              aria-label="Afficher les réglages"
              onClick={() => setRailed(false)}
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>
            {run && (
              <button
                type="button"
                className="ui-btn ui-btn-primary ui-focusable os-ws-rail-btn"
                title={`${run.label} (Ctrl+Entrée)`}
                aria-label={run.label}
                onClick={run.onRun}
                disabled={run.disabled || run.busy}
              >
                {run.busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
              </button>
            )}
          </aside>
        )}
        {settings && !railed && (
          <aside className="os-ws-settings" aria-label="Réglages de l’analyse">
            {hasResult && (
              <button type="button" className="ui-btn ui-btn-ghost ui-focusable os-ws-fold" onClick={() => setRailed(true)} title="Replier les réglages (Ctrl+B)">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />Replier les réglages
              </button>
            )}
            <div className="os-ws-settings-scroll">{settings}</div>
            {run && (
              <button
                type="button"
                className="ui-btn ui-btn-primary os-ws-run ui-focusable"
                onClick={run.onRun}
                disabled={run.disabled || run.busy}
              >
                {run.busy
                  ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />Calcul…</>
                  : <><Play className="w-4 h-4" aria-hidden="true" />{run.label}<kbd>Ctrl ↵</kbd></>}
              </button>
            )}
            <PoigneeLargeur variable="--os-w-reglages" defaut={340} max={560} decalage={10} label="Régler la largeur des réglages" />
          </aside>
        )}
        <section className="os-ws-result" aria-live="polite">{children}</section>
      </div>
    </div>
  );
}

/** Zone de résultat vide : pictogramme de la méthode et ce qu'il reste à choisir. */
export function WorkspaceEmpty({ analysis, title, hint }: { analysis: AnalysisCapability; title: string; hint: string }) {
  return (
    <div className="os-ws-empty">
      <StatGlyph name={presentMethod(analysis).glyph} className="os-ws-empty-glyph" />
      <strong>{title}</strong>
      <p>{hint}</p>
    </div>
  );
}
