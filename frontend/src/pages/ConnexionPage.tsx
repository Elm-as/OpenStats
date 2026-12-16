import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { resolveApiV1Url, setAuthToken } from '../lib/apiBase';
import { isLoggedIn } from '../lib/saas';

const SITE_URL = (import.meta.env.VITE_SITE_URL ?? '').replace(/\/+$/, '');

type Etape = 'connexion' | 'inscription' | 'code-email' | 'code-saisie';

const TITRES: Record<Etape, string> = {
  connexion: 'Se connecter',
  inscription: 'Créer un compte gratuit',
  'code-email': 'Recevoir un code par e-mail',
  'code-saisie': 'Entrer le code reçu',
};

async function appeler(chemin: string, corps: object): Promise<{ ok: boolean; data: any }> {
  try {
    const res = await fetch(resolveApiV1Url(chemin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) return { ok: false, data: { error: 'Trop de tentatives. Réessayez dans quelques minutes.' } };
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: 'Serveur injoignable. Vérifiez votre connexion internet.' } };
  }
}

/** Écran unique d'accès au service en ligne : une carte, une action principale à la fois. */
export default function ConnexionPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const retour = (location.state as { from?: string } | null)?.from || '/';

  const [etape, setEtape] = useState<Etape>('connexion');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  if (isLoggedIn()) return <Navigate to={retour} replace />;

  const aller = (suivante: Etape) => {
    setEtape(suivante);
    setErreur(null);
    setInfo(null);
  };

  const ouvrirSession = (token: string) => {
    setAuthToken(token);
    navigate(retour, { replace: true });
  };

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      if (etape === 'connexion' || etape === 'inscription') {
        const chemin = etape === 'connexion' ? '/auth/login' : '/auth/register';
        const { ok, data } = await appeler(chemin, { email, password: motDePasse });
        if (ok && data.token) ouvrirSession(data.token);
        else setErreur(data.error || 'Une erreur est survenue.');
      } else if (etape === 'code-email') {
        const { ok, data } = await appeler('/auth/code/request', { email });
        if (ok) {
          aller('code-saisie');
          setInfo(`Si un compte existe pour ${email}, un code à 6 chiffres vient d'y être envoyé. Il est valable 10 minutes.`);
        } else setErreur(data.error || 'Une erreur est survenue.');
      } else {
        const { ok, data } = await appeler('/auth/code/verify', { email, code: code.trim() });
        if (ok && data.token) ouvrirSession(data.token);
        else setErreur(data.error || 'Code invalide ou expiré.');
      }
    } finally {
      setEnvoi(false);
    }
  };

  const libelleBouton = {
    connexion: 'Se connecter',
    inscription: 'Créer mon compte',
    'code-email': 'Envoyer le code',
    'code-saisie': 'Valider le code',
  }[etape];

  return (
    <main className="min-h-screen flex items-center justify-center p-6" style={{ background: 'var(--ui-bg-frame)' }}>
      <div className="w-full max-w-sm space-y-6">
        <header className="text-center space-y-1">
          <p className="ui-t font-bold" style={{ fontSize: 'var(--ui-fs-xl)' }}>OpenStats</p>
          <p className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
            Analysez vos données dans le navigateur, sans rien installer.
          </p>
        </header>

        <form onSubmit={soumettre} className="ui-panel px-6 py-6 space-y-4" noValidate>
          <h1 className="ui-t font-semibold" style={{ fontSize: 'var(--ui-fs-lg)' }}>{TITRES[etape]}</h1>

          {info && <p role="status" className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>{info}</p>}

          {etape !== 'code-saisie' && (
            <Field label="Adresse e-mail">
              {ids => (
                <Input {...ids} type="email" autoComplete="email" required autoFocus
                  value={email} onChange={e => setEmail(e.target.value)} />
              )}
            </Field>
          )}

          {(etape === 'connexion' || etape === 'inscription') && (
            <Field label="Mot de passe" hint={etape === 'inscription' ? 'Au moins 8 caractères.' : undefined}>
              {ids => (
                <Input {...ids} type="password" required minLength={etape === 'inscription' ? 8 : undefined}
                  autoComplete={etape === 'inscription' ? 'new-password' : 'current-password'}
                  value={motDePasse} onChange={e => setMotDePasse(e.target.value)} />
              )}
            </Field>
          )}

          {etape === 'code-saisie' && (
            <Field label="Code à 6 chiffres">
              {ids => (
                <Input {...ids} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
                  pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
              )}
            </Field>
          )}

          {erreur && <p role="alert" style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-fs-sm)' }}>{erreur}</p>}

          <Button type="submit" fullWidth disabled={envoi}>
            {envoi ? 'Un instant…' : libelleBouton}
          </Button>

          {etape === 'connexion' && (
            <button type="button" className="ui-t-muted underline w-full text-center" style={{ fontSize: 'var(--ui-fs-sm)' }}
              onClick={() => aller('code-email')}>
              Mot de passe oublié ? Recevoir un code par e-mail
            </button>
          )}
          {etape === 'code-saisie' && (
            <button type="button" className="ui-t-muted underline w-full text-center" style={{ fontSize: 'var(--ui-fs-sm)' }}
              onClick={() => aller('code-email')}>
              Je n'ai rien reçu, renvoyer un code
            </button>
          )}
        </form>

        <p className="text-center ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
          {etape === 'inscription' ? (
            <>Déjà un compte ? <button type="button" className="ui-t underline" onClick={() => aller('connexion')}>Se connecter</button></>
          ) : etape === 'connexion' ? (
            <>Pas encore de compte ? <button type="button" className="ui-t underline" onClick={() => aller('inscription')}>Créer un compte gratuit</button></>
          ) : (
            <button type="button" className="ui-t underline" onClick={() => aller('connexion')}>Retour à la connexion</button>
          )}
        </p>
        <p className="text-center ui-t-muted" style={{ fontSize: 'var(--ui-fs-xs)' }}>
          Vos projets ne sont visibles que par vous.
          {SITE_URL && (
            <> <a className="underline" href={`${SITE_URL}/confidentialite`} target="_blank" rel="noreferrer">Confidentialité</a></>
          )}
        </p>
      </div>
    </main>
  );
}
