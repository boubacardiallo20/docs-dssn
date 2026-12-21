import { useCunninghamTheme } from '@/cunningham';

import accueil from './images/accueil.jpg';

/** Images de Docs redessinées aux couleurs du Sénégal. */
const IMAGES = {
  accueil,
  iconeAnimee: '/assets/dssn/Docs-lottie.json',
};

/** L'image du thème « dssn » s'il est actif, sinon celle de Docs. */
export const useImageDSSN = <T>(nom: keyof typeof IMAGES, origine: T) => {
  const { theme } = useCunninghamTheme();
  return theme === 'dssn' ? (IMAGES[nom] as T) : origine;
};
