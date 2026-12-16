import { useEffect, useRef } from 'react';

interface Props {
  /** Variable CSS qui porte la largeur, par exemple `--os-w-variables`. */
  variable: string;
  defaut: number;
  min?: number;
  max?: number;
  /** Bord du panneau où se trouve la poignée. */
  cote?: 'droite' | 'gauche';
  /** Décalage vers l'extérieur, pour se placer au milieu d'un espacement de grille. */
  decalage?: number;
  label?: string;
}

const CLE = (variable: string) => `openstats_largeur${variable}`;

function appliquer(variable: string, px: number) {
  document.documentElement.style.setProperty(variable, `${Math.round(px)}px`);
}

function lire(variable: string): number | null {
  const v = Number(localStorage.getItem(CLE(variable)));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Poignée posée sur le bord d'un panneau (qui doit être en position relative).
 * On tire pour régler la largeur, double-clic pour revenir à la taille d'origine,
 * flèches gauche et droite au clavier. La largeur est gardée d'une visite à l'autre.
 */
export function PoigneeLargeur({
  variable, defaut, min = 160, max = 640, cote = 'droite', decalage = 0, label = 'Régler la largeur du panneau',
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const memo = lire(variable);
    if (memo) appliquer(variable, Math.min(max, Math.max(min, memo)));
  }, [variable, min, max]);

  const largeurActuelle = () => ref.current?.parentElement?.getBoundingClientRect().width ?? defaut;

  const fixer = (px: number) => {
    const borne = Math.min(max, Math.max(min, px));
    appliquer(variable, borne);
    localStorage.setItem(CLE(variable), String(Math.round(borne)));
  };

  const surAppui = (e: React.PointerEvent) => {
    e.preventDefault();
    const depart = e.clientX;
    const largeur = largeurActuelle();
    const sens = cote === 'droite' ? 1 : -1;
    document.body.classList.add('os-redim-en-cours');
    const bouger = (ev: PointerEvent) => fixer(largeur + sens * (ev.clientX - depart));
    const lacher = () => {
      document.body.classList.remove('os-redim-en-cours');
      window.removeEventListener('pointermove', bouger);
      window.removeEventListener('pointerup', lacher);
    };
    window.addEventListener('pointermove', bouger);
    window.addEventListener('pointerup', lacher);
  };

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Tirer pour régler la largeur (double-clic : taille d'origine)"
      className={`os-poignee os-poignee-${cote} ui-focusable`}
      style={{ [cote === 'droite' ? 'right' : 'left']: -4 - decalage }}
      onPointerDown={surAppui}
      onDoubleClick={() => {
        localStorage.removeItem(CLE(variable));
        document.documentElement.style.removeProperty(variable);
      }}
      onKeyDown={e => {
        const pas = e.shiftKey ? 48 : 16;
        const sens = cote === 'droite' ? 1 : -1;
        if (e.key === 'ArrowRight') { e.preventDefault(); fixer(largeurActuelle() + sens * pas); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); fixer(largeurActuelle() - sens * pas); }
      }}
    />
  );
}
