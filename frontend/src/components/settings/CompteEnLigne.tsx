import { useEffect, useState } from 'react';
import { buildApiHeaders, resolveApiV1Url } from '../../lib/apiBase';
import { logout } from '../../lib/saas';

interface Espace {
  utilise: number;
  quota: number;
  a_mot_de_passe: boolean;
}

const enMo = (octets: number) => {
  const mo = octets / (1024 * 1024);
  return `${mo.toLocaleString('fr-FR', { maximumFractionDigits: mo < 10 ? 1 : 0 })} Mo`;
};

/** Réglages du compte en ligne : espace utilisé, déconnexion, suppression. */
export function CompteEnLigne() {
  const [espace, setEspace] = useState<Espace | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    fetch(resolveApiV1Url('/auth/me/espace'), { headers: buildApiHeaders() })
      .then(r => (r.ok ? r.json() : null))
      .then(setEspace)
      .catch(() => setEspace(null));
  }, []);

  const supprimer = async () => {
    setEnvoi(true);
    setErreur(null);
    const corps = espace?.a_mot_de_passe ? { password: saisie } : { confirmation: saisie };
    const rep = await fetch(resolveApiV1Url('/auth/me'), {
      method: 'DELETE',
      headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(corps),
    }).catch(() => null);
    setEnvoi(false);
    if (rep?.ok) {
      logout();
      return;
    }
    const message = rep ? (await rep.json().catch(() => null))?.error : null;
    setErreur(message ?? 'La suppression a échoué. Réessayez.');
  };

  const part = espace ? Math.min(100, (espace.utilise / espace.quota) * 100) : 0;
  const avecMotDePasse = espace?.a_mot_de_passe ?? true;

  return (
    <section className="ui-panel p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>Vous êtes connecté à votre compte OpenStats en ligne.</p>
        <button type="button" onClick={logout} className="ui-btn ui-focusable">Se déconnecter</button>
      </div>

      {espace && (
        <div className="space-y-1.5">
          <div className="flex justify-between ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
            <span>Espace utilisé</span>
            <span className="ui-num">{enMo(espace.utilise)} sur {enMo(espace.quota)}</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--ui-bg-hover)' }} aria-hidden="true">
            <div
              style={{
                width: `${part}%`,
                height: '100%',
                borderRadius: 3,
                background: part > 90 ? 'var(--ui-danger)' : 'var(--ui-accent)',
              }}
            />
          </div>
        </div>
      )}

      {!ouvert ? (
        <button
          type="button"
          className="ui-btn ui-btn-ghost ui-focusable"
          style={{ color: 'var(--ui-danger)' }}
          onClick={() => setOuvert(true)}
        >
          Supprimer mon compte
        </button>
      ) : (
        <div className="space-y-2 p-3" style={{ border: '1px solid var(--ui-danger)', borderRadius: 'var(--ui-radius)' }}>
          <p className="ui-t" style={{ fontSize: 'var(--ui-fs-sm)' }}>
            Vos jeux de données, analyses et fichiers seront effacés définitivement.
            {avecMotDePasse ? ' Entrez votre mot de passe pour confirmer.' : ' Écrivez SUPPRIMER pour confirmer.'}
          </p>
          <input
            className="ui-input w-full"
            style={{ maxWidth: 360 }}
            type={avecMotDePasse ? 'password' : 'text'}
            value={saisie}
            onChange={e => setSaisie(e.target.value)}
            aria-label={avecMotDePasse ? 'Mot de passe' : 'Confirmation'}
            autoComplete={avecMotDePasse ? 'current-password' : 'off'}
          />
          {erreur && (
            <p role="alert" style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-fs-sm)' }}>
              {erreur}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="ui-btn ui-focusable"
              onClick={() => {
                setOuvert(false);
                setSaisie('');
                setErreur(null);
              }}
            >
              Annuler
            </button>
            <button
              type="button"
              className="ui-btn ui-focusable"
              style={{ background: 'var(--ui-danger)', color: '#fff', borderColor: 'var(--ui-danger)' }}
              disabled={envoi || saisie.length === 0}
              onClick={supprimer}
            >
              {envoi ? 'Suppression…' : 'Supprimer définitivement'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
