import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { AnalysisDoc } from '../../docs/analysesData';
import { FormulaCard } from './MathVisualizer';
import { StatusDot } from '../ui';

interface AnalysisDocDetailProps {
  analysis: AnalysisDoc;
  onBack?: () => void;
}

/**
 * Fiche détaillée d'une méthode statistique (aperçu droit du Guide).
 * Présente objectif, hypothèses, équation KaTeX, règles de décision et exemple chiffré.
 */
export const AnalysisDocDetail: React.FC<AnalysisDocDetailProps> = ({ analysis, onBack }) => {
  return (
    <article className="ui-panel p-5 md:p-6 space-y-6 overflow-y-auto ui-scroll">
      <header className="space-y-2 pb-4" style={{ borderBottom: '1px solid var(--ui-border)' }}>
        <div className="flex items-center gap-2.5 flex-wrap">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="ui-btn ui-btn-ghost ui-focusable"
              title="Retour à la liste"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Liste</span>
            </button>
          )}
          <StatusDot tone="accent" label={analysis.categoryLabel} />
        </div>

        <h2 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-lg)', lineHeight: 1.25 }}>
          {analysis.title}
        </h2>
        <p style={{ fontSize: 'var(--ui-fs-sm)', color: 'var(--ui-text-secondary)', lineHeight: 1.6 }}>
          {analysis.summary}
        </p>
      </header>

      <section className="space-y-3">
        <h3 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-md)' }}>
          À quoi ça sert
        </h3>
        <p style={{ fontSize: 'var(--ui-fs-sm)', color: 'var(--ui-text-secondary)', lineHeight: 1.65 }}>
          {analysis.useCase}
        </p>

      </section>

      <section className="space-y-2.5">
        <h3 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-md)' }}>
          Comment lire les résultats
        </h3>
        <div className="space-y-2.5">
          {analysis.interpretationGuide.map((item, idx) => (
            <div
              key={idx}
              className="rounded-[var(--ui-radius-sm)] p-3.5 space-y-2"
              style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
            >
              <div
                className="flex items-center justify-between gap-2 flex-wrap pb-2"
                style={{ borderBottom: '1px solid var(--ui-border)' }}
              >
                <span className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>
                  {item.metric}
                </span>
                {item.thresholds && (
                  <span className="ui-mono ui-num" style={{ color: 'var(--ui-accent-text)' }}>
                    Seuil : {item.thresholds}
                  </span>
                )}
              </div>

              <p style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-secondary)', lineHeight: 1.55 }}>
                {item.description}
              </p>

              <p
                className="flex items-start gap-1.5 pt-1"
                style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-success)', fontWeight: 500, lineHeight: 1.5 }}
              >
                <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>Règle de décision : {item.decisionRule}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2.5">
        <h3 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-md)' }}>
          Exemple chiffré
        </h3>
        <div
          className="rounded-[var(--ui-radius-sm)] p-4 space-y-3"
          style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
        >
          <p style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-secondary)', lineHeight: 1.55 }}>
            {analysis.practicalExample.context}
          </p>

          <pre
            className="ui-mono ui-num p-3 rounded-[var(--ui-radius-sm)] whitespace-pre-wrap overflow-x-auto"
            style={{
              background: 'var(--ui-bg-panel)',
              border: '1px solid var(--ui-border)',
              color: 'var(--ui-text)',
            }}
          >
            {analysis.practicalExample.sampleResult}
          </pre>

          <p
            className="pl-3 py-1"
            style={{
              borderLeft: '2px solid var(--ui-status-ok)',
              fontSize: 'var(--ui-fs-xs)',
              color: 'var(--ui-text)',
              lineHeight: 1.55,
            }}
          >
            <strong>Conclusion :</strong> {analysis.practicalExample.conclusion}
          </p>
        </div>
      </section>
      {analysis.assumptions.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-md)' }}>Conditions à vérifier</h3>
          <div className="pt-2 space-y-2">
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {analysis.assumptions.map((assumption, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 p-3 rounded-[var(--ui-radius-sm)]"
                  style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
                >
                  <span className="ui-mono ui-num font-semibold shrink-0" style={{ color: 'var(--ui-accent-text)' }}>
                    {idx + 1}.
                  </span>
                  <span style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-secondary)', lineHeight: 1.55 }}>
                    {assumption}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <details className="os-doc-formule">
        <summary className="font-semibold ui-t ui-focusable" style={{ fontSize: 'var(--ui-fs-md)' }}>
          La formule, pour aller plus loin
        </summary>
        <FormulaCard
          title={analysis.formulaTitle}
          formulaTex={analysis.formulaTex}
          variables={analysis.variables}
          note={analysis.formulaNote}
        />
      </details>

    </article>
  );
};
