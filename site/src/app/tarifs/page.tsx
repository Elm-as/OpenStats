import type { Metadata } from 'next';
import Link from 'next/link';
import {
  FORMULES_EN_LIGNE,
  OFFRES,
  TARIF_DE_LANCEMENT,
  dureePass,
  formaterXOF,
  prixParMois,
  prixParPoste,
  prixUSD,
} from '@/lib/tarifs';
import FormulaireAchat from '@/components/FormulaireAchat';

export const metadata: Metadata = {
  title: 'Tarifs',
  description:
    'OpenStats en ligne (gratuit, Étudiant 2 500 FCFA par mois, Pro 6 000 FCFA par mois) ou ' +
    'sur votre machine (licence perpétuelle). Paiement par mobile money ou carte, en francs CFA.',
};

/** Adresse de l'application en ligne. Absente tant que le service n'est pas ouvert. */
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? '';

const CHOIX = [
  {
    ancre: '#en-ligne',
    titre: 'En ligne',
    resume: 'Dans le navigateur, rien à installer.',
    points: [
      'Fonctionne sur tout ordinateur, même modeste ou sous Mac et Linux',
      'Les calculs lourds tournent sur nos serveurs',
      'Formule gratuite, puis passes prépayés à partir de 2 500 FCFA',
      'Vos fichiers sont hébergés chez nous, visibles par vous seul',
    ],
  },
  {
    ancre: '#sur-votre-machine',
    titre: 'Sur votre machine',
    resume: 'Le logiciel installé, pour toujours.',
    points: [
      'Licence perpétuelle, paiement unique à partir de 25 000 FCFA',
      'Vos données ne quittent jamais votre ordinateur',
      'Fonctionne sans connexion entre deux validations',
      'Pour Windows',
    ],
  },
];

const QUESTIONS_EN_LIGNE = [
  {
    question: 'Un pass se renouvelle-t-il tout seul ?',
    reponse:
      "Non. Vous payez d'avance une durée, et le pass s'arrête seul à la fin : rien n'est " +
      "prélevé sans votre accord. Un nouveau pass s'ajoute à la suite des jours qui restent.",
  },
  {
    question: 'Que deviennent mes projets à la fin du pass ?',
    reponse:
      'Ils restent sur votre compte. Celui-ci repasse en formule Découverte, avec ses limites, ' +
      'et vous retrouvez tout dès que vous reprenez un pass.',
  },
  {
    question: 'Qui peut voir mes données ?',
    reponse:
      "Vous seul. Chaque compte est isolé des autres, et vous pouvez à tout moment télécharger " +
      "toutes vos données ou supprimer votre compte depuis les réglages. Les détails sont dans " +
      'la politique de confidentialité.',
  },
  {
    question: 'Que compte une « minute de calcul » ?',
    reponse:
      "Le temps pendant lequel nos serveurs travaillent pour vous : une analyse, un modèle, un " +
      "rapport. Ouvrir un projet, regarder ses données ou renommer ne compte pas. Le compteur " +
      'repart à zéro le 1er de chaque mois.',
  },
];

const QUESTIONS = [
  {
    question: 'Que se passe-t-il au bout des douze mois ?',
    reponse:
      "Rien ne s'arrête. Votre version continue de fonctionner indéfiniment : c'est une licence " +
      "perpétuelle. Vous cessez simplement de recevoir les nouvelles versions, jusqu'à ce que " +
      'vous renouvelez la maintenance si vous le souhaitez.',
  },
  {
    question: 'Puis-je installer le logiciel sur mon portable et mon poste fixe ?',
    reponse:
      "Oui. La licence Solo autorise deux machines activées en même temps. Vous pouvez libérer " +
      'un poste depuis votre espace client pour le remplacer par un autre, par exemple après un ' +
      'changement de matériel.',
  },
  {
    question: 'Ai-je besoin d’une connexion permanente ?',
    reponse:
      "Non. Une connexion est nécessaire pour activer un poste, puis environ une fois toutes les " +
      'trois semaines pour revalider. Entre-temps, le logiciel fonctionne sans réseau, et vos ' +
      'données ne sortent jamais de votre machine.',
  },
  {
    question: 'Pourquoi le prix est-il en francs CFA ?',
    reponse:
      "Parce que c'est la devise réellement encaissée. Si vous payez par carte depuis " +
      "l'étranger, votre banque convertit au taux du jour : le montant en dollars affiché est " +
      'donc un repère, pas un prix ferme.',
  },
  {
    question: 'Les prix vont-ils augmenter ?',
    reponse:
      "Probablement, oui. Ce sont des tarifs de lancement : OpenStats n'a pas encore " +
      "d'historique de versions publiées ni de références clients, et les premiers acheteurs " +
      'en tiennent compte. Comme la licence est perpétuelle, une hausse ultérieure ne change ' +
      'rien à ce que vous avez acheté : vous gardez votre version et vos mises à jour.',
  },
  {
    question: 'Proposez-vous un tarif académique ?',
    reponse:
      "Oui, pour les universités, laboratoires et étudiants, sur présentation d'un justificatif. " +
      'Écrivez-nous avant l’achat.',
  },
];

export default function Tarifs() {
  return (
    <>
      <section className="halo-accent border-b border-white/5">
        <div className="mx-auto max-w-6xl px-6 pb-16 pt-20">
          <h1 className="text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            Deux façons d&apos;utiliser OpenStats.
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-surface-300">
            Le même logiciel, avec les mêmes analyses. En ligne, vous ne payez que les mois où
            vous en avez besoin. Sur votre machine, vous achetez une version et vous la gardez.
            Les prix sont en francs CFA, la devise réellement débitée.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {CHOIX.map(choix => (
              <a
                key={choix.ancre}
                href={choix.ancre}
                className="group rounded-2xl border border-white/10 bg-surface-800/40 p-6 transition-colors hover:border-accent-500/40"
              >
                <h2 className="text-xl font-bold text-white">{choix.titre}</h2>
                <p className="mt-1 text-[13px] text-surface-400">{choix.resume}</p>
                <ul className="mt-4 space-y-2">
                  {choix.points.map(point => (
                    <li key={point} className="flex gap-2.5 text-[13px] leading-relaxed text-surface-200">
                      <span aria-hidden className="mt-1 text-accent-400">▸</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <span className="mt-5 inline-block text-[13px] font-semibold text-accent-300 group-hover:underline">
                  Voir les prix
                </span>
              </a>
            ))}
          </div>
          {TARIF_DE_LANCEMENT && (
            <p className="mt-8 max-w-2xl rounded-xl border border-accent-500/25 bg-accent-500/5 px-4 py-3 text-[13px] leading-relaxed text-surface-200">
              <strong className="font-semibold text-accent-300">Tarifs de lancement.</strong>{' '}
              OpenStats est récent : pas encore d&apos;historique de versions publiées, pas encore
              de références clients. Ces prix en tiennent compte et augmenteront. Une licence
              achetée reste perpétuelle, et un pass en cours garde son prix.
            </p>
          )}
        </div>
      </section>

      <section id="en-ligne" className="mx-auto max-w-6xl scroll-mt-20 px-6 pt-16">
        <h2 className="text-2xl font-bold tracking-tight text-white">En ligne</h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-surface-300">
          Passes payés d&apos;avance par mobile money ou carte, sans engagement : ils s&apos;arrêtent
          seuls à la fin.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {FORMULES_EN_LIGNE.map(f => (
            <article
              key={f.cle}
              className={`flex flex-col rounded-2xl border p-7 ${
                f.miseEnAvant ? 'border-accent-500/40 bg-accent-500/5' : 'border-white/5 bg-surface-800/40'
              }`}
            >
              {f.miseEnAvant && (
                <span className="mb-3 w-fit rounded-full bg-accent-500/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-accent-300">
                  Pour le mémoire
                </span>
              )}
              <h3 className="text-lg font-bold text-white">{f.nom}</h3>
              <p className="mt-1.5 text-[13px] text-surface-400">{f.pourQui}</p>
              <div className="mt-6">
                {f.passes.length === 0 ? (
                  <p className="text-3xl font-extrabold tracking-tight text-white">Gratuit</p>
                ) : (
                  <>
                    <p className="text-3xl font-extrabold tracking-tight text-white">
                      {formaterXOF(f.passes[0].prixXOF)}
                      <span className="text-base font-semibold text-surface-400"> par mois</span>
                    </p>
                    <ul className="mt-2 space-y-0.5 text-[12.5px] text-surface-400">
                      {f.passes.slice(1).map(p => (
                        <li key={p.mois}>
                          {formaterXOF(p.prixXOF)} les {dureePass(p.mois)}, soit {formaterXOF(prixParMois(p))} par mois
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <ul className="mt-6 flex-1 space-y-2.5">
                {f.inclus.map(ligne => (
                  <li key={ligne} className="flex gap-2.5 text-[13px] leading-relaxed text-surface-200">
                    <span aria-hidden className="mt-1 text-accent-400">▸</span>
                    <span>{ligne}</span>
                  </li>
                ))}
              </ul>
              {APP_URL ? (
                <a
                  href={`${APP_URL}/connexion`}
                  className={`mt-7 rounded-xl px-4 py-2.5 text-center text-[13px] font-semibold ${
                    f.miseEnAvant ? 'bg-accent-500 text-white hover:bg-accent-400' : 'border border-white/10 text-white hover:border-accent-500/40'
                  }`}
                >
                  {f.passes.length === 0 ? 'Créer un compte gratuit' : 'Commencer gratuitement'}
                </a>
              ) : (
                <p className="mt-7 rounded-xl border border-white/10 px-4 py-2.5 text-center text-[13px] text-surface-300">
                  Ouverture le 9 mars 2027
                </p>
              )}
            </article>
          ))}
        </div>
        <p className="mt-6 text-[12px] text-surface-400">
          Les passes s&apos;achètent dans l&apos;application, depuis les réglages du compte. Voir aussi la{' '}
          <Link href="/confidentialite" className="text-accent-300 hover:underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </section>

      <section id="sur-votre-machine" className="mx-auto max-w-6xl scroll-mt-20 px-6 pt-20">
        <h2 className="text-2xl font-bold tracking-tight text-white">Sur votre machine</h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-surface-300">
          Un achat, pas un abonnement : vous gardez votre version. Le montant en dollars est
          indicatif pour les paiements par carte depuis l&apos;étranger.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {OFFRES.map((offre) => (
            <article
              key={offre.type}
              className={`flex flex-col rounded-2xl border p-7 ${
                offre.miseEnAvant
                  ? 'border-accent-500/40 bg-accent-500/5'
                  : 'border-white/5 bg-surface-800/40'
              }`}
            >
              {offre.miseEnAvant && (
                <span className="mb-3 w-fit rounded-full bg-accent-500/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-accent-300">
                  Le plus choisi
                </span>
              )}

              <h3 className="text-lg font-bold text-white">{offre.nom}</h3>
              <p className="mt-1.5 text-[13px] text-surface-400">{offre.resume}</p>

              <div className="mt-6">
                <p className="text-3xl font-extrabold tracking-tight text-white">
                  {formaterXOF(offre.prixXOF)}
                </p>
                <p className="mt-1 font-mono text-[12px] text-surface-400">
                  ≈ ${prixUSD(offre.prixXOF)} · paiement unique
                </p>
                <p className="mt-1 font-mono text-[11px] text-surface-500">
                  soit {formaterXOF(prixParPoste(offre))} par poste
                </p>
              </div>

              <ul className="mt-6 flex-1 space-y-2.5">
                {offre.inclus.map((ligne) => (
                  <li key={ligne} className="flex gap-2.5 text-[13px] leading-relaxed text-surface-200">
                    <span aria-hidden className="mt-1 text-accent-400">▸</span>
                    <span>{ligne}</span>
                  </li>
                ))}
              </ul>

              <FormulaireAchat offre={offre} />
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 pb-20">
        <h2 className="text-2xl font-bold tracking-tight text-white">Questions fréquentes</h2>
        <h3 className="mt-8 text-[13px] font-bold uppercase tracking-wider text-surface-400">En ligne</h3>
        <div className="mt-4 space-y-6">
          {QUESTIONS_EN_LIGNE.map(item => (
            <div key={item.question} className="border-b border-white/5 pb-6">
              <h4 className="text-[15px] font-semibold text-white">{item.question}</h4>
              <p className="mt-2 text-[13px] leading-relaxed text-surface-300">{item.reponse}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-10 text-[13px] font-bold uppercase tracking-wider text-surface-400">Sur votre machine</h3>
        <div className="mt-4 space-y-6">
          {QUESTIONS.map((item) => (
            <div key={item.question} className="border-b border-white/5 pb-6">
              <h4 className="text-[15px] font-semibold text-white">{item.question}</h4>
              <p className="mt-2 text-[13px] leading-relaxed text-surface-300">{item.reponse}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
