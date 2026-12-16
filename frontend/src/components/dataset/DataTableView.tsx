import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trash2 } from 'lucide-react';
import { useDeleteDatasetMutation, useGetDatasetQuery, usePreviewDatasetQuery } from '../../store/api';
import type { DatasetSummary } from '../../types';
import { useStatus } from '../shell/StatusBar';
import { useToast } from '../ui/Toast';
import { extractErrorMessage } from '../ui/errorMessage';
import VariableDockList from './VariableDockList';
import ColumnQuickSummary from './ColumnQuickSummary';
import SpreadsheetWorkbench from './SpreadsheetWorkbench';
import { PoigneeLargeur } from '../ui/PoigneeLargeur';

interface Props {
  active: DatasetSummary;
}

/**
 * Onglet Tableur du module Données : les variables à gauche, les
 * observations au centre, la fiche de la variable choisie à droite.
 * La fiche n'apparaît que sur demande, pour laisser la place au tableur.
 */
export default function DataTableView({ active }: Props) {
  const [deleteDataset, { isLoading: isDeleting }] = useDeleteDatasetMutation();
  const [selectedColumn, setSelectedColumn] = useState<string | null>(null);
  const { setStatus } = useStatus();
  const toast = useToast();

  const { data: datasetDetail, isFetching: isDetailFetching } = useGetDatasetQuery(active.id);
  const { data: quickPreview } = usePreviewDatasetQuery(
    { id: active.id, n: 100, cleaned: true },
    { skip: !selectedColumn },
  );

  useEffect(() => { setSelectedColumn(null); }, [active.id]);

  const dictionary = useMemo(() => datasetDetail?.profile?.dictionary ?? [], [datasetDetail]);
  const memoryMb = datasetDetail?.profile?.memory_usage_mb;
  const sheetName = datasetDetail?.profile?.selected_sheet;

  useEffect(() => {
    setStatus({
      busy: isDetailFetching,
      message: selectedColumn ? `Variable ${selectedColumn} sélectionnée` : 'Tableur prêt',
      items: [],
    });
  }, [isDetailFetching, selectedColumn, setStatus]);

  const handleDelete = async (datasetId: string, datasetName: string) => {
    if (!window.confirm(`Supprimer définitivement le jeu « ${datasetName} » ?`)) return;
    try {
      await deleteDataset(datasetId).unwrap();
      toast.success({ title: 'Jeu supprimé', description: `« ${datasetName} » a été retiré de la session.` });
    } catch (error) {
      toast.error({ title: 'Suppression impossible', description: extractErrorMessage(error) });
    }
  };

  const selectedProfile = useMemo(
    () => (selectedColumn ? dictionary.find(c => c.nom_brut === selectedColumn) ?? null : null),
    [dictionary, selectedColumn],
  );
  const sampleValues = useMemo(
    () => (selectedColumn && quickPreview?.data ? quickPreview.data.map(row => row[selectedColumn]) : []),
    [quickPreview, selectedColumn],
  );
  const columnsWithMissing = useMemo(
    () => dictionary.filter(col => (col.taux_nullite ?? 0) > 0).length,
    [dictionary],
  );

  return (
    <div className="os-table-view">
      {/* Le choix du jeu se fait dans la barre du haut : ici, seulement ses variables. */}
      <aside className="os-side-panel" aria-label="Variables">
        <div className="flex-1 min-h-0 flex flex-col">
          <VariableDockList
            columns={dictionary}
            selectedColumn={selectedColumn}
            onSelectColumn={col => setSelectedColumn(col || null)}
          />
          <PoigneeLargeur variable="--os-w-variables" defaut={260} label="Régler la largeur de la liste des variables" />
        </div>
      </aside>

      <section className="os-table-main">
        <div className="os-table-bar">
          <div className="flex items-baseline gap-3 min-w-0">
            <h2 className="os-table-name" title={active.name}>{active.name}</h2>
            <button
              type="button"
              className="os-table-delete ui-focusable"
              onClick={() => handleDelete(active.id, active.name)}
              disabled={isDeleting}
              title="Supprimer ce jeu de données"
              aria-label="Supprimer ce jeu de données"
            >
              <Trash2 aria-hidden="true" />
            </button>
            <span className="ui-num ui-t-muted shrink-0">
              {active.shape.rows.toLocaleString('fr-FR')} lignes · {active.shape.columns} variables
              {memoryMb != null ? ` · ${memoryMb.toFixed(1).replace('.', ',')} Mo` : ''}
              {sheetName ? ` · feuille ${sheetName}` : ''}
            </span>
          </div>
          {columnsWithMissing > 0 && (
            <Link to="/data/nettoyer" className="os-hint-link ui-focusable">
              <span className="os-hint-dot" aria-hidden="true" />
              {columnsWithMissing} variable{columnsWithMissing > 1 ? 's' : ''} avec des manquants
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
        <SpreadsheetWorkbench
          datasetId={active.id}
          dictionary={dictionary}
          selectedColumn={selectedColumn}
          onSelectColumn={col => setSelectedColumn(col || null)}
        />
      </section>

      {selectedProfile && (
        <aside className="os-side-panel os-side-panel-right" aria-label="Fiche de variable">
          <ColumnQuickSummary
            column={selectedProfile}
            sampleValues={sampleValues}
            onClose={() => setSelectedColumn(null)}
          />
          <PoigneeLargeur variable="--os-w-fiche" defaut={300} cote="gauche" label="Régler la largeur de la fiche" />
        </aside>
      )}
    </div>
  );
}
