import type { TransformPreview } from '../../types';
import { PlotlyChart, DEFAULT_CONFIG, useCurrentTheme } from '../viz/PlotlyBase';
import type { Data, Layout } from 'plotly.js';
import { Eye } from 'lucide-react';

export function formatStatNumber(v: number | null | undefined): string {
  if (v == null) return '-';
  return v.toFixed(3);
}

export function PreviewCard(props: {
  preview: TransformPreview;
  catalog: { key: string; label: string }[];
}) {
  const preview = props.preview;
  const info = props.catalog.find(c => c.key === preview.transform);

  return (
    <section className="ui-panel overflow-hidden" style={{ borderColor: 'var(--ui-accent)' }}>
      <header className="ui-panel-header">
        <span className="flex items-center gap-1.5" style={{ color: 'var(--ui-text)' }}>
          <Eye className="w-3.5 h-3.5" style={{ color: 'var(--ui-accent)' }} />
          Aperçu : <span className="ui-mono">{preview.column}</span> → {info?.label || preview.transform}
        </span>
      </header>

      <div className="p-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="ui-panel p-2.5" style={{ background: 'var(--ui-bg-sunken)' }}>
            <p className="ui-label mb-1">Avant</p>
            <StatsRow label="Moyenne" value={preview.original.mean} />
            <StatsRow label="Écart-type" value={preview.original.std} />
            <StatsRow
              label="Asymétrie"
              value={preview.original.skewness}
              highlight={Math.abs(preview.original.skewness ?? 0) > 1}
            />
            <StatsRow label="Kurtosis" value={preview.original.kurtosis} />
          </div>
          <div className="ui-panel p-2.5" style={{ background: 'var(--ui-accent-soft)' }}>
            <p className="ui-label mb-1" style={{ color: 'var(--ui-accent-text)' }}>Après</p>
            <StatsRow label="Moyenne" value={preview.transformed.mean} />
            <StatsRow label="Écart-type" value={preview.transformed.std} />
            <StatsRow
              label="Asymétrie"
              value={preview.transformed.skewness}
              highlight={Math.abs(preview.transformed.skewness ?? 0) > 1}
              good={Math.abs(preview.transformed.skewness ?? 0) < Math.abs(preview.original.skewness ?? 0)}
            />
            <StatsRow label="Kurtosis" value={preview.transformed.kurtosis} />
          </div>
        </div>

        <PreviewChart
          original={preview.original.values as number[]}
          transformed={preview.transformed.values as number[]}
        />
      </div>
    </section>
  );
}

function PreviewChart(props: { original: number[]; transformed: number[] }) {
  const isLight = useCurrentTheme() === 'light';
  const origColor = isLight ? '#64748b' : '#94a3b8';
  const transColor = isLight ? '#0e7490' : '#22d3ee';
  const propre = (v: number[]) => v.filter(x => Number.isFinite(x));
  // Deux histogrammes côte à côte : on voit tout de suite si la forme se rééquilibre.
  const traces: Data[] = [
    { x: propre(props.original), type: 'histogram', name: 'Avant', marker: { color: origColor }, nbinsx: 30, hovertemplate: '%{x}<br>%{y} valeurs<extra>Avant</extra>' } as Data,
    { x: propre(props.transformed), type: 'histogram', name: 'Après', marker: { color: transColor }, nbinsx: 30, xaxis: 'x2', yaxis: 'y2', hovertemplate: '%{x}<br>%{y} valeurs<extra>Après</extra>' } as Data,
  ];
  const layout: Partial<Layout> = {
    autosize: true,
    showlegend: false,
    bargap: 0.04,
    margin: { l: 40, r: 10, t: 28, b: 30 },
    grid: { rows: 1, columns: 2, pattern: 'independent' },
    xaxis: { automargin: true },
    xaxis2: { automargin: true },
    yaxis: { title: { text: 'Effectif', font: { size: 10 } }, automargin: true },
    annotations: [
      { text: 'Avant', x: 0.22, xref: 'paper', y: 1.1, yref: 'paper', showarrow: false, font: { size: 11, color: origColor } },
      { text: 'Après', x: 0.78, xref: 'paper', y: 1.1, yref: 'paper', showarrow: false, font: { size: 11, color: transColor } },
    ],
  };
  return <PlotlyChart data={traces} layout={layout} config={DEFAULT_CONFIG} height={220} />;
}

function StatsRow(props: {
  label: string;
  value: number | null;
  highlight?: boolean;
  good?: boolean;
}) {
  const toneColor = props.highlight
    ? props.good
      ? 'var(--ui-success)'
      : 'var(--ui-danger)'
    : 'var(--ui-text)';

  return (
    <div className="flex items-center justify-between py-0.5 text-xs">
      <span className="ui-t-muted">{props.label}</span>
      <span className="ui-num font-semibold" style={{ color: toneColor }}>
        {formatStatNumber(props.value)}
      </span>
    </div>
  );
}

export function AppliedLogsView(props: { logs: any[]; onClose: () => void }) {
  return (
    <section className="ui-panel overflow-hidden" style={{ borderColor: 'var(--ui-success)' }}>
      <header className="ui-panel-header">
        <span style={{ color: 'var(--ui-success)' }}>Transformations appliquées</span>
        <button onClick={props.onClose} className="ui-btn ui-btn-ghost text-xs">
          Fermer
        </button>
      </header>
      <div className="p-2.5 space-y-1.5">
        {props.logs.map((log: any, i: number) => (
          <div key={i} className="ui-panel p-2 text-xs" style={{ background: 'var(--ui-bg-sunken)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="ui-mono font-semibold" style={{ color: 'var(--ui-text)' }}>{log.column}</span>
              <span className={log.success ? 'ui-tag ui-tag-ok' : 'ui-tag ui-tag-danger'}>
                {log.success ? 'Fait' : 'Échec'}
              </span>
            </div>
            {log.success && log.before && log.after && (
              <div className="mt-1.5 grid grid-cols-2 gap-3 text-[11px] ui-num ui-t-muted">
                <div>
                  Avant : asymétrie {formatStatNumber(log.before.skewness)} · moyenne {formatStatNumber(log.before.mean)}
                </div>
                <div>
                  Après : asymétrie {formatStatNumber(log.after.skewness)} · moyenne {formatStatNumber(log.after.mean)}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
