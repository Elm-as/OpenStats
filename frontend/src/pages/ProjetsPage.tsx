import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Database, MoreHorizontal, Pencil, Plus, Trash2, Workflow } from 'lucide-react';
import ModuleFrame from '../components/shell/ModuleFrame';
import { EmptyState, Menu, SkeletonText, useToast, type MenuEntry } from '../components/ui';
import {
  useCopyDatasetMutation,
  useDeleteDatasetMutation,
  useListDatasetsQuery,
  useRenameDatasetMutation,
} from '../store/api';
import type { DatasetSummary } from '../types';

const dateCourte = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function messageErreur(err: unknown, defaut: string): string {
  const data = (err as { data?: { error?: string } })?.data;
  return data?.error ?? defaut;
}

/** Une ligne de la liste : ouvrir d'un clic, le reste dans le menu « … ». */
function LigneProjet({ projet }: { projet: DatasetSummary }) {
  const navigate = useNavigate();
  const toast = useToast();
  const menuRef = useRef<HTMLButtonElement>(null);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [edition, setEdition] = useState(false);
  const [nom, setNom] = useState(projet.name);
  const [confirmation, setConfirmation] = useState(false);
  const [renommer] = useRenameDatasetMutation();
  const [dupliquer, { isLoading: copie }] = useCopyDatasetMutation();
  const [supprimer, { isLoading: suppression }] = useDeleteDatasetMutation();

  const ouvrir = () => navigate(`/?dataset=${projet.id}`);

  const validerNom = async () => {
    setEdition(false);
    const propre = nom.trim();
    if (!propre || propre === projet.name) {
      setNom(projet.name);
      return;
    }
    try {
      await renommer({ id: projet.id, name: propre }).unwrap();
    } catch (err) {
      setNom(projet.name);
      toast.error({ title: 'Renommage impossible', description: messageErreur(err, 'Réessayez.') });
    }
  };

  const entrees: MenuEntry[] = [
    { kind: 'item', id: 'renommer', label: 'Renommer', icon: <Pencil size={14} />, onSelect: () => setEdition(true) },
    {
      kind: 'item',
      id: 'dupliquer',
      label: 'Dupliquer',
      icon: <Copy size={14} />,
      disabled: copie,
      onSelect: async () => {
        try {
          await dupliquer({ id: projet.id }).unwrap();
          toast.success({ title: 'Projet dupliqué' });
        } catch (err) {
          toast.error({ title: 'Duplication impossible', description: messageErreur(err, 'Réessayez.') });
        }
      },
    },
    { kind: 'separator', id: 'sep' },
    {
      kind: 'item',
      id: 'supprimer',
      label: 'Supprimer…',
      icon: <Trash2 size={14} />,
      tone: 'danger',
      onSelect: () => setConfirmation(true),
    },
  ];

  return (
    <li className="os-projet">
      <Database className="os-projet-icone" aria-hidden="true" />
      <div className="os-projet-corps">
        {edition ? (
          <input
            className="ui-input os-projet-nom-saisie"
            value={nom}
            autoFocus
            maxLength={255}
            aria-label="Nouveau nom du projet"
            onChange={e => setNom(e.target.value)}
            onBlur={validerNom}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                setNom(projet.name);
                setEdition(false);
              }
            }}
          />
        ) : (
          <button type="button" className="os-projet-nom ui-focusable" onClick={ouvrir}>
            {projet.name}
          </button>
        )}
        <span className="os-projet-meta ui-num">
          {projet.shape.rows.toLocaleString('fr-FR')} lignes · {projet.shape.columns} colonnes · modifié le{' '}
          {dateCourte(projet.updated_at ?? projet.created_at)}
          {projet.has_flux && (
            <span className="os-projet-badge">
              <Workflow size={12} aria-hidden="true" /> Flux enregistré
            </span>
          )}
        </span>
      </div>

      {confirmation ? (
        <div className="os-projet-confirmer" role="group" aria-label="Confirmer la suppression">
          <span>Supprimer ce projet et tout son travail ?</span>
          <button type="button" className="ui-btn ui-focusable" onClick={() => setConfirmation(false)}>
            Annuler
          </button>
          <button
            type="button"
            className="ui-btn ui-focusable os-projet-danger"
            disabled={suppression}
            onClick={async () => {
              try {
                await supprimer(projet.id).unwrap();
                toast.success({ title: 'Projet supprimé' });
              } catch (err) {
                setConfirmation(false);
                toast.error({ title: 'Suppression impossible', description: messageErreur(err, 'Réessayez.') });
              }
            }}
          >
            Supprimer
          </button>
        </div>
      ) : (
        <div className="os-projet-actions">
          <button type="button" className="ui-btn ui-focusable" onClick={ouvrir}>
            Ouvrir
          </button>
          <button
            ref={menuRef}
            type="button"
            className="ui-btn ui-btn-ghost ui-focusable"
            aria-label={`Autres actions pour ${projet.name}`}
            aria-haspopup="menu"
            aria-expanded={menuOuvert}
            onClick={() => setMenuOuvert(o => !o)}
          >
            <MoreHorizontal size={16} />
          </button>
          <Menu
            isOpen={menuOuvert}
            onClose={() => setMenuOuvert(false)}
            anchor={menuRef.current}
            triggerRef={menuRef}
            entries={entrees}
            ariaLabel={`Actions pour ${projet.name}`}
            placement="bottom-end"
          />
        </div>
      )}
    </li>
  );
}

/** Mes projets : un projet = un jeu de données importé et tout son travail. */
export default function ProjetsPage() {
  const { data, isLoading } = useListDatasetsQuery({ per_page: 100 });
  const projets = data?.datasets ?? [];

  return (
    <ModuleFrame
      title="Mes projets"
      actions={
        <Link to="/import" className="ui-btn ui-btn-primary ui-focusable">
          <Plus size={14} aria-hidden="true" /> Nouveau projet
        </Link>
      }
    >
      <div className="os-projets">
        <p className="os-projets-aide">
          Un projet, c'est un jeu de données et tout ce que vous en tirez : nettoyage, analyses, Flux et rapport.
          Tout est enregistré automatiquement.
        </p>
        {isLoading ? (
          <SkeletonText lines={4} />
        ) : projets.length === 0 ? (
          <EmptyState
            icon={<Database />}
            title="Aucun projet pour l'instant"
            description="Importez un fichier (CSV, Excel, JSON…) pour créer votre premier projet."
            action={
              <Link to="/import" className="ui-btn ui-btn-primary ui-focusable">
                Importer un fichier
              </Link>
            }
          />
        ) : (
          <ul className="os-projets-liste" aria-label="Projets">
            {projets.map(projet => (
              <LigneProjet key={projet.id} projet={projet} />
            ))}
          </ul>
        )}
      </div>
    </ModuleFrame>
  );
}
