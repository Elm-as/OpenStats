import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import Layout from './components/Layout';
import { SAAS_MODE, isLoggedIn } from './lib/saas';

// Chargement différé des modules pour découper le bundle.
const DataPage = lazy(() => import('./pages/DataPage'));
const ImportPage = lazy(() => import('./pages/ImportPage'));
const AnalyzePage = lazy(() => import('./pages/AnalyzePage'));
const AutoPage = lazy(() => import('./pages/AutoPage'));
const AutoResultsPage = lazy(() => import('./pages/AutoResultsPage'));
const FlowPage = lazy(() => import('./pages/FlowPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ProjetsPage = lazy(() => import('./pages/ProjetsPage'));
const SharedCanvasPage = lazy(() => import('./pages/SharedCanvasPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const ConnexionPage = lazy(() => import('./pages/ConnexionPage'));

/** En ligne, l'espace de travail exige un compte ; ailleurs, rien ne change. */
function AccesCompte({ children }: { children: JSX.Element }) {
  const location = useLocation();
  if (SAAS_MODE && !isLoggedIn()) {
    return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
}

function PageLoader() {
  return (
    <div role="status" aria-live="polite" aria-label="Chargement du module" className="p-8 space-y-4">
      <div className="skeleton h-8 w-48 rounded-lg" />
      <div className="skeleton h-64 rounded-xl" />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/** Garde `?dataset=` et les autres paramètres lors d'une redirection. */
function KeepQuery({ to }: { to: string }) {
  const { search } = useLocation();
  const sep = to.includes('?') ? '&' : '?';
  return <Navigate to={search ? `${to}${sep}${search.slice(1)}` : to} replace />;
}

/** Anciennes adresses de l'analyseur, avant la refonte à cinq modules. */
function LegacyAnalyzer() {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  const dataset = params.get('dataset');
  const ds = dataset ? `dataset=${encodeURIComponent(dataset)}` : '';
  const target = tab === 'studio' ? '/analyze'
    : tab === 'prep' ? '/data/nettoyer'
    : tab === 'overview' || tab === 'insights' ? '/auto'
    : '/auto?profondeur=rigoureux';
  const sep = target.includes('?') ? '&' : '?';
  return <Navigate to={ds ? `${target}${sep}${ds}` : target} replace />;
}

function LegacyWorkflow() {
  const { datasetId, step } = useParams<{ datasetId?: string; step?: string }>();
  if (!datasetId) return <Navigate to="/import" replace />;
  const tab = step === 'clean' ? 'nettoyer' : 'dictionnaire';
  return <Navigate to={`/data/${tab}?dataset=${encodeURIComponent(datasetId)}`} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Lien public de partage d'un flux, hors du châssis */}
        <Route path="/share/:shareId" element={<SharedCanvasPage />} />

        {SAAS_MODE && <Route path="/connexion" element={<ConnexionPage />} />}

        <Route path="/" element={<AccesCompte><Layout /></AccesCompte>}>
          <Route index element={<DataPage />} />
          <Route path="data/:tab" element={<DataPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="projets" element={<ProjetsPage />} />
          <Route path="analyze" element={<AnalyzePage />} />
          <Route path="auto" element={<AutoPage />} />
          <Route path="auto/results" element={<AutoResultsPage />} />
          <Route path="flow" element={<FlowPage />} />
          <Route path="flow/gabarits" element={<FlowPage />} />
          <Route path="report" element={<ReportPage />} />
          <Route path="guide" element={<GuidePage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* Anciennes adresses */}
          <Route path="workflow" element={<LegacyWorkflow />} />
          <Route path="workflow/:datasetId" element={<LegacyWorkflow />} />
          <Route path="workflow/:datasetId/:step" element={<LegacyWorkflow />} />
          <Route path="analyzer" element={<LegacyAnalyzer />} />
          <Route path="analyzer/results" element={<KeepQuery to="/auto/results" />} />
          <Route path="explorer" element={<Navigate to="/" replace />} />
          <Route path="canvas" element={<KeepQuery to="/flow" />} />
          <Route path="marketplace" element={<KeepQuery to="/flow/gabarits" />} />
          <Route path="docs" element={<KeepQuery to="/guide" />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
