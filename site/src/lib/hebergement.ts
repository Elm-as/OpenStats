/**
 * Où vivent les données du service en ligne. Affiché sur la politique de
 * confidentialité : à renseigner dès que l'hébergeur est choisi, avant
 * l'ouverture. Ne jamais l'écrire ailleurs.
 */
export const HEBERGEMENT = {
  hebergeur: process.env.NEXT_PUBLIC_HEBERGEUR ?? '',
  pays: process.env.NEXT_PUBLIC_HEBERGEMENT_PAYS ?? '',
};

export function hebergementAnnonce(): string {
  return HEBERGEMENT.hebergeur && HEBERGEMENT.pays
    ? `${HEBERGEMENT.hebergeur}, ${HEBERGEMENT.pays}`
    : 'à préciser avant l’ouverture du service';
}
