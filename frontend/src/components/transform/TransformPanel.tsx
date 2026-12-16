import { useMemo, useState } from 'react';
import {
  useGetTransformRecommendationsQuery,
  useGetTransformCatalogQuery,
  usePreviewTransformMutation,
  useApplyTransformsMutation,
  useGetDatasetQuery,
} from '../../store/api';
import type { TransformRecommendation, TransformPreview } from '../../types';
import { CheckCircle2, Eye, EyeOff, Play, Plus } from 'lucide-react';
import { PreviewCard, AppliedLogsView } from './TransformSubComponents';

interface Props {
  datasetId: string;
  onTransformApplied?: () => void;
}

const GROUPES: Record<string, string> = {
  distribution: 'Valeurs très déséquilibrées',
  outliers: 'Valeurs extrêmes',
  scale: 'Échelles très différentes',
  correlation: 'Variables qui se répètent',
  timeseries: 'Séries dans le temps',
};

const NIVEAU: Record<TransformRecommendation['severity'], { label: string; tone: string }> = {
  high: { label: 'À traiter', tone: 'var(--ui-danger)' },
  medium: { label: 'À surveiller', tone: 'var(--ui-warning)' },
  low: { label: 'Facultatif', tone: 'var(--ui-info)' },
};

type Choix = Record<string, string>; // colonne → transformation retenue

/**
 * Transformer une variable : OpenStats repère les variables qui gagneraient à
 * être transformées et propose une transformation. On coche, on regarde
 * l'aperçu si on veut, puis on applique le tout en une fois.
 */
export default function TransformPanel({ datasetId, onTransformApplied }: Props) {
  const { data: recsData, refetch: refetchRecs, isLoading } = useGetTransformRecommendationsQuery(datasetId);
  const { data: catalogData } = useGetTransformCatalogQuery(datasetId);
  const { data: datasetInfo } = useGetDatasetQuery(datasetId);
  const [previewTransform, { isLoading: apercuEnCours }] = usePreviewTransformMutation();
  const [applyTransforms, { isLoading: isApplying }] = useApplyTransformsMutation();

  const [retenus, setRetenus] = useState<Choix>({});
  const [proposes, setProposes] = useState<Choix>({});
  const [apercu, setApercu] = useState<{ cle: string; data: TransformPreview } | null>(null);
  const [journal, setJournal] = useState<unknown[] | null>(null);
  const [libre, setLibre] = useState(false);
  const [libreCol, setLibreCol] = useState('');
  const [libreT, setLibreT] = useState('');

  const recommandations = recsData?.recommendations ?? [];
  const catalogue = catalogData?.transforms ?? [];
  const colonnes = datasetInfo?.profile?.dtypes ? Object.keys(datasetInfo.profile.dtypes) : [];
  const nomT = (k: string) => catalogue.find(c => c.key === k)?.label ?? k;

  const groupes = useMemo(() => {
    const g: Record<string, TransformRecommendation[]> = {};
    for (const r of recommandations) (g[r.category] ??= []).push(r);
    return Object.entries(g);
  }, [recommandations]);

  const voir = async (cle: string, column: string, transform: string) => {
    if (apercu?.cle === cle) { setApercu(null); return; }
    try {
      const data = await previewTransform({ id: datasetId, column, transform }).unwrap();
      setApercu({ cle, data });
    } catch {
      setApercu(null);
    }
  };

  const basculer = (column: string, transform: string) =>
    setRetenus(prev => {
      const next = { ...prev };
      if (next[column] === transform) delete next[column];
      else next[column] = transform;
      return next;
    });

  const appliquer = async () => {
    const transforms = Object.entries(retenus).map(([column, transform]) => ({ column, transform }));
    if (transforms.length === 0) return;
    try {
      const result = await applyTransforms({ id: datasetId, transforms, inplace: true }).unwrap();
      setJournal(result.logs);
      setRetenus({});
      setApercu(null);
      refetchRecs();
      onTransformApplied?.();
    } catch (err) {
      console.error(err);
    }
  };

  const nbRetenus = Object.keys(retenus).length;

  return (
    <div className="os-tf">
      <p className="os-tf-intro">
        OpenStats repère les variables qui gagneraient à être transformées avant une analyse.
        Cochez celles à corriger : la version d’origine reste disponible dans l’historique.
      </p>

      {journal && <AppliedLogsView logs={journal} onClose={() => setJournal(null)} />}

      {isLoading ? null : recommandations.length === 0 ? (
        <div className="os-tf-vide">
          <CheckCircle2 aria-hidden="true" />
          <p>Aucune variable n’a besoin d’être transformée.</p>
        </div>
      ) : (
        groupes.map(([categorie, recs]) => (
          <section key={categorie} className="os-tf-groupe">
            <h3 className="os-tf-titre">
              {GROUPES[categorie] ?? categorie} <span className="ui-num">{recs.length}</span>
            </h3>
            <ul className="os-tf-liste">
              {recs.map(rec => {
                const cle = `${rec.column}::${rec.issue}`;
                const choisi = proposes[cle] ?? rec.suggested_transforms[0];
                const coche = retenus[rec.column] === choisi;
                const niveau = NIVEAU[rec.severity];
                return (
                  <li key={cle} className={`os-tf-ligne${coche ? ' is-coche' : ''}`}>
                    <div className="os-tf-rangee">
                      <input
                        type="checkbox"
                        className="os-tf-case"
                        checked={coche}
                        onChange={() => basculer(rec.column, choisi)}
                        aria-label={`Transformer ${rec.column}`}
                      />
                      <div className="os-tf-quoi">
                        <span className="os-tf-col ui-mono">{rec.column}</span>
                        <span className="os-tf-pb">
                          <span className="os-tf-point" style={{ background: niveau.tone }} aria-hidden="true" />
                          {rec.issue_label} · {niveau.label}
                        </span>
                        <span className="os-tf-detail ui-num" title={rec.note}>{rec.detail}</span>
                      </div>
                      <select
                        className="ui-select os-tf-choix"
                        value={choisi}
                        aria-label={`Transformation pour ${rec.column}`}
                        onChange={e => {
                          const t = e.target.value;
                          setProposes(p => ({ ...p, [cle]: t }));
                          if (retenus[rec.column]) setRetenus(r => ({ ...r, [rec.column]: t }));
                          if (apercu?.cle === cle) setApercu(null);
                        }}
                      >
                        {rec.suggested_transforms.map((t, i) => (
                          <option key={t} value={t}>{nomT(t)}{i === 0 ? ' (conseillé)' : ''}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="ui-btn ui-btn-ghost ui-focusable"
                        onClick={() => voir(cle, rec.column, choisi)}
                        disabled={apercuEnCours}
                        aria-expanded={apercu?.cle === cle}
                      >
                        {apercu?.cle === cle ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                        Aperçu
                      </button>
                    </div>
                    {apercu?.cle === cle && (
                      <div className="os-tf-apercu">
                        <PreviewCard preview={apercu.data} catalog={catalogue} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <section className="os-tf-groupe">
        {!libre ? (
          <button type="button" className="os-tf-lien ui-focusable" onClick={() => setLibre(true)}>
            <Plus aria-hidden="true" /> Transformer une autre variable
          </button>
        ) : (
          <div className="os-tf-libre">
            <select className="ui-select" value={libreCol} onChange={e => setLibreCol(e.target.value)} aria-label="Variable">
              <option value="">Variable…</option>
              {colonnes.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="ui-select" value={libreT} onChange={e => setLibreT(e.target.value)} aria-label="Transformation">
              <option value="">Transformation…</option>
              {catalogue.map(c => <option key={c.key} value={c.key} title={c.description}>{c.label}</option>)}
            </select>
            <button
              type="button"
              className="ui-btn ui-btn-ghost ui-focusable"
              disabled={!libreCol || !libreT}
              onClick={() => voir(`libre::${libreCol}`, libreCol, libreT)}
            >
              <Eye aria-hidden="true" /> Aperçu
            </button>
            <button
              type="button"
              className="ui-btn ui-focusable"
              disabled={!libreCol || !libreT}
              onClick={() => { setRetenus(r => ({ ...r, [libreCol]: libreT })); }}
            >
              Ajouter
            </button>
            {apercu?.cle === `libre::${libreCol}` && (
              <div className="os-tf-apercu" style={{ gridColumn: '1 / -1' }}>
                <PreviewCard preview={apercu.data} catalog={catalogue} />
              </div>
            )}
          </div>
        )}
      </section>

      {nbRetenus > 0 && (
        <div className="os-tf-barre" role="region" aria-label="Transformations à appliquer">
          <span>
            {nbRetenus} variable{nbRetenus > 1 ? 's' : ''} à transformer :{' '}
            <span className="ui-t-muted">
              {Object.entries(retenus).map(([c, t]) => `${c} (${nomT(t)})`).join(', ')}
            </span>
          </span>
          <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={() => setRetenus({})}>
            Tout décocher
          </button>
          <button type="button" className="ui-btn ui-btn-primary ui-focusable" onClick={appliquer} disabled={isApplying}>
            <Play aria-hidden="true" /> Appliquer
          </button>
        </div>
      )}
    </div>
  );
}
