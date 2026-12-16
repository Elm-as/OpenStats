import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Eraser, History, ListTree, Sigma, Table2, Upload } from 'lucide-react';
import { useGetDatasetQuery } from '../store/api';
import { useWorkspace } from '../components/shell/useWorkspace';
import ModuleFrame, { type ModuleTab } from '../components/shell/ModuleFrame';
import DataTableView from '../components/dataset/DataTableView';
import SpreadsheetSkeleton from '../components/dataset/SpreadsheetSkeleton';
import DataProfile from '../components/dataset/DataProfile';
import HistoryPanel from '../components/dataset/HistoryPanel';
import CleanTools from '../components/transform/CleanTools';
import ComputedVariableDialog from '../components/transform/ComputedVariableDialog';
import { ErrorState, SkeletonTable } from '../components/ui';
import ImportPage from './ImportPage';
import NextSteps from '../components/dataset/NextSteps';

const TAB_KEYS = ['tableur', 'dictionnaire', 'nettoyer', 'historique'] as const;
type DataTab = (typeof TAB_KEYS)[number];

const TABS: readonly ModuleTab[] = [
  { key: 'tableur', label: 'Tableur', icon: <Table2 aria-hidden="true" />, to: '/' },
  { key: 'dictionnaire', label: 'Dictionnaire', icon: <ListTree aria-hidden="true" />, to: '/data/dictionnaire' },
  { key: 'nettoyer', label: 'Nettoyer', icon: <Eraser aria-hidden="true" />, to: '/data/nettoyer' },
  { key: 'historique', label: 'Historique', icon: <History aria-hidden="true" />, to: '/data/historique' },
];

/**
 * Module Données : tout ce qui concerne le jeu actif, au même endroit.
 * Sans jeu de données, l'application s'ouvre sur l'import.
 */
export default function DataPage() {
  const { tab: rawTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { datasets, active, isLoading, selectDataset } = useWorkspace();
  const [computeOpen, setComputeOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const justImported = searchParams.get('nouveau') === '1';
  const closeNextSteps = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('nouveau');
    setSearchParams(next, { replace: true });
  };

  const tab: DataTab | null = rawTab === undefined ? 'tableur'
    : (TAB_KEYS as readonly string[]).includes(rawTab) ? rawTab as DataTab : null;
  if (!tab) return <Navigate to="/" replace />;

  if (!isLoading && !active) return <ImportPage />;

  const actions = (
    <>
      <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={() => setComputeOpen(true)} disabled={!active}>
        <Sigma className="w-3.5 h-3.5" aria-hidden="true" />
        Variable calculée
      </button>
      <Link to="/import" className="ui-btn ui-focusable">
        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
        Importer
      </Link>
    </>
  );

  return (
    <ModuleFrame
      title="Données"
      tabs={TABS}
      activeTab={tab}
      actions={actions}
      layout={tab === 'tableur' ? 'fill' : 'scroll'}
    >
      {!active ? (
        tab === 'tableur' ? <SpreadsheetSkeleton /> : <SkeletonTable rows={8} columns={6} />
      ) : (
        <>
          {tab === 'tableur' && (
            <DataTableView datasets={datasets} active={active} isLoading={isLoading} onSelectDataset={selectDataset} />
          )}
          {justImported && tab !== 'tableur' && <NextSteps datasetId={active.id} onClose={closeNextSteps} />}
          {tab === 'dictionnaire' && <DictionaryTab datasetId={active.id} />}
          {tab === 'nettoyer' && <CleanTools datasetId={active.id} onDone={() => navigate('/data/dictionnaire')} />}
          {tab === 'historique' && <HistoryPanel datasetId={active.id} />}
          {computeOpen && (
            <ComputedVariableDialog datasetId={active.id} onClose={() => setComputeOpen(false)} />
          )}
        </>
      )}
    </ModuleFrame>
  );
}

function DictionaryTab({ datasetId }: { datasetId: string }) {
  const { data, isLoading, error, refetch } = useGetDatasetQuery(datasetId);
  if (isLoading && !data) return <SkeletonTable rows={8} columns={6} />;
  if (error && !data) {
    return <ErrorState title="Impossible de charger le dictionnaire" error={error} onRetry={() => refetch()} />;
  }
  if (!data) return null;
  return <DataProfile profile={data.profile} datasetId={datasetId} />;
}
