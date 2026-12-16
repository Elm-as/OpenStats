import { useState } from 'react';
import { Download } from 'lucide-react';
import { buildApiHeaders, resolveApiV1Url } from '../../lib/apiBase';
import { logout } from '../../lib/saas';
import { useGetEspaceQuery } from '../../store/endpoints/compteEndpoints';
import { enDuree } from '../compte/CompteurFormule';

/** Adresse du site public (politique de confidentialité). */
const SITE_URL = (import.meta.env.VITE_SITE_URL ?? '').replace(/\/+$/, '');

function MotDePasse({ aMotDePasse }: { aMotDePasse: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const envoyer = async () => {
    const rep = await fetch(resolveApiV1Url('/auth/me/mot-de-passe'), {
      method: 'PUT',
      headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ actuel, nouveau }),
    }).catch(() => null);
    if (rep?.ok) {
      setMessage({ ok: true, texte: 'Mot de passe enregistré.' });
      setActuel(''); setNouveau(''); setOuvert(false);
      return;
    }
    const erreur = rep ? (await rep.json().catch(() => null))?.error : null;
    setMessage({ ok: false, texte: erreur ?? 'Le changement a échoué. Réessayez.' });
  };

  if (!ouvert) {
    return (
      <div className="flex items-center gap-3">
        <button type="button" className="ui-btn ui-btn-ghost ui-focusable" onClick={() => { setOuvert(true); setMessage(null); }}>
          {aMotDePasse ? 'Changer de mot de passe' : 'Créer un mot de passe'}
        </button>
        {message && <span style={{ fontSize: 'var(--ui-fs-sm)', color: message.ok ? 'var(--ui-success)' : 'var(--ui-danger)' }}>{message.texte}</span>}
      </div>
    );
  }
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); envoyer(); }}>
      {aMotDePasse && (
        <label className="space-y-1">
          <span className="ui-label block">Mot de passe actuel</span>
          <input className="ui-input" type="password" autoComplete="current-password" value={actuel} onChange={e => setActuel(e.target.value)} />
        </label>
      )}
      <label className="space-y-1">
        <span className="ui-label block">Nouveau (8 caractères au moins)</span>
        <input className="ui-input" type="password" autoComplete="new-password" value={nouveau} onChange={e => setNouveau(e.target.value)} />
      </label>
      <button type="submit" className="ui-btn ui-btn-primary ui-focusable" disabled={nouveau.length < 8}>Enregistrer</button>
      <button type="button" className="ui-btn ui-focusable" onClick={() => setOuvert(false)}>Annuler</button>
      {message && !message.ok && <p role="alert" className="w-full" style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-fs-sm)' }}>{message.texte}</p>}
    </form>
  );
}

function Jauge({ label, valeur, part }: { label: string; valeur: string; part: number }) {
  const p = Math.min(100, Math.max(0, part * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
        <span>{label}</span>
        <span className="ui-num">{valeur}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'var(--ui-bg-hover)' }} aria-hidden="true">
        <div
          style={{
            width: `${p}%`,
            height: '100%',
            borderRadius: 3,
            background: p >= 100 ? 'var(--ui-danger)' : p >= 80 ? 'var(--ui-warning)' : 'var(--ui-accent)',
          }}
        />
      </div>
    </div>
  );
}

const enMo = (octets: number) => {
  const mo = octets / (1024 * 1024);
  return `${mo.toLocaleString('fr-FR', { maximumFractionDigits: mo < 10 ? 1 : 0 })} Mo`;
};

/** Réglages du compte en ligne : espace utilisé, déconnexion, suppression. */
export function CompteEnLigne() {
  const { data: espace } = useGetEspaceQuery();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [exportEnCours, setExportEnCours] = useState(false);
  const [erreurExport, setErreurExport] = useState<string | null>(null);

  const telecharger = async () => {
    setExportEnCours(true);
    setErreurExport(null);
    const rep = await fetch(resolveApiV1Url('/auth/me/export'), { headers: buildApiHeaders() }).catch(() => null);
    setExportEnCours(false);
    if (!rep?.ok) {
      setErreurExport('L’export a échoué. Réessayez dans quelques minutes.');
      return;
    }
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(await rep.blob());
    lien.download = `openstats-export-${new Date().toISOString().slice(0, 10)}.zip`;
    lien.click();
    URL.revokeObjectURL(lien.href);
  };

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
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="ui-t" style={{ fontSize: 'var(--ui-fs-md)', fontWeight: 600 }}>
              Formule {espace.formule.nom}
            </p>
            <span className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
              {espace.formule.fin
                ? `jusqu’au ${new Date(espace.formule.fin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
                : 'gratuite, sans date de fin'}
            </span>
          </div>
          <Jauge
            label="Calcul ce mois-ci"
            valeur={espace.calcul_max_minutes_mois
              ? `${enDuree(espace.calcul_minutes_mois)} sur ${enDuree(espace.calcul_max_minutes_mois)}`
              : enDuree(espace.calcul_minutes_mois)}
            part={espace.calcul_max_minutes_mois ? espace.calcul_minutes_mois / espace.calcul_max_minutes_mois : 0}
          />
          <Jauge
            label="Projets"
            valeur={espace.formule.projets_max
              ? `${espace.formule.projets} sur ${espace.formule.projets_max}`
              : `${espace.formule.projets} (sans limite)`}
            part={espace.formule.projets_max ? espace.formule.projets / espace.formule.projets_max : 0}
          />
          <Jauge label="Espace utilisé" valeur={`${enMo(espace.utilise)} sur ${enMo(espace.quota)}`} part={part / 100} />
          <p className="ui-t-muted" style={{ fontSize: 'var(--ui-fs-sm)' }}>
            Fichiers jusqu’à {espace.formule.fichier_max_mo} Mo
            {espace.formule.calculs_simultanes > 1 ? ` · ${espace.formule.calculs_simultanes} calculs en même temps` : ''}
            {espace.formule.auto_complet ? '' : ' · Auto en Express'}
            . Le calcul repart à zéro le 1er de chaque mois.
          </p>
        </div>
      )}

      <MotDePasse aMotDePasse={avecMotDePasse} />

      <div className="flex flex-wrap items-center gap-2 pt-1" style={{ borderTop: '1px solid var(--ui-border)', paddingTop: 12 }}>
        <button type="button" className="ui-btn ui-focusable" onClick={telecharger} disabled={exportEnCours}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          {exportEnCours ? 'Préparation de l’archive…' : 'Télécharger toutes mes données'}
        </button>
        {SITE_URL && (
          <a className="ui-btn ui-btn-ghost ui-focusable" href={`${SITE_URL}/confidentialite`} target="_blank" rel="noreferrer">
            Politique de confidentialité
          </a>
        )}
      </div>
      {erreurExport && <p role="alert" style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-fs-sm)' }}>{erreurExport}</p>}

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
