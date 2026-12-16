import { Link } from 'react-router-dom';
import { Gauge } from 'lucide-react';
import { SAAS_MODE } from '../../lib/saas';
import { useGetEspaceQuery } from '../../store/endpoints/compteEndpoints';

/** « 12 min », « 1 h 05 », « 5 h ». */
export function enDuree(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

/**
 * Compteur de la barre du haut (en ligne) : formule, minutes de calcul du mois
 * et projets. Passe à l'orange à 80 %, au rouge quand une limite est atteinte.
 */
export function CompteurFormule() {
  const { data } = useGetEspaceQuery(undefined, { skip: !SAAS_MODE, pollingInterval: 60_000 });
  if (!SAAS_MODE || !data) return null;

  const { formule: f, calcul_minutes_mois: min, calcul_max_minutes_mois: maxMin } = data;
  const partCalcul = maxMin ? min / maxMin : 0;
  const partProjets = f.projets_max ? f.projets / f.projets_max : 0;
  const pire = Math.max(partCalcul, partProjets);
  const ton = pire >= 1 ? 'is-plein' : pire >= 0.8 ? 'is-presque' : '';

  const calcul = maxMin ? `${enDuree(min)} sur ${enDuree(maxMin)}` : enDuree(min);
  const projets = f.projets_max ? `${f.projets} projet${f.projets > 1 ? 's' : ''} sur ${f.projets_max}` : `${f.projets} projets`;

  return (
    <Link
      to="/settings"
      className={`os-compteur ui-focusable ${ton}`}
      title={`Formule ${f.nom} : ${calcul} de calcul ce mois-ci, ${projets}. Voir le détail.`}
    >
      <Gauge aria-hidden="true" />
      <span className="os-compteur-formule">{f.nom}</span>
      {/* On montre la limite la plus proche d'être atteinte. */}
      <span className="os-compteur-val ui-num">{partProjets > partCalcul ? projets : calcul}</span>
    </Link>
  );
}
