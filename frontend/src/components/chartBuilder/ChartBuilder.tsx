import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, FilePlus2, Loader2 } from 'lucide-react';
import { useGetChartDataMutation } from '../../store/api';
import { useAddReportFigureMutation } from '../../store/endpoints/reportEndpoints';
import { findPlotlyDiv, plotToReportPng } from '../report/reportFigure';
import type { ChartDataResponse, DataCapabilities } from '../../types';
import { StatGlyph } from '../viz/StatGlyph';
import { ChartRenderer } from './ChartRenderers';
import { ChartSettings, type ChartOptions } from './ChartSettings';
import { CHART_LOOK, UNIVARIATE, defaultTitle, missingRole, type ChartState } from './chartRoles';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';

interface Props {
  datasetId: string;
  capabilities: DataCapabilities;
  /** Conservé pour compatibilité : le retour est porté par la barre de l'atelier. */
  onBack?: () => void;
}

const INITIAL: ChartState = { chartType: null, xCol: '', yCols: [], groupCol: '', colorCol: '', sizeCol: '' };

/**
 * Constructeur de graphiques : réglages à gauche, aperçu à droite.
 * L'aperçu se met à jour seul dès que les rôles obligatoires sont remplis.
 */
export default function ChartBuilder({ datasetId, capabilities }: Props) {
  const [getChartData, { isLoading }] = useGetChartDataMutation();
  const [state, setState] = useState<ChartState>(INITIAL);
  const [options, setOptions] = useState<ChartOptions>({ aggregation: 'mean', timeGranularity: 'auto', logScale: false, chartTitle: '' });
  const [chartData, setChartData] = useState<ChartDataResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const liveRef = useRef<HTMLDivElement>(null);
  const [addFigure, { isLoading: isAdding }] = useAddReportFigureMutation();
  const [added, setAdded] = useState(false);

  const missing = missingRole(state);
  const title = options.chartTitle || (missing ? '' : defaultTitle(state));

  useEffect(() => {
    if (missing || !state.chartType) { setChartData(null); return; }
    const chartType = state.chartType;
    const current = ++requestId.current;
    const timer = window.setTimeout(async () => {
      setError(null);
      try {
        const result = UNIVARIATE.has(chartType)
          ? await getChartData({ id: datasetId, chart_type: 'raw_values' as any, y_cols: state.yCols }).unwrap()
          : await getChartData({
            id: datasetId,
            chart_type: chartType as any,
            x_col: state.xCol || undefined,
            y_cols: state.yCols.length ? state.yCols : undefined,
            group_col: state.groupCol || undefined,
            color_col: state.colorCol || undefined,
            size_col: state.sizeCol || undefined,
            chart_title: title || undefined,
            log_y: options.logScale || undefined,
            aggregation: options.aggregation as any,
            time_granularity: capabilities.columns.temporal.includes(state.xCol) && chartType !== 'scatter' && chartType !== 'bubble'
              ? options.timeGranularity : undefined,
          }).unwrap();
        if (current !== requestId.current) return;
        if (result.error) setError(result.error);
        else setChartData({ ...result, chart_type: chartType } as ChartDataResponse);
      } catch (err: any) {
        if (current === requestId.current) setError(err?.data?.error || 'Le graphique n’a pas pu être généré.');
      }
    }, 300);
    return () => window.clearTimeout(timer);
    // `title` suit chartTitle ; les autres dépendances décrivent le graphique demandé.
  }, [state, options, missing, title, datasetId, capabilities, getChartData]);

  useEffect(() => setAdded(false), [chartData]);

  const addToReport = async () => {
    const graph = findPlotlyDiv(liveRef.current);
    if (!graph) return;
    try {
      const png = await plotToReportPng(graph);
      await addFigure({ id: datasetId, caption: title || 'Graphique', png }).unwrap();
      setAdded(true);
    } catch (err: any) {
      setError(err?.data?.error || 'Le graphique n’a pas pu être ajouté au rapport.');
    }
  };

  const patchState = (patch: Partial<ChartState>) => setState(prev => {
    const next = { ...prev, ...patch };
    if (patch.chartType && patch.chartType !== prev.chartType && patch.chartType === 'pie') next.yCols = next.yCols.slice(0, 1);
    return next;
  });

  return (
    <div className="os-ws-body">
      <aside className="os-ws-settings" aria-label="Réglages du graphique">
        <div className="os-ws-settings-scroll">
          <ChartSettings
            capabilities={capabilities}
            state={state}
            options={options}
            onState={patchState}
            onOptions={patch => setOptions(prev => ({ ...prev, ...patch }))}
          />
        </div>
        <PoigneeLargeur variable="--os-w-reglages" defaut={340} max={560} decalage={10} label="Régler la largeur des réglages" />
      </aside>

      <section className="os-ws-result os-chart-preview">
        {missing || !state.chartType ? (
          <div className="os-ws-empty">
            <StatGlyph name={state.chartType ? CHART_LOOK[state.chartType].glyph : 'chart'} className="os-ws-empty-glyph" />
            <strong>Il manque : {missing}</strong>
            <p>L’aperçu apparaît dès que c’est choisi, à gauche.</p>
          </div>
        ) : (
          <div className="os-chart-live" ref={liveRef}>
            {chartData && !chartData.error && (
              <button
                type="button"
                className="ui-btn ui-btn-ghost ui-focusable os-chart-to-report"
                onClick={addToReport}
                disabled={isAdding || added}
                title="Joindre ce graphique au rapport d’analyse (module Rapport)"
              >
                {added ? <Check aria-hidden="true" /> : <FilePlus2 aria-hidden="true" />}
                {added ? 'Ajouté au rapport' : 'Ajouter au rapport'}
              </button>
            )}
            {isLoading && <Loader2 className="os-chart-busy animate-spin" aria-label="Mise à jour" />}
            {error && <p className="os-chart-error" role="alert"><AlertTriangle aria-hidden="true" />{error}</p>}
            {chartData && !chartData.error && <ChartRenderer data={chartData} chartType={state.chartType} yCols={state.yCols} />}
          </div>
        )}
      </section>
    </div>
  );
}

// Re-exports pour rétrocompatibilité
export { ChartRenderer, PlotlyChartFromBackend } from './ChartRenderers';
