/**
 * Placement de l'enregistreur sous le bloc où le texte s'insère, comme un
 * bloc du document, sans en faire partie : rien n'est enregistré ni partagé.
 * Les blocs suivants sont écartés par une règle CSS (aucune modification du
 * DOM géré par l'éditeur).
 */

/** Ce dont le placement a besoin dans l'éditeur. */
export interface EditeurPlacable {
  getTextCursorPosition: () => { block: { id: string } };
  domElement?: HTMLElement;
}

export interface Placement {
  /** Enregistreur entier (bloc gris et panneau) : sa hauteur est réservée. */
  capsule: HTMLDivElement;
  espace: HTMLStyleElement;
  /** Vrai juste après une insertion : la page suit le texte qui grandit. */
  suivre: { current: boolean };
}

const ECART = 6;

/** Bloc (élément extérieur) qui contient le curseur. */
const blocDuCurseur = (editor: EditeurPlacable) => {
  try {
    const id = editor.getTextCursorPosition().block.id;
    const element = editor.domElement?.querySelector<HTMLElement>(
      `.bn-block-outer[data-id="${CSS.escape(id)}"]`,
    );
    return element ? { id, element } : null;
  } catch {
    return null;
  }
};

/** Premier parent qui fait défiler la page du document. */
const parentDefilant = (element: HTMLElement) => {
  let courant = element.parentElement;
  while (courant) {
    const { overflowY } = getComputedStyle(courant);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      courant.scrollHeight > courant.clientHeight
    ) {
      return courant;
    }
    courant = courant.parentElement;
  }
  return null;
};

export const placerSousLeCurseur = (
  editor: EditeurPlacable,
  { capsule, espace, suivre }: Placement,
) => {
  const cible = blocDuCurseur(editor);
  if (!cible) {
    return;
  }
  const texte =
    cible.element.querySelector<HTMLElement>('.bn-block-content') ??
    cible.element;
  const zone = texte.getBoundingClientRect();
  const dessous = cible.element.getBoundingClientRect().bottom;
  if (zone.width === 0) {
    return;
  }

  const regle = `.bn-block-outer[data-id="${CSS.escape(cible.id)}"] { margin-bottom: ${
    capsule.offsetHeight + 2 * ECART
  }px !important; }`;
  if (espace.textContent !== regle) {
    espace.textContent = regle;
  }

  const haut = dessous + ECART;
  const defilant = parentDefilant(cible.element);
  const cadre = defilant?.getBoundingClientRect() ?? {
    top: 0,
    bottom: window.innerHeight,
  };

  // Le texte dicté grandit : faire suivre la page, comme pendant la frappe.
  const depasse = haut + capsule.offsetHeight + ECART - cadre.bottom;
  if (suivre.current && depasse > 0 && haut < cadre.bottom) {
    (defilant ?? document.scrollingElement)?.scrollBy({
      top: depasse + 24,
      behavior: 'smooth',
    });
  }
  suivre.current = false;

  capsule.style.left = `${zone.left}px`;
  capsule.style.width = `${zone.width}px`;
  capsule.style.top = `${haut}px`;
  // Ne pas déborder sur l'en-tête quand le bloc remonte hors de la page.
  const coupeHaut = Math.max(0, cadre.top - haut);
  // Sans coupe, l'ombre du panneau reste visible (marge négative).
  const coupeBas = haut + capsule.offsetHeight - cadre.bottom;
  capsule.style.clipPath = `inset(${coupeHaut}px -24px ${
    coupeBas > 0 ? coupeBas : -24
  }px -24px)`;
  capsule.style.visibility = 'visible';
};
