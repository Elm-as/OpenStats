import { SAAS_MODE, logout } from '../lib/saas';
import { useEffect, useState } from 'react';
import {
  Activity, Monitor, Sun, Moon, Rows3, Rows4, RotateCcw, RefreshCw, Sliders,
} from 'lucide-react';
import {
  useToast,
  SegmentedControl,
  StatusDot,
  SkeletonText,
  ErrorState,
  EmptyState,
  SuccessState,
} from '../components/ui';
import { getApiOrigin, getApiV1Base, getSessionToken } from '../lib/apiBase';
import ModuleFrame from '../components/shell/ModuleFrame';

interface HealthPayload {
  status: string;
  version?: string;
  bibliotheques_absentes?: string[];
}

type Theme = 'dark' | 'light';
type Density = 'compact' | 'comfortable';

function readInitialPreference<T extends string>(
  key: 'theme' | 'density',
  allowed: readonly T[],
  fallback: T,
): T {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset[key];
    if (attr && allowed.includes(attr as T)) return attr as T;
  }
  if (typeof window === 'undefined') return fallback;
  try {
    const val = localStorage.getItem(key) as T | null;
    return val && allowed.includes(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

const THEME_OPTIONS = [
  { value: 'dark' as const, label: 'Sombre graphite', icon: <Moon className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'light' as const, label: 'Clair papier', icon: <Sun className="w-3.5 h-3.5" aria-hidden="true" /> },
];

const DENSITY_OPTIONS = [
  { value: 'compact' as const, label: 'Compacte · 32 px', icon: <Rows4 className="w-3.5 h-3.5" aria-hidden="true" /> },
  { value: 'comfortable' as const, label: 'Confortable · 38 px', icon: <Rows3 className="w-3.5 h-3.5" aria-hidden="true" /> },
];

export default function SettingsPage() {
  const toast = useToast();
  const [theme, setTheme] = useState<Theme>(() =>
    readInitialPreference('theme', ['dark', 'light'], 'dark'),
  );
  const [density, setDensity] = useState<Density>(() =>
    readInitialPreference('density', ['compact', 'comfortable'], 'compact'),
  );
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const isElectron = typeof window !== 'undefined'
    && Boolean((window as unknown as { electronAPI?: { isDesktop?: boolean } }).electronAPI?.isDesktop);

  const fetchHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const origin = getApiOrigin();
      const token = getSessionToken();
      const res = await fetch(`${origin}/health`, {
        headers: token ? { 'X-Session-Token': token } : undefined,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as HealthPayload;
      setHealth(payload);
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : 'Moteur local inaccessible');
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  useEffect(() => {
    const syncFromDom = () => {
      const nextTheme = document.documentElement.dataset.theme;
      if (nextTheme === 'dark' || nextTheme === 'light') {
        setTheme(prev => (prev === nextTheme ? prev : nextTheme));
      }
      const nextDensity = document.documentElement.dataset.density;
      if (nextDensity === 'compact' || nextDensity === 'comfortable') {
        setDensity(prev => (prev === nextDensity ? prev : nextDensity));
      }
    };
    const onPreferences = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: Theme; density?: Density }>).detail;
      if (detail?.theme === 'dark' || detail?.theme === 'light') {
        setTheme(prev => (prev === detail.theme ? prev : detail.theme!));
      }
      if (detail?.density === 'compact' || detail?.density === 'comfortable') {
        setDensity(prev => (prev === detail.density ? prev : detail.density!));
      }
    };
    window.addEventListener('openstats:preferences', onPreferences);
    const observer = new MutationObserver(syncFromDom);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-density'],
    });
    return () => {
      window.removeEventListener('openstats:preferences', onPreferences);
      observer.disconnect();
    };
  }, []);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    setResetDone(false);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* ignoré */ }
    window.dispatchEvent(new CustomEvent('openstats:preferences', { detail: { theme: next } }));
  };

  const applyDensity = (next: Density) => {
    setDensity(next);
    setResetDone(false);
    document.documentElement.dataset.density = next;
    try { localStorage.setItem('density', next); } catch { /* ignoré */ }
    window.dispatchEvent(new CustomEvent('openstats:preferences', { detail: { density: next } }));
  };

  const handleResetPreferences = () => {
    try {
      localStorage.removeItem('theme');
      localStorage.removeItem('density');
      localStorage.removeItem('rail');
    } catch { /* ignoré */ }
    applyTheme('dark');
    applyDensity('compact');
    setResetDone(true);
    toast.success({
      title: 'Préférences réinitialisées',
      description: 'Thème sombre et densité compacte (32 px) rétablis.',
    });
  };

  const missingLibs = health?.bibliotheques_absentes ?? [];

  return (
    <ModuleFrame title="Réglages">
      <div className="flex flex-col space-y-4">
        {SAAS_MODE && (
          <section className="ui-panel p-4 flex items-center justify-between gap-3">
            <p className="ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>Vous êtes connecté à votre compte OpenStats en ligne.</p>
            <button type="button" onClick={logout} className="ui-btn ui-focusable">Se déconnecter</button>
          </section>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Apparence et ergonomie */}
          <section className="ui-panel p-4 space-y-4">
            <div
              className="flex items-center justify-between gap-2 pb-2.5"
              style={{ borderBottom: '1px solid var(--ui-border)' }}
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 ui-t-accent" aria-hidden="true" />
                <h2 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-base)' }}>
                  Apparence et densité d’interface
                </h2>
              </div>
              <button type="button" onClick={handleResetPreferences} className="ui-btn ui-focusable">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Réinitialiser
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-medium ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>Thème visuel</div>
                <div className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-xs)' }}>
                  Bascule instantanée (<kbd className="ui-mono">Ctrl+Shift+T</kbd>)
                </div>
              </div>
              <SegmentedControl
                value={theme}
                options={THEME_OPTIONS}
                onChange={applyTheme}
                ariaLabel="Sélectionner le thème visuel"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-medium ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>Densité des lignes</div>
                <div className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-xs)' }}>
                  Tableaux et panneaux (<kbd className="ui-mono">Ctrl+Shift+D</kbd>)
                </div>
              </div>
              <SegmentedControl
                value={density}
                options={DENSITY_OPTIONS}
                onChange={applyDensity}
                ariaLabel="Sélectionner la densité des lignes"
              />
            </div>

            {resetDone && (
              <SuccessState
                compact
                title="Préférences par défaut restaurées"
                description="Stockées localement sur ce poste (thème sombre, hauteur de ligne 32 px)."
              />
            )}
          </section>

          {/* Diagnostics Moteur Local */}
          <section className="ui-panel p-4 space-y-4">
            <div
              className="flex items-center justify-between gap-2 pb-2.5"
              style={{ borderBottom: '1px solid var(--ui-border)' }}
            >
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 ui-t-accent" aria-hidden="true" />
                <h2 className="font-semibold ui-t" style={{ fontSize: 'var(--ui-fs-base)' }}>
                  Moteur analytique et environnement
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                {!healthLoading && (
                  health && !healthError
                    ? <StatusDot tone="success" label="Opérationnel" />
                    : <StatusDot tone="danger" label="Hors ligne" />
                )}
                <button
                  type="button"
                  onClick={fetchHealth}
                  disabled={healthLoading}
                  className="ui-btn ui-focusable"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Tester le moteur
                </button>
              </div>
            </div>

            {healthLoading ? (
              <SkeletonText lines={3} />
            ) : healthError ? (
              <ErrorState
                compact
                title="Moteur local inaccessible"
                description={healthError}
                onRetry={fetchHealth}
              />
            ) : !health ? (
              <EmptyState
                compact
                title="Aucune donnée de diagnostic"
                description="Le serveur local n’a pas retourné d’état."
                action={
                  <button type="button" onClick={fetchHealth} className="ui-btn ui-focusable">
                    Vérifier
                  </button>
                }
              />
            ) : (
              <>
                <div className="space-y-2">
                  <DiagRow
                    label="Mode d’exécution"
                    value={isElectron ? 'Desktop Electron (autonome)' : 'Application Web locale'}
                    icon={Monitor}
                  />
                  <DiagRow label="API Backend" value={health.version ? `OpenStats v${health.version}` : health.status} mono />
                  <DiagRow label="Endpoint actif" value={getApiV1Base()} mono />
                </div>

                {missingLibs.length === 0 ? (
                  <SuccessState
                    compact
                    title="Dépendances scientifiques actives"
                    description="XGBoost, LightGBM, SHAP, Statsmodels et DuckDB sont disponibles."
                  />
                ) : (
                  <div className="pt-2 space-y-1.5" style={{ borderTop: '1px solid var(--ui-border)' }}>
                    <span className="ui-label block">Librairies optionnelles absentes</span>
                    <div className="flex flex-wrap gap-3">
                      {missingLibs.map((lib) => (
                        <StatusDot key={lib} tone="warning" label={lib} className="ui-mono" />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </ModuleFrame>
  );
}

function DiagRow(props: {
  label: string;
  value: string;
  mono?: boolean;
  icon?: typeof Monitor;
}) {
  const { label, value, mono = false, icon: Icon } = props;
  return (
    <div
      className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-[var(--ui-radius-sm)]"
      style={{ background: 'var(--ui-bg-sunken)', border: '1px solid var(--ui-border)' }}
    >
      <span className="ui-t-muted flex items-center gap-1.5" style={{ fontSize: 'var(--ui-fs-xs)' }}>
        {Icon && <Icon className="w-3.5 h-3.5 ui-t-faint" aria-hidden="true" />}
        {label}
      </span>
      <span
        className={`${mono ? 'ui-mono' : 'font-medium'} ui-t ui-num text-right truncate max-w-[60%]`}
        style={{ fontSize: 'var(--ui-fs-xs)' }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}
