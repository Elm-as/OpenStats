import { useNavigate } from 'react-router-dom';
import ModuleFrame from '../components/shell/ModuleFrame';
import FileUpload from '../components/dataset/FileUpload';

const EN_LIGNE = import.meta.env.VITE_SAAS_MODE === 'true';

/**
 * Accueil et import : sans jeu de données, l'application s'ouvre ici.
 * Une seule zone de dépôt, puis les jeux déjà présents dans la session.
 */
export default function ImportPage() {
  const navigate = useNavigate();

  return (
    <ModuleFrame title="Importer un jeu de données">
      <div className="os-welcome">
        <h2 className="os-welcome-title">Commencez par vos données</h2>
        <p className="os-welcome-text">
          Déposez un fichier CSV, Excel, JSON ou Parquet. OpenStats détecte le type de chaque variable,
          puis vous vérifiez le dictionnaire avant d’analyser.
          {EN_LIGNE
            ? ' Vos données restent privées : vous seul y avez accès.'
            : ' Tout reste sur votre machine.'}
        </p>
        <FileUpload
          onUploaded={id => navigate(`/data/dictionnaire?dataset=${encodeURIComponent(id)}&nouveau=1`)}
        />
      </div>
    </ModuleFrame>
  );
}
