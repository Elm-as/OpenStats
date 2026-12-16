import { getAuthToken, setAuthToken } from './apiBase';

/** Version en ligne (comptes obligatoires). Le desktop et le dev local restent sans compte. */
export const SAAS_MODE = import.meta.env.VITE_SAAS_MODE === 'true';

export function isLoggedIn(): boolean {
  return Boolean(getAuthToken());
}

/** Efface le jeton et renvoie vers l'écran de connexion. */
export function logout(): void {
  setAuthToken(null);
  if (typeof window !== 'undefined') window.location.assign('/connexion');
}
