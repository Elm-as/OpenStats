import type { DataCapabilities } from '../../types';
import { StatGlyph } from '../viz/StatGlyph';
import { RoleSlot } from '../wizard/workspace/RolePicker';
import { AGGREGATIONS, CHART_TYPES, type ChartType } from './chartBuilderConstants';
import { CHART_LOOK, UNIVARIATE, type ChartState } from './chartRoles';

export interface ChartOptions {
  aggregation: string;
  timeGranularity: 'auto' | 'day' | 'month' | 'year';
  logScale: boolean;
  chartTitle: string;
}

interface Props {
  capabilities: DataCapabilities;
  state: ChartState;
  options: ChartOptions;
  onState: (patch: Partial<ChartState>) => void;
  onOptions: (patch: Partial<ChartOptions>) => void;
}

const one = (value: string) => (value ? [value] : []);

function Segmented<T extends string>({ label, value, items, onChange }: {
  label: string; value: T; items: readonly { id: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="os-role">
      <h3>{label}</h3>
      <div className="ui-segmented os-ws-segmented" role="radiogroup" aria-label={label}>
        {items.map(item => (
          <button key={item.id} type="button" role="radio" aria-checked={value === item.id} aria-pressed={value === item.id}
            className="ui-segmented-item ui-focusable" onClick={() => onChange(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Colonne de réglages du constructeur : type illustré, rôles des variables, options. */
export function ChartSettings({ capabilities, state, options, onState, onOptions }: Props) {
  const cols = capabilities.columns;
  const numeric = cols.numeric;
  const all = [...cols.numeric, ...cols.categorical, ...cols.temporal];
  const categorical = [...cols.categorical, ...cols.temporal];
  const type = state.chartType;
  const role = (label: string, options: string[], selected: string[], multiple: boolean, onChange: (next: string[]) => void, need?: string) => (
    <RoleSlot label={label} need={need} options={options} selected={selected} multiple={multiple}
      optional={need === 'facultatif' || need === 'vide = comptage'} capabilities={capabilities} onChange={onChange} />
  );

  return (
    <>
      <div className="os-role">
        <h3>Type</h3>
        <div className="os-chart-types" role="radiogroup" aria-label="Type de graphique">
          {CHART_TYPES.map(chart => (
            <button
              key={chart.key}
              type="button"
              role="radio"
              aria-checked={type === chart.key}
              className="os-chart-type ui-focusable"
              title={`${chart.label}: ${chart.desc}`}
              onClick={() => onState({ chartType: chart.key as ChartType })}
            >
              <StatGlyph name={CHART_LOOK[chart.key].glyph} />
              {CHART_LOOK[chart.key].short}
            </button>
          ))}
        </div>
      </div>

      {type === 'pie' && (
        <>
          {role('Étiquettes', all, one(state.xCol), false, next => onState({ xCol: next[0] ?? '' }), '1 variable')}
          {role('Valeurs', numeric, state.yCols.slice(0, 1), false, next => onState({ yCols: next }), 'vide = comptage')}
        </>
      )}

      {type && UNIVARIATE.has(type) &&
        role('Variables', numeric, state.yCols, true, next => onState({ yCols: next }), '1 ou plus')}

      {type && type !== 'pie' && !UNIVARIATE.has(type) && (
        <>
          {role('Axe X', type === 'scatter' ? numeric : all, one(state.xCol), false, next => onState({ xCol: next[0] ?? '' }), '1 variable')}
          {role('Axe Y', numeric, state.yCols, true, next => onState({ yCols: next }), '1 ou plus')}
          {type === 'bubble' && role('Taille des bulles', numeric, one(state.sizeCol), false, next => onState({ sizeCol: next[0] ?? '' }), '1 numérique')}
          {['bar', 'stacked_bar', 'line'].includes(type) &&
            role('Grouper par', categorical, one(state.groupCol), false, next => onState({ groupCol: next[0] ?? '' }), 'facultatif')}
          {['scatter', 'bubble', 'bar', 'line'].includes(type) &&
            role('Couleur', all, one(state.colorCol), false, next => onState({ colorCol: next[0] ?? '' }), 'facultatif')}
        </>
      )}

      {type && type !== 'scatter' && !UNIVARIATE.has(type) && (type !== 'pie' || state.yCols.length > 0) && (
        <div className="os-role">
          <h3>Agrégation</h3>
          <select className="ui-select ui-focusable w-full" value={options.aggregation} onChange={e => onOptions({ aggregation: e.target.value })} aria-label="Agrégation">
            {AGGREGATIONS.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}
          </select>
        </div>
      )}

      {type && type !== 'scatter' && !UNIVARIATE.has(type) && cols.temporal.includes(state.xCol) && (
        <Segmented label="Granularité" value={options.timeGranularity}
          items={[{ id: 'auto', label: 'Auto' }, { id: 'day', label: 'Jour' }, { id: 'month', label: 'Mois' }, { id: 'year', label: 'Année' }] as const}
          onChange={v => onOptions({ timeGranularity: v })} />
      )}

      {type && ['line', 'bar', 'scatter', 'bubble', 'area'].includes(type) && (
        <Segmented label="Échelle Y" value={options.logScale ? 'log' : 'lin'}
          items={[{ id: 'lin', label: 'Linéaire' }, { id: 'log', label: 'Logarithmique' }] as const}
          onChange={v => onOptions({ logScale: v === 'log' })} />
      )}

      {type && (
        <div className="os-role">
          <h3>Titre<span>facultatif</span></h3>
          <input className="ui-input ui-focusable w-full" value={options.chartTitle} placeholder="Automatique"
            onChange={e => onOptions({ chartTitle: e.target.value })} aria-label="Titre du graphique" />
        </div>
      )}
    </>
  );
}
