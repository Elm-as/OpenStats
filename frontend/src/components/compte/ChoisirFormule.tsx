import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Clock, Download, Loader2 } from 'lucide-react';
import { buildApiHeaders, resolveApiV1Url } from '../../lib/apiBase';
import { baseApi } from '../../store/baseApi';
import { useAppDispatch } from '../../hooks';
import {
  useCreerPaiementMutation,
  useGetEspaceQuery,
  useGetOffresQuery,
  useGetPaiementQuery,
  useGetPaiementsQuery,
  type PassEnVente,
} from '../../store/endpoints/compteEndpoints';

const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
const duree = (mois: number) => (mois === 12 ? '1 an' : mois === 1 ? '1 mois' : `${mois} mois`);
const dateCourte = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

async function telechargerRecu(reference: string): Promise<boolean> {
  const rep = await fetch(resolveApiV1Url(`/abonnement/paiements/${encodeURIComponent(reference)}/recu.pdf`), {
    headers: buildApiHeaders(),
  }).catch(() => null);
  if (!rep?.ok) return false;
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(await rep.blob());
  lien.download = `recu_${reference}.pdf`;
  lien.click();
  URL.revokeObjectURL(lien.href);
  return true;
}

const ATOUTS: Record<PassEnVente['formule'], string[]> = {
  etudiant: ['10 projets', 'Fichiers jusqu’à 50 Mo', '5 h de calcul par mois', 'Tous les modules, Auto complet', 'Exports sans mention'],
  pro: ['Projets illimités', 'Fichiers jusqu’à 200 Mo', '20 h de calcul par mois', '2 calculs en même temps', 'Support sous 48 h'],
};

/** Retour de SasPay : on attend la confirmation du webhook, jamais celle du navigateur. */
function RetourPaiement({ reference, onFini }: { reference: string; onFini: () => void }) {
  const dispatch = useAppDispatch();
  const [essais, setEssais] = useState(0);
  const { data } = useGetPaiementQuery(reference, { pollingInterval: essais < 20 ? 3000 : 0 });
  const paye = data?.statut === 'paye';

  useEffect(() => {
    if (!data) return;
    if (paye) dispatch(baseApi.util.invalidateTags(['Dataset']));
    else setEssais(n => n + 1);
  }, [data, paye, dispatch]);

  return (
    <div className="os-retour-paiement" role="status">
      {paye ? <CheckCircle2 className="is-ok" aria-hidden="true" /> : <Loader2 className="animate-spin" aria-hidden="true" />}
      <div>
        <p className="ui-t" style={{ fontWeight: 600 }}>
          {paye ? 'Paiement reçu, votre formule est active.' : 'Paiement en cours de confirmation…'}
        </p>
        <p className="ui-t-muted">
          {paye
            ? `Référence ${reference}. Le reçu est dans la liste ci-dessous.`
            : essais >= 20
              ? 'La confirmation prend plus de temps que prévu. Elle arrivera seule : revenez sur cette page dans quelques minutes.'
              : 'SasPay nous confirme le paiement, cela prend en général quelques secondes.'}
        </p>
      </div>
      <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={onFini}>Fermer</button>
    </div>
  );
}

/** Choisir un pass prépayé (sans engagement, il s'arrête seul) et voir ses reçus. */
export function ChoisirFormule() {
  const [params, setParams] = useSearchParams();
  const retour = params.get('paiement');
  const { data: espace } = useGetEspaceQuery();
  const { data: offres } = useGetOffresQuery();
  const { data: historique } = useGetPaiementsQuery();
  const [creer, { isLoading }] = useCreerPaiementMutation();
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const payer = async (p: PassEnVente) => {
    setErreur(null);
    setEnCours(`${p.formule}-${p.mois}`);
    try {
      const { url } = await creer({ formule: p.formule, mois: p.mois }).unwrap();
      window.location.assign(url);
    } catch (e) {
      setEnCours(null);
      setErreur((e as { data?: { error?: string } })?.data?.error ?? 'Le paiement n’a pas pu démarrer. Réessayez.');
    }
  };

  if (!offres) return null;
  const formuleActuelle = espace?.formule.cle;

  return (
    <section className="ui-panel p-4 space-y-4" aria-labelledby="titre-formules">
      <div>
        <h2 id="titre-formules" className="ui-t" style={{ fontSize: 'var(--ui-fs-md)', fontWeight: 600 }}>
          Changer de formule
        </h2>
        <p className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
          Paiement d’avance par mobile money ou carte, sans engagement : le pass s’arrête seul à la fin.
          Un nouveau pass s’ajoute à la suite des jours qui restent.
        </p>
      </div>

      {retour && <RetourPaiement reference={retour} onFini={() => { params.delete('paiement'); setParams(params, { replace: true }); }} />}

      <div className="os-formules">
        {(['etudiant', 'pro'] as const).map(f => {
          const passes = offres.passes.filter(p => p.formule === f);
          return (
            <div key={f} className={`os-formule${formuleActuelle === f ? ' is-actuelle' : ''}`}>
              <div className="os-formule-tete">
                <h3>{passes[0]?.nom}</h3>
                {formuleActuelle === f && <span className="ui-tag ui-tag-accent">Votre formule</span>}
              </div>
              <ul className="os-formule-atouts">
                {ATOUTS[f].map(a => <li key={a}><Check aria-hidden="true" />{a}</li>)}
              </ul>
              <div className="os-formule-passes">
                {passes.map(p => (
                  <button
                    key={p.mois}
                    type="button"
                    className="os-pass ui-focusable"
                    disabled={!offres.paiement_ouvert || isLoading}
                    onClick={() => payer(p)}
                  >
                    <span className="os-pass-duree">{duree(p.mois)}</span>
                    <span className="os-pass-prix ui-num">{fcfa(p.prix)}</span>
                    {p.mois > 1 && <span className="os-pass-mois ui-num">soit {fcfa(p.prix_par_mois)} par mois</span>}
                    {enCours === `${p.formule}-${p.mois}` && <Loader2 className="animate-spin" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {!offres.paiement_ouvert && (
        <p className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
          Le paiement en ligne n’est pas encore ouvert.
        </p>
      )}
      {erreur && <p role="alert" style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-fs-sm)' }}>{erreur}</p>}

      {historique && historique.paiements.length > 0 && (
        <div className="space-y-2">
          <h3 className="ui-label">Mes paiements</h3>
          <ul className="os-recus">
            {historique.paiements.map(p => (
              <li key={p.reference}>
                <span className="ui-mono">{p.reference}</span>
                <span>{p.formule === 'pro' ? 'Pro' : 'Étudiant'}, {duree(p.mois)}</span>
                <span className="ui-num">{fcfa(p.montant)}</span>
                <span className="ui-t-muted">{dateCourte(p.paye_le ?? p.cree_le)}</span>
                <span className={p.statut === 'paye' ? 'ui-tag ui-tag-ok' : 'ui-tag'}>
                  {p.statut === 'paye' ? 'Payé' : <><Clock aria-hidden="true" style={{ width: 12, height: 12 }} /> En attente</>}
                </span>
                {p.statut === 'paye' && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-ghost"
                    onClick={async () => {
                      if (!(await telechargerRecu(p.reference))) setErreur('Le reçu n’a pas pu être téléchargé. Réessayez.');
                    }}
                  >
                    <Download aria-hidden="true" style={{ width: 12, height: 12 }} /> Reçu
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
