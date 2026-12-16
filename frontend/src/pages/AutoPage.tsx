import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Database, Upload } from 'lucide-react';
import AutoPipelinePanel from '../components/pipeline/AutoPipelinePanel';
import MethodologyPanel from '../components/methodology/MethodologyPanel';
import ModuleFrame from '../components/shell/ModuleFrame';
import { useWorkspace } from '../components/shell/useWorkspace';
import { EmptyState, SegmentedControl, SkeletonTable } from '../components/ui';
import { SAAS_MODE } from '../lib/saas';
import { useGetEspaceQuery } from '../store/endpoints/compteEndpoints';

type Depth = 'express' | 'standard' | 'rigoureux';

const DEPTHS: { value: Depth; label: string; hint: string }[] = [
  { value: 'express', label: 'Express', hint: 'Une première lecture du jeu : profil, tests clés, modèles simples.' },
  { value: 'standard', label: 'Standard', hint: 'Le bon défaut pour un rapport : corrélations, modèles comparés, constats rédigés.' },
  { value: 'rigoureux', label: 'Rigoureux', hint: 'La démarche en 11 étapes avec boucle de correction. Rien n’est écrit sans votre accord.' },
];

function isDepth(value: string | null): value is Depth {
  return value === 'express' || value === 'standard' || value === 'rigoureux';
}

/**
 * Module Automatique : OpenStats enchaîne seul profilage, tests et modèles.
 * Une seule question à se poser : jusqu'où aller ? Express et Standard
 * construisent un pipeline ; Rigoureux suit la méthodologie en 11 étapes.
 */
export default function AutoPage() {
  const { active, isLoading } = useWorkspace();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('profondeur');
  // En ligne, la formule Découverte s'arrête à Express.
  const { data: espace } = useGetEspaceQuery(undefined, { skip: !SAAS_MODE });
  const expressSeul = SAAS_MODE && espace?.formule.auto_complet === false;
  const depth: Depth = expressSeul ? 'express' : isDepth(raw) ? raw : 'standard';
  const current = DEPTHS.find(d => d.value === depth)!;

  const setDepth = (next: Depth) => {
    const updated = new URLSearchParams(params);
    if (next === 'standard') updated.delete('profondeur');
    else updated.set('profondeur', next);
    setParams(updated, { replace: true });
  };

  const depthControl = (
    <div
      className="os-depth"
      title={expressSeul ? 'Standard et Rigoureux sont inclus dans les formules Étudiant et Pro.' : current.hint}
    >
      <span className="os-depth-label">Profondeur</span>
      <SegmentedControl<Depth>
        value={depth}
        onChange={setDepth}
        ariaLabel="Profondeur de l’analyse automatique"
        options={DEPTHS.map(d => ({ value: d.value, label: d.label, disabled: expressSeul && d.value !== 'express' }))}
      />
    </div>
  );

  return (
    <ModuleFrame title="Automatique" center={active ? depthControl : undefined}>
      {isLoading ? (
        <SkeletonTable rows={6} columns={5} />
      ) : !active ? (
        <EmptyState
          icon={<Database />}
          title="Aucun jeu de données"
          description="Importez un fichier : OpenStats enchaînera ensuite profilage, tests et modèles."
          action={(
            <Link to="/import" className="ui-btn ui-btn-primary ui-focusable">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Importer un jeu de données
            </Link>
          )}
        />
      ) : (
        <>
          <p className="os-depth-hint">
            {current.hint}
            {expressSeul && ' Standard et Rigoureux sont inclus dans les formules Étudiant et Pro.'}
          </p>
          {depth === 'rigoureux' ? (
            <MethodologyPanel key={active.id} datasetId={active.id} datasetName={active.name} />
          ) : (
            <AutoPipelinePanel
              key={active.id}
              datasetId={active.id}
              datasetName={active.name}
              preset={depth === 'express' ? 'minimal' : 'recommended'}
              onComplete={execution => {
                if (execution) {
                  navigate('/auto/results', { state: { autoPipelineExecution: execution, datasetId: active.id } });
                }
              }}
            />
          )}
        </>
      )}
    </ModuleFrame>
  );
}
