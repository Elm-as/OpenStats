import type { CSSProperties } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { StatGlyph } from '../viz/StatGlyph';
import { TargetPicker } from './TargetPicker';
import { ModulePicker, type PipelineModule } from './ModulePicker';
import { TASK_MODES, type TaskType } from './pipelinePresentation';

interface AutoPipelineConfigStageProps {
  profile: any;
  allColumns: string[];
  smartFeedback: string | null;
  selectedTarget: string | null;
  onSelectTarget: (col: string | null) => void;
  selectedTaskType: TaskType;
  onSelectTaskType: (mode: TaskType) => void;
  availableAnalyses: PipelineModule[];
  selectedAnalyses: Set<string>;
  onToggleAnalysis: (key: string) => void;
  onApplyPreset: (preset: 'all' | 'recommended' | 'minimal') => void;
  isBuilding: boolean;
  onGeneratePipeline: () => void;
}

function SectionHead({ index, title, hint, tooltip, children }: { index: number; title: string; hint?: string; tooltip?: string; children?: React.ReactNode }) {
  return (
    <header className="os-auto-section-head" title={tooltip}>
      <span className="os-auto-section-index ui-num">{index}</span>
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      {children && <div className="os-auto-section-tools">{children}</div>}
    </header>
  );
}

/**
 * Configuration du pipeline : la cible d'abord ; l'approche et les modules
 * sont repliés, la profondeur choisie dans l'en-tête les règle déjà.
 */
export function AutoPipelineConfigStage(props: AutoPipelineConfigStageProps) {
  const moduleCount = props.selectedAnalyses.size;

  return (
    <div className="os-auto-config">
      <section className="os-auto-section">
        <SectionHead index={1} title="Que cherchez-vous à expliquer ?" tooltip={props.smartFeedback ?? undefined} />
        <TargetPicker
          profile={props.profile}
          columns={props.allColumns}
          selectedTarget={props.selectedTarget}
          onSelectTarget={props.onSelectTarget}
        />
      </section>

      <details className="os-auto-more">
        <summary className="ui-focusable">
          Personnaliser l’approche et les modules
          <span className="ui-num">{moduleCount} module{moduleCount > 1 ? 's' : ''} activé{moduleCount > 1 ? 's' : ''}</span>
        </summary>

        <section className="os-auto-section">
          <SectionHead index={2} title="Approche" />
          <div className="os-modes" role="radiogroup" aria-label="Approche d’analyse">
            {TASK_MODES.map(mode => (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={props.selectedTaskType === mode.id}
                className="os-mode ui-focusable"
                style={{ '--family': mode.tone } as CSSProperties}
                onClick={() => props.onSelectTaskType(mode.id)}
                title={mode.hint}
              >
                <span className="os-mode-art"><StatGlyph name={mode.glyph} /></span>
                <strong className="os-mode-text">{mode.label}</strong>
              </button>
            ))}
          </div>
        </section>

        <section className="os-auto-section">
          <SectionHead index={3} title="Modules">
            <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={() => props.onApplyPreset('all')}>
              Tout activer
            </button>
          </SectionHead>
          <ModulePicker modules={props.availableAnalyses} selected={props.selectedAnalyses} onToggle={props.onToggleAnalysis} />
        </section>
      </details>

      <div className="os-auto-actionbar">
        <span className="os-auto-actionbar-label">Cible</span>
        <strong className="os-auto-actionbar-target">{props.selectedTarget ?? 'aucune (exploration)'}</strong>
        <span className="os-auto-actionbar-sep" aria-hidden="true">·</span>
        <span className="ui-num"><strong>{moduleCount}</strong> modules · environ {moduleCount * 2 + 5} s</span>
        <button
          type="button"
          className="ui-btn ui-btn-primary os-auto-cta ui-focusable"
          onClick={props.onGeneratePipeline}
          disabled={props.isBuilding || moduleCount === 0}
        >
          {props.isBuilding
            ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />Construction…</>
            : <>Construire le pipeline<ArrowRight className="w-4 h-4" aria-hidden="true" /></>}
        </button>
      </div>
    </div>
  );
}
