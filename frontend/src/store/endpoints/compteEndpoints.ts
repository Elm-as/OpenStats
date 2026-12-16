import { baseApi } from '../baseApi';

export interface FormuleCompte {
  cle: 'decouverte' | 'etudiant' | 'pro';
  nom: string;
  /** Date de fin de l'abonnement en cours, absente en Découverte. */
  fin: string | null;
  projets: number;
  /** 0 = sans limite. */
  projets_max: number;
  fichier_max_mo: number;
  calculs_simultanes: number;
  auto_complet: boolean;
}

export interface EspaceCompte {
  utilise: number;
  quota: number;
  a_mot_de_passe: boolean;
  calcul_minutes_mois: number;
  /** 0 = sans limite. */
  calcul_max_minutes_mois: number;
  formule: FormuleCompte;
}

export interface PassEnVente {
  formule: 'etudiant' | 'pro';
  nom: string;
  mois: number;
  prix: number;
  jours: number;
  prix_par_mois: number;
}

export interface PaiementCompte {
  reference: string;
  formule: string;
  mois: number;
  montant: number;
  statut: 'en_attente' | 'paye' | 'echoue';
  cree_le: string | null;
  paye_le: string | null;
}

export const compteEndpoints = baseApi.injectEndpoints({
  endpoints: builder => ({
    // Fournit aussi « Dataset » : importer, copier ou supprimer un projet rafraîchit le compteur.
    getEspace: builder.query<EspaceCompte, void>({
      query: () => '/auth/me/espace',
      providesTags: ['Dataset'],
    }),
    getOffres: builder.query<{ passes: PassEnVente[]; paiement_ouvert: boolean }, void>({
      query: () => '/abonnement/offres',
    }),
    getPaiements: builder.query<{ paiements: PaiementCompte[] }, void>({
      query: () => '/abonnement/paiements',
      providesTags: ['Dataset'],
    }),
    getPaiement: builder.query<PaiementCompte, string>({
      query: ref => `/abonnement/paiements/${encodeURIComponent(ref)}`,
    }),
    creerPaiement: builder.mutation<{ url: string; reference: string }, { formule: string; mois: number }>({
      query: body => ({ url: '/abonnement/paiement', method: 'POST', body }),
    }),
  }),
});

export const {
  useGetEspaceQuery,
  useGetOffresQuery,
  useGetPaiementsQuery,
  useGetPaiementQuery,
  useCreerPaiementMutation,
} = compteEndpoints;
