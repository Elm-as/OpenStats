import type { CSSProperties } from 'react';
import { StatGlyph } from '../viz/StatGlyph';
import { PHASES, PHASE_ORDER, lookOf, type PipelinePhase } from './pipelinePresentation';

export interface PipelineModule {
  key: string;
  category: PipelinePhase;
  label: string;
  description: string;
  recommended: boolean;
  applicable: boolean;
  badgeText?: string;
}

interface Props {
  modules: PipelineModule[];
  selected: Set<string>;
  onToggle: (key: string) => void;
}

/** Modules activables, rangés en colonnes par phase, avec interrupteur. */
export function ModulePicker({ modules, selected, onToggle }: Props) {
  return (
    <div className="os-modules">
      {PHASE_ORDER.map(phase => {
        const items = modules.filter(m => m.category === phase);
        if (items.length === 0) return null;
        return (
          <section key={phase} className="os-module-group" style={{ '--family': PHASES[phase].tone } as CSSProperties}>
            <h3><span aria-hidden="true" />{PHASES[phase].label}</h3>
            {items.map(module => {
              const look = lookOf(module.key, module.label);
              const isOn = selected.has(module.key);
              return (
                <button
                  key={module.key}
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  className="os-module ui-focusable"
                  onClick={() => onToggle(module.key)}
                  disabled={!module.applicable && !isOn}
                  title={module.applicable ? module.description : `${module.description}, non applicable à ce jeu`}
                >
                  <span className="os-module-art"><StatGlyph name={look.glyph} /></span>
                  <strong className="os-module-text">{look.name}</strong>
                  <span className="os-switch" aria-hidden="true" />
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
