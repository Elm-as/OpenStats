import { useCallback, useState } from 'react';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { Upload, FileSpreadsheet, Loader2, Database, ArrowRight } from 'lucide-react';
import { useListDatasetsQuery, useUploadDatasetMutation } from '../../store/api';
import { useAppDispatch } from '../../hooks';
import { setCurrentDataset } from '../../store/slices/datasetSlice';
import { extractErrorMessage } from '../ui/errorMessage';
import { ErrorState, SuccessState } from '../ui';
import { getApiOrigin } from '../../lib/apiBase';
import { SAAS_MODE } from '../../lib/saas';
import { useGetEspaceQuery } from '../../store/endpoints/compteEndpoints';

interface Props {
  onUploaded: (datasetId: string) => void;
}

const ACCEPTED_FORMATS = ['CSV', 'XLSX', 'XLS', 'JSON', 'JSONL', 'Parquet'] as const;

function resolveUploadErrorMessage(err: unknown): string {
  const obj = err as { status?: string | number; data?: { error?: string }; error?: string } | undefined;
  if (obj?.status === 'FETCH_ERROR') {
    const endpoint = getApiOrigin() || 'proxy /api';
    return `Serveur backend local injoignable (${endpoint}). Vérifiez que le moteur Python est démarré.`;
  }
  if (obj?.status === 'TIMEOUT_ERROR') {
    return 'Délai dépassé lors de l’envoi du fichier au serveur d’analyse.';
  }
  return extractErrorMessage(err, 'Échec de l’importation. Vérifiez le format ou la disponibilité du backend.');
}

function resolveRejectionMessage(rejections: FileRejection[], maxMo: number, formule?: string): string {
  const firstError = rejections[0]?.errors?.[0];
  if (!firstError) return 'Fichier refusé avant l’envoi.';
  if (firstError.code === 'file-too-large') {
    return formule
      ? `Fichier trop lourd : la formule ${formule} accepte des fichiers jusqu’à ${maxMo} Mo. Passez à une formule supérieure pour importer celui-ci.`
      : `Fichier trop volumineux (limite maximale : ${maxMo} Mo).`;
  }
  if (firstError.code === 'too-many-files') return 'Veuillez importer un seul fichier à la fois.';
  if (firstError.code === 'file-invalid-type') {
    return 'Extension non prise en charge. Formats acceptés : CSV, XLSX, XLS, JSON, JSONL, Parquet.';
  }
  return firstError.message;
}

/**
 * Zone d'importation locale avec prise en charge multi-formats et accès rapide
 * aux jeux d'exemple / sessions déjà chargées.
 */
export default function FileUpload({ onUploaded }: Props) {
  const [uploadDataset, { isLoading, error }] = useUploadDatasetMutation();
  const { data: sessionData } = useListDatasetsQuery();
  const dispatch = useAppDispatch();
  const [uploadErrorMessage, setUploadErrorMessage] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  // En ligne, la taille maximale dépend de la formule ; sur le bureau, 200 Mo.
  const { data: espace } = useGetEspaceQuery(undefined, { skip: !SAAS_MODE });
  const maxMo = espace?.formule.fichier_max_mo ?? 200;
  const formule = SAAS_MODE ? espace?.formule.nom : undefined;

  const quickDatasets = (sessionData?.datasets ?? []).slice(0, 6);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', file.name);
    setUploadErrorMessage(null);
    setUploadSuccess(false);

    try {
      const result = await uploadDataset(formData).unwrap();
      dispatch(setCurrentDataset(result.dataset_id));
      setUploadSuccess(true);
      setTimeout(() => onUploaded(result.dataset_id), 600);
    } catch (err: unknown) {
      setUploadErrorMessage(resolveUploadErrorMessage(err));
    }
  }, [uploadDataset, dispatch, onUploaded]);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    setUploadSuccess(false);
    setUploadErrorMessage(resolveRejectionMessage(rejections, maxMo, formule));
  }, [maxMo, formule]);

  const handleOpenSample = (datasetId: string) => {
    dispatch(setCurrentDataset(datasetId));
    onUploaded(datasetId);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      'text/csv': ['.csv'],
      'text/plain': ['.csv'],
      'application/csv': ['.csv'],
      'application/vnd.ms-excel': ['.xls', '.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/json': ['.json', '.jsonl'],
      'application/vnd.apache.parquet': ['.parquet'],
      'application/octet-stream': ['.parquet', '.csv', '.xlsx'],
    },
    maxFiles: 1,
    maxSize: maxMo * 1024 * 1024,
  });

  return (
    <div className="space-y-5 animate-fade-in max-w-3xl mx-auto py-2">
      <div className="space-y-1">
        <h2 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-lg)' }}>
          Ouvrir un jeu de données
        </h2>
        <p style={{ fontSize: 'var(--ui-fs-sm)', color: 'var(--ui-text-muted)' }}>
          Traitement 100 % local avec détection automatique de l’encodage, des délimiteurs et des échelles statistiques.
        </p>
      </div>

      <div
        {...getRootProps()}
        className={`ui-panel ui-focusable cursor-pointer transition-colors px-8 py-10 text-center border border-dashed ${
          isLoading ? 'opacity-60 pointer-events-none' : ''
        }`}
        style={{
          background: isDragActive ? 'var(--ui-accent-soft)' : 'var(--ui-bg-panel)',
          borderColor: uploadSuccess
            ? 'var(--ui-success)'
            : isDragActive
              ? 'var(--ui-accent)'
              : 'var(--ui-border-strong)',
        }}
      >
        <input {...getInputProps()} />

        {isLoading ? (
          <div className="space-y-2 py-2">
            <Loader2 className="w-6 h-6 mx-auto animate-spin ui-t-accent" />
            <p className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-base)' }}>
              Ingestion et profilage en cours…
            </p>
            <p style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-muted)' }}>
              Conversion Parquet locale et détection des échelles
            </p>
          </div>
        ) : uploadSuccess ? (
          <div className="max-w-md mx-auto text-left">
            <SuccessState
              compact
              title="Jeu de données importé"
              description="Ouverture du poste de typage et de profilage…"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <Upload
              className="w-6 h-6 mx-auto"
              style={{ color: isDragActive ? 'var(--ui-accent)' : 'var(--ui-text-muted)' }}
            />
            <div className="space-y-1">
              <p className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-base)' }}>
                {isDragActive ? 'Relâchez le fichier ici' : 'Glissez un fichier ici ou cliquez pour parcourir'}
              </p>
              <p
                className="inline-flex items-center justify-center gap-1.5"
                style={{ fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-muted)' }}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 ui-t-faint" />
                <span>Jusqu’à {maxMo} Mo{formule ? ` (formule ${formule})` : ''} · sélection multi-feuilles Excel</span>
              </p>
            </div>
            <p className="ui-mono" style={{ color: 'var(--ui-text-faint)' }}>
              {ACCEPTED_FORMATS.join(' · ')}
            </p>
          </div>
        )}
      </div>

      {(error || uploadErrorMessage) && (
        <ErrorState
          compact
          title="Importation impossible"
          description={uploadErrorMessage || resolveUploadErrorMessage(error)}
          onRetry={() => setUploadErrorMessage(null)}
          retryLabel="Effacer l'alerte"
        />
      )}

      {quickDatasets.length > 0 && (
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="ui-label">Jeux d’exemple et sessions locales</span>
            <span className="ui-mono ui-num" style={{ color: 'var(--ui-text-faint)' }}>
              {quickDatasets.length} disponible{quickDatasets.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {quickDatasets.map(ds => (
              <button
                key={ds.id}
                type="button"
                onClick={() => handleOpenSample(ds.id)}
                className="ui-panel ui-focusable p-3 text-left flex items-center justify-between gap-2 transition-colors hover:bg-[var(--ui-bg-hover)]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Database className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ui-accent)' }} />
                    <span
                      className="ui-mono font-medium truncate"
                      style={{ color: 'var(--ui-text)' }}
                      title={ds.name}
                    >
                      {ds.name}
                    </span>
                  </div>
                  <p className="ui-mono ui-num mt-1" style={{ color: 'var(--ui-text-muted)' }}>
                    {ds.shape.rows.toLocaleString('fr-FR')} × {ds.shape.columns}
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 ui-t-faint" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
