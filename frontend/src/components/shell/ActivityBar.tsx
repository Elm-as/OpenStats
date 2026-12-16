import { Link, useLocation } from 'react-router-dom';
import { UTILITY_MODULES, WORKBENCH_MODULES, isModuleActive, type WorkbenchModule } from './navigation';

interface Props {
  buildHref: (path: string) => string;
}

/**
 * Barre d'activité verticale : navigation principale de l'atelier.
 * Icône + libellé court, repère d'encre sur le module actif.
 */
export default function ActivityBar({ buildHref }: Props) {
  const { pathname } = useLocation();

  const renderItem = (module: WorkbenchModule) => {
    const isActive = isModuleActive(module.key, pathname);
    const Icon = module.icon;
    const shortcut = module.shortcut ? ` (Alt+${module.shortcut})` : '';
    return (
      <li key={module.key}>
        <Link
          to={buildHref(module.path)}
          className="os-activity-item ui-focusable"
          data-module={module.key}
          aria-current={isActive ? 'page' : undefined}
          aria-label={module.label}
          title={`${module.label} : ${module.hint}${shortcut}`}
        >
          <Icon className="os-activity-icon" aria-hidden="true" strokeWidth={1.75} />
          <span className="os-activity-label">{module.shortLabel}</span>
        </Link>
      </li>
    );
  };

  return (
    <nav className="os-activity" aria-label="Modules de l’atelier">
      <ul className="os-activity-list">{WORKBENCH_MODULES.map(renderItem)}</ul>
      <ul className="os-activity-list os-activity-foot">{UTILITY_MODULES.map(renderItem)}</ul>
    </nav>
  );
}
