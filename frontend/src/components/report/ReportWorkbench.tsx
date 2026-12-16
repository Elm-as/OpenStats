import { useState } from 'react';
import { AlertTriangle, FileDown, FileText, Globe, Loader2, RefreshCw, X } from 'lucide-react';
import { Field, Input } from '../ui';
import {
  useDownloadReportMutation,
  useGetReportPreviewQuery,
  useListReportFiguresQuery,
  useRemoveReportFigureMutation,
  type ReportFormat,
} from '../../store/endpoints/reportEndpoints';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';

interface Props {
  datasetId: string;
  datasetName: string;
}

const FORMATS: { key: ReportFormat; label: string; hint: string; icon: typeof FileText }[] = [
  { key: 'pdf', label: 'PDF', hint: 'Prêt à diffuser, mise en page A4', icon: FileDown },
  { key: 'docx', label: 'Word', hint: 'Modifiable, styles Word natifs', icon: FileText },
  { key: 'html', label: 'HTML', hint: 'Une seule page, figures intégrées', icon: Globe },
];

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Module Rapport : le document tel qu'il sera exporté, à droite ; à gauche,
 * son titre, ce qu'il contient et l'export. Le rapport suit les analyses
 * réellement lancées sur le jeu actif.
 */
export default function ReportWorkbench({ datasetId, datasetName }: Props) {
  const [draftTitle, setDraftTitle] = useState('');
  const [title, setTitle] = useState('');
  const preview = useGetReportPreviewQuery({ id: datasetId, title: title || undefined }, { refetchOnMountOrArgChange: true });
  const { data: figureData } = useListReportFiguresQuery(datasetId);
  const [removeFigure] = useRemoveReportFigureMutation();
  const [download, { isLoading: isDownloading, originalArgs }] = useDownloadReportMutation();
  const [error, setError] = useState<string | null>(null);

  const figures = figureData?.figures ?? [];
  const sections = preview.data?.sections ?? [];
  const applyTitle = () => setTitle(draftTitle.trim());

  const exportAs = async (format: ReportFormat) => {
    setError(null);
    try {
      const blob = await download({ id: datasetId, format, title: title || undefined }).unwrap();
      const stem = datasetName.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_') || 'rapport';
      saveBlob(blob, `rapport_${stem}.${format}`);
    } catch (err: any) {
      setError(err?.data?.error || 'L’export du rapport a échoué.');
    }
  };

  return (
    <div className="os-ws-body os-report">
      <aside className="os-ws-settings" aria-label="Réglages du rapport">
        <div className="os-ws-settings-scroll">
          <Field label="Titre" hint="Laissez vide pour le titre par défaut.">
            {ids => (
              <Input
                {...ids}
                value={draftTitle}
                placeholder={preview.data?.title || 'Rapport d’analyse'}
                onChange={e => setDraftTitle(e.target.value)}
                onBlur={applyTitle}
                onKeyDown={e => { if (e.key === 'Enter') applyTitle(); }}
              />
            )}
          </Field>

          <section className="os-role">
            <h3>Contenu <span>{sections.length ? `${sections.length} parties` : ''}</span></h3>
            <ol className="os-report-toc">
              {sections.map((s, i) => (
                <li key={s}><span>{s === 'Annexe' ? 'A' : i + 1}</span>{s}</li>
              ))}
            </ol>
            <p className="os-report-hint">Chaque analyse lancée sur ce jeu ajoute sa partie.</p>
          </section>

          <section className="os-role">
            <h3>Graphiques joints <span>{figures.length || ''}</span></h3>
            {figures.length === 0 ? (
              <p className="os-report-hint">Aucun. Dans Analyser › Décrire › Constructeur de graphiques, utilisez « Ajouter au rapport ».</p>
            ) : (
              <ul className="os-report-figs">
                {figures.map(f => (
                  <li key={f.id}>
                    <span title={f.caption}>{f.caption}</span>
                    <button
                      type="button"
                      className="ui-btn-icon ui-focusable"
                      aria-label={`Retirer « ${f.caption} » du rapport`}
                      onClick={() => removeFigure({ id: datasetId, figureId: f.id })}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="os-report-export" role="group" aria-label="Exporter le rapport">
          {error && <p className="os-chart-error" role="alert"><AlertTriangle aria-hidden="true" />{error}</p>}
          {FORMATS.map(({ key, label, hint, icon: Icon }) => {
            const busy = isDownloading && originalArgs?.format === key;
            return (
              <button
                key={key}
                type="button"
                className={`ui-btn ui-focusable ${key === 'pdf' ? 'ui-btn-primary' : ''}`}
                disabled={isDownloading || !preview.data}
                onClick={() => exportAs(key)}
                title={hint}
              >
                {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Icon aria-hidden="true" />}
                {label}
              </button>
            );
          })}
        </div>
        <PoigneeLargeur variable="--os-w-rapport" defaut={300} max={520} decalage={10} label="Régler la largeur des réglages du rapport" />
      </aside>

      <section className="os-ws-result os-report-preview" aria-label="Aperçu du rapport" aria-busy={preview.isFetching}>
        {preview.isError ? (
          <div className="os-ws-empty">
            <AlertTriangle className="os-ws-empty-glyph" aria-hidden="true" />
            <strong>L’aperçu n’a pas pu être produit</strong>
            <p>{(preview.error as any)?.data?.error || 'Vérifiez que le serveur d’analyse est lancé.'}</p>
            <button type="button" className="ui-btn ui-focusable" onClick={() => preview.refetch()}>
              <RefreshCw aria-hidden="true" />Réessayer
            </button>
          </div>
        ) : preview.data ? (
          <iframe title="Aperçu du rapport" srcDoc={preview.data.html} sandbox="" />
        ) : (
          <div className="os-ws-empty"><Loader2 className="os-ws-empty-glyph animate-spin" aria-hidden="true" /><strong>Rédaction du rapport…</strong></div>
        )}
        {preview.isFetching && preview.data && <Loader2 className="os-chart-busy animate-spin" aria-label="Mise à jour" />}
      </section>
    </div>
  );
}
