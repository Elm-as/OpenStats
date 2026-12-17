import type { StationarityResult } from '../../store/api';
import { StatusDot } from '../ui';

export function StationarityBadge(props: {
  summary: string;
  orders: Record<
    string,
    { order: number; is_stationary: boolean; adf_p: number | null; kpss_p: number | null }
  >;
  cointegrationLikely: boolean;
  configCol?: string;
}) {
  const entries = Object.entries(props.orders);

  const metaMap: Record<string, { tone: 'success' | 'info' | 'warning'; title: string; rec: string }> = {
    all_stationary: {
      tone: 'success',
      title: 'Séries stationnaires I(0)',
      rec: 'VAR en niveaux ou ARIMA d = 0.',
    },
    all_nonstationary: {
      tone: props.cointegrationLikely ? 'info' : 'warning',
      title: props.cointegrationLikely
        ? `${entries.length} séries I(1), cointégration probable`
        : 'Séries non-stationnaires I(1)',
      rec: props.cointegrationLikely ? 'VECM recommandé.' : 'ARIMA d = 1 ou VAR en différences.',
    },
    mixed: {
      tone: 'info',
      title: 'Stationnarité mixte I(0) / I(1)',
      rec: 'ARDL recommandé.',
    },
  };

  const meta = metaMap[props.summary] ?? metaMap.all_nonstationary;
  const focusCol = props.configCol && props.orders[props.configCol];

  return (
    <div
      className="rounded-[var(--ui-radius-sm)] overflow-hidden"
      style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
    >
      <div
        className="px-3 py-2 flex items-center justify-between gap-2 flex-wrap"
        style={{ borderBottom: entries.length > 0 ? '1px solid var(--ui-border)' : undefined }}
      >
        <StatusDot tone={meta.tone} label={meta.title} />
        <span style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-muted)' }}>
          {meta.rec}
        </span>
      </div>

      {entries.length > 0 && (
        <div className="overflow-x-auto ui-scroll">
          <table className="ui-table w-full">
            <thead>
              <tr>
                <th>Variable</th>
                <th>Ordre d’intégration</th>
                <th className="ui-th-num">p (ADF)</th>
              </tr>
            </thead>
            <tbody>
              {entries.slice(0, 8).map(([col, info]) => {
                const isFocus = col === props.configCol;
                const tone = info.order === 0 ? 'success' : info.order === 1 ? 'warning' : 'danger';
                return (
                  <tr
                    key={col}
                    style={isFocus ? { background: 'var(--ui-bg-col-selected)' } : undefined}
                  >
                    <td className="ui-mono" style={{ color: isFocus ? 'var(--ui-text)' : 'var(--ui-text-secondary)' }}>
                      {col}
                    </td>
                    <td>
                      <StatusDot tone={tone} label={`I(${info.order})`} />
                    </td>
                    <td className="ui-td-num">
                      {info.adf_p !== null ? (info.adf_p < 0.001 ? '< 0.001' : info.adf_p.toFixed(3)) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {focusCol && (
        <p
          className="px-3 py-2 ui-num"
          style={{
            borderTop: '1px solid var(--ui-border)',
            fontSize: 'var(--ui-fs-xs)',
            color: focusCol.order > 0 ? 'var(--ui-warning)' : 'var(--ui-success)',
          }}
        >
          <strong className="ui-mono">{props.configCol}</strong> :{' '}
          {focusCol.order === 0
            ? 'stationnaire (d = 0).'
            : `non-stationnaire I(${focusCol.order}): ${focusCol.order} différenciation(s) recommandée(s).`}
        </p>
      )}
    </div>
  );
}

function TestResultRow(props: {
  name: string;
  data: any;
  h0: string;
  nObs: number;
}) {
  const fmtVal = (v: number | undefined) => (v !== undefined ? v.toFixed(4) : '—');
  const { name, data, h0, nObs } = props;
  if (!data || data.error) {
    return (
      <tr>
        <td className="font-semibold">{name}</td>
        <td colSpan={5} className="ui-t-danger">{data?.error ?? 'Erreur inconnue'}</td>
      </tr>
    );
  }
  return (
    <tr>
      <td>
        <div className="font-medium ui-t">{name}</div>
        <div className="ui-t-faint" style={{ fontSize: 'var(--ui-fs-xs)' }}>H₀ : {h0}</div>
      </td>
      <td className="ui-td-num font-semibold">{fmtVal(data.statistic)}</td>
      <td
        className="ui-td-num font-semibold"
        style={{ color: data.is_stationary ? 'var(--ui-success)' : 'var(--ui-warning)' }}
      >
        {data.p_value < 0.0001 ? '< 0.0001' : fmtVal(data.p_value)}
      </td>
      <td className="ui-td-num">{data.lags_used ?? '—'}</td>
      <td className="ui-td-num">{data.n_obs ?? nObs}</td>
      <td>
        <StatusDot tone={data.is_stationary ? 'success' : 'warning'} label={data.interpretation} />
      </td>
    </tr>
  );
}

export function StationarityResults({ result }: { result: StationarityResult }) {
  return (
    <div className="space-y-3">
      <section className="ui-panel overflow-hidden">
        <header className="ui-panel-header">
          <span className="flex items-center gap-2.5" style={{ color: 'var(--ui-text)' }}>
            <StatusDot
              tone={result.is_stationary ? 'success' : 'warning'}
              label={result.is_stationary ? 'Stationnaire' : 'Non-stationnaire'}
            />
            <span className="ui-mono">{result.column}</span>
          </span>
          <span className="ui-mono ui-num ui-t-muted">{result.n_obs.toLocaleString('fr-FR')} obs.</span>
        </header>

        <div className="overflow-x-auto ui-scroll">
          <table className="ui-table w-full">
            <thead>
              <tr>
                <th>Test</th>
                <th className="ui-th-num">Statistique</th>
                <th className="ui-th-num">p-value</th>
                <th className="ui-th-num">Lags</th>
                <th className="ui-th-num">n</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              <TestResultRow
                name="ADF (Augmented Dickey-Fuller)"
                data={result.adf}
                h0="Racine unitaire (non-stationnaire)"
                nObs={result.n_obs}
              />
              <TestResultRow
                name="KPSS (Kwiatkowski-Phillips-Schmidt-Shin)"
                data={result.kpss}
                h0="Série stationnaire"
                nObs={result.n_obs}
              />
            </tbody>
          </table>
        </div>

        <div
          className="px-3 py-2.5 ui-t-secondary"
          style={{ borderTop: '1px solid var(--ui-border)', fontSize: 'var(--ui-fs-xs)', lineHeight: 1.55 }}
        >
          {result.conclusion}
        </div>
      </section>
    </div>
  );
}
