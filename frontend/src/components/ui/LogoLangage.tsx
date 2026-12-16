import python from '../../assets/langages/python.svg';
import r from '../../assets/langages/r.svg';
import jupyter from '../../assets/langages/jupyter.svg';

const LOGOS = { python, r, notebook: jupyter } as const;
export type Langage = keyof typeof LOGOS;

/** Logo officiel d'un langage d'export (fichiers d'origine, non retouchés). Décoratif : le libellé suit toujours. */
export function LogoLangage({ langage, taille = 14 }: { langage: Langage; taille?: number }) {
  return (
    <img
      src={LOGOS[langage]}
      alt=""
      aria-hidden="true"
      width={taille}
      height={taille}
      style={{ width: taille, height: taille, objectFit: 'contain', flexShrink: 0 }}
      draggable={false}
    />
  );
}
