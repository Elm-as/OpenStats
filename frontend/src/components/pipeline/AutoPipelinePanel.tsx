import { useEffect, useState } from 'react';
import { Loader2, CheckCircle2, ArrowLeft, Layers } from 'lucide-react';
import ResultsWizard from '../wizard/ResultsWizard';
import CodeViewerModal from '../canvas/CodeViewerModal';
import { fetchPythonAndRCode } from '../canvas/canvasCodeExport';
import { PipelineStepper } from './PipelineStepper';
import { AutoPipelineConfigStage } from './AutoPipelineConfigStage';
import { AutoPipelineRecipeStage } from './AutoPipelineRecipeStage';
import { useAutoPipeline } from './useAutoPipeline';

interface Props {
  datasetId: string;
  datasetName?: string;
  /** Profondeur choisie dans l'en-tête : règle les modules proposés. */
  preset?: 'minimal' | 'recommended';
  onComplete?: (execution?: any) => void;
}

export default function AutoPipelinePanel({ datasetId, datasetName, preset = 'recommended', onComplete }: Props) {
  const [showAutoCodeModal, setShowAutoCodeModal] = useState(false);
  const [pyCode, setPyCode] = useState('');
  const [rCode, setRCode] = useState('');

  const {
    profile,
    execution,
    isDetecting,
    isBuilding,
    isExecuting,
    isGeneratingCanvas,
    workflowStage,
    setWorkflowStage,
    allColumns,
    selectedTarget,
    handleSelectTarget,
    selectedTaskType,
    handleSelectTaskType,
    smartFeedback,
    detectedProblem,
    availableAnalyses,
    selectedAnalyses,
    toggleAnalysis,
    applyPreset,
    handleGenerateCustomPipeline,
    pipelineTitle,
    pipelineDesc,
    pipelineWarnings,
    editableSteps,
    activeSteps,
    showAddStepModal,
    setShowAddStepModal,
    addStepFromCatalog,
    toggleStepEnabled,
    toggleStepExpanded,
    removeStep,
    updateStepParam,
    moveStep,
    handleExecute,
    handleOpenCanvas,
    executed,
    setExecuted,
    setCanvasMode,
    execError,
  } = useAutoPipeline(datasetId, onComplete);

  const moduleCount = availableAnalyses.length;
  useEffect(() => {
    if (moduleCount > 0) applyPreset(preset);
    // La profondeur ne s'applique qu'à son changement ou à l'arrivée des modules.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, moduleCount]);

  const handleOpenCodeModal = async () => {
    setShowAutoCodeModal(true);
    try {
      const { pythonCode, rCode: generatedR } = await fetchPythonAndRCode({
        nodes: activeSteps.map((s, idx) => ({
          id: `node_${idx}`,
          type: s.operation,
          data: s.params,
        })),
        edges: [],
        dataset_name: datasetName || 'dataset.csv',
        results: execution?.steps as Record<string, unknown> | undefined,
      });
      if (pythonCode) setPyCode(pythonCode);
      if (generatedR) setRCode(generatedR);
    } catch (err) {
      console.error(err);
    }
  };

  if (isDetecting) {
    return (
      <div className="os-auto-loading" role="status">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        Analyse des variables et détection de la structure…
      </div>
    );
  }

  if (!profile) return null;

  const structureLabel = profile.is_timeseries
    ? 'série temporelle'
    : profile.is_panel ? 'données de panel' : 'coupe transversale';

  return (
    <div className="os-auto">
      <PipelineStepper
        detectedProblem={detectedProblem}
        structureLabel={structureLabel}
        workflowStage={workflowStage}
        setWorkflowStage={setWorkflowStage}
        activeStepsCount={activeSteps.length || selectedAnalyses.size}
        executed={executed}
        onGenerateIfNeeded={() => {
          if (editableSteps.length === 0) handleGenerateCustomPipeline();
          else setWorkflowStage('pipeline');
        }}
      />

      {workflowStage === 'configure' && (
        <AutoPipelineConfigStage
          profile={profile}
          allColumns={allColumns}
          smartFeedback={smartFeedback}
          selectedTarget={selectedTarget}
          onSelectTarget={handleSelectTarget}
          selectedTaskType={selectedTaskType}
          onSelectTaskType={handleSelectTaskType}
          availableAnalyses={availableAnalyses}
          selectedAnalyses={selectedAnalyses}
          onToggleAnalysis={toggleAnalysis}
          onApplyPreset={applyPreset}
          isBuilding={isBuilding}
          onGeneratePipeline={handleGenerateCustomPipeline}
        />
      )}

      {workflowStage === 'pipeline' && (
        <AutoPipelineRecipeStage
          pipelineTitle={pipelineTitle}
          pipelineDesc={pipelineDesc}
          pipelineWarnings={pipelineWarnings}
          editableSteps={editableSteps}
          activeSteps={activeSteps}
          rowCount={profile.n_rows}
          isExecuting={isExecuting}
          isGeneratingCanvas={isGeneratingCanvas}
          showAddStepModal={showAddStepModal}
          setShowAddStepModal={setShowAddStepModal}
          availableAnalyses={availableAnalyses}
          onBack={() => setWorkflowStage('configure')}
          onAddStepFromCatalog={addStepFromCatalog}
          onShowCodeModal={handleOpenCodeModal}
          onOpenCanvas={handleOpenCanvas}
          onExecute={handleExecute}
          onToggleStepEnabled={toggleStepEnabled}
          onToggleStepExpanded={toggleStepExpanded}
          onMoveStep={moveStep}
          onRemoveStep={removeStep}
          onUpdateStepParam={updateStepParam}
        />
      )}

      {workflowStage === 'results' && executed && execution && (
        <div className="space-y-4">
          <div className="os-auto-done">
            <div className="os-auto-done-label">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Exécution terminée</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setWorkflowStage('pipeline')}
                className="ui-btn text-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Modifier le pipeline</span>
              </button>

              <button
                onClick={handleOpenCanvas}
                className="ui-btn ui-btn-primary text-xs"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Ouvrir dans Flux</span>
              </button>
            </div>
          </div>

          <ResultsWizard
            datasetId={datasetId}
            execution={execution}
            execError={execError}
            onReset={() => {
              setExecuted(false);
              setWorkflowStage('configure');
            }}
            onLowCode={() => setCanvasMode(true)}
          />
        </div>
      )}

      <CodeViewerModal
        isOpen={showAutoCodeModal}
        onClose={() => setShowAutoCodeModal(false)}
        title={`Code du pipeline : ${pipelineTitle}`}
        pythonCode={pyCode}
        rCode={rCode}
      />
    </div>
  );
}
