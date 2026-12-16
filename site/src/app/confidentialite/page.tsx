import type { Metadata } from 'next';
import PageDoc from '@/components/PageDoc';
import { hebergementAnnonce } from '@/lib/hebergement';

export const metadata: Metadata = { title: 'Confidentialité' };

/** Politique de confidentialité : version en ligne et version sur votre machine. */
export default function Confidentialite() {
  return (
    <PageDoc
      titre="Politique de confidentialité"
      chapeau="Ce que nous gardons, où, pour combien de temps, et comment tout récupérer ou tout effacer."
    >
      <h2>En bref</h2>
      <ul>
        <li>Vos fichiers et vos analyses sont à vous. Nous ne les lisons pas, ne les vendons pas et ne les utilisons pas pour entraîner quoi que ce soit.</li>
        <li>En ligne, chaque compte est isolé : personne d&apos;autre que vous ne voit vos projets.</li>
        <li>Vous pouvez télécharger toutes vos données, ou supprimer votre compte, en un clic depuis les réglages.</li>
        <li>Sur votre machine, rien n&apos;est envoyé, en dehors de la vérification de licence.</li>
      </ul>

      <h2>OpenStats en ligne</h2>
      <h3>Ce que nous conservons</h3>
      <ul>
        <li><strong>Votre compte</strong> : adresse e-mail, mot de passe chiffré (nous ne pouvons pas le lire), date de création.</li>
        <li><strong>Vos projets</strong> : les fichiers importés, leurs versions, le Flux, les analyses et rapports.</li>
        <li><strong>Votre consommation</strong> : la durée de chaque calcul, pour le compteur de votre formule.</li>
        <li><strong>Vos paiements</strong> : formule, durée, montant, date et référence. Le paiement lui-même est traité par SasPay : nous ne voyons ni votre numéro de carte ni votre code mobile money.</li>
        <li><strong>Des journaux techniques</strong> : adresse de la requête, heure, durée, code de réponse, pour la sécurité et les pannes.</li>
      </ul>

      <h3>Où</h3>
      <p>
        Hébergement : <strong>{hebergementAnnonce()}</strong>. Les fichiers sont rangés dans un
        dossier propre à chaque compte, et la base de données vérifie à chaque requête que le
        projet demandé appartient bien au compte connecté.
      </p>

      <h3>Combien de temps</h3>
      <ul>
        <li>Tant que votre compte existe. À la fin d&apos;un pass, vos projets restent sur votre compte, qui repasse en formule Découverte.</li>
        <li>Une copie de sauvegarde est faite chaque jour et gardée 14 jours, pour pouvoir réparer une panne. Une donnée supprimée disparaît donc des sauvegardes au plus tard 14 jours après.</li>
        <li>Les références de paiement peuvent être gardées plus longtemps si la loi comptable l&apos;exige.</li>
      </ul>

      <h3>Vos droits, sans avoir à nous écrire</h3>
      <ul>
        <li><strong>Tout récupérer</strong> : Réglages, « Télécharger toutes mes données ». Vous recevez une archive ZIP avec vos projets en CSV et JSON, lisible sans OpenStats.</li>
        <li><strong>Tout effacer</strong> : Réglages, « Supprimer mon compte ». Le compte, les projets, les fichiers et l&apos;historique sont effacés immédiatement.</li>
        <li><strong>Corriger</strong> : le mot de passe se change dans les réglages. Pour changer d&apos;adresse e-mail, écrivez-nous.</li>
      </ul>

      <h3>Ce que nous ne faisons pas</h3>
      <ul>
        <li>Pas de publicité, pas de revente, pas de traceur publicitaire.</li>
        <li>Nous ne consultons pas vos projets, sauf à votre demande pour résoudre un problème.</li>
        <li>Les scripts Python libres sont désactivés en ligne, pour qu&apos;aucun code ne puisse lire les données d&apos;un autre compte.</li>
      </ul>

      <h2>OpenStats sur votre machine</h2>
      <p>
        Le logiciel s&apos;exécute sur votre ordinateur. Vos fichiers, résultats et rapports n&apos;en
        sortent pas. Nous gardons votre nom, votre adresse e-mail, la référence de votre commande
        et, pour chaque poste activé, une empreinte matérielle calculée qui ne nous permet pas de
        connaître votre matériel.
      </p>

      <h2>Contact</h2>
      <p>
        OpenStats est édité par Elmas Labs. Pour toute question sur vos données, écrivez-nous
        depuis votre espace client. Les coordonnées complètes figureront dans les mentions
        légales dès l&apos;immatriculation de la structure.
      </p>
    </PageDoc>
  );
}
