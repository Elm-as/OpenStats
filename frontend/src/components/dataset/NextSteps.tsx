import { Link } from 'react-router-dom';
import { Eraser, FlaskConical, Sparkles, X } from 'lucide-react';

interface Props {
  datasetId: string;
  onClose: () => void;
}

/**
 * Juste après un import : les trois suites possibles, pour que personne
 * ne reste devant le dictionnaire sans savoir quoi faire.
 */
export default function NextSteps({ datasetId, onClose }: Props) {
  const q = `?dataset=${encodeURIComponent(datasetId)}`;
  const choix = [
    {
      to: `/auto${q}`,
      icone: Sparkles,
      module: 'auto',
      titre: 'Laisser OpenStats analyser',
      texte: 'Choisissez ce que vous voulez expliquer, OpenStats enchaîne les tests et les modèles.',
      principal: true,
    },
    {
      to: `/analyze${q}`,
      icone: FlaskConical,
      module: 'analyze',
      titre: 'Choisir une analyse',
      texte: 'Moyennes, comparaisons, régression, ACP… vous décidez de chaque étape.',
    },
    {
      to: `/data/nettoyer${q}`,
      icone: Eraser,
      module: 'data',
      titre: 'Nettoyer d’abord',
      texte: 'Valeurs manquantes, doublons, valeurs extrêmes. Une nouvelle version est créée.',
    },
  ];

  return (
    <section className="os-next" aria-labelledby="os-next-titre">
      <div className="os-next-head">
        <div>
          <h2 id="os-next-titre" className="os-next-title">Vos données sont prêtes. Et maintenant ?</h2>
          <p className="os-next-sub">Vérifiez les types ci-dessous si besoin, puis choisissez une suite.</p>
        </div>
        <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={onClose} aria-label="Masquer ces suggestions">
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <div className="os-next-grid">
        {choix.map(c => {
          const Icone = c.icone;
          return (
            <Link key={c.to} to={c.to} className={`os-next-card ui-focusable${c.principal ? ' is-main' : ''}`} data-module={c.module}>
              <span className="os-next-icon"><Icone className="w-5 h-5" aria-hidden="true" /></span>
              <span className="os-next-card-title">{c.titre}</span>
              <span className="os-next-card-text">{c.texte}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
