/**
 * Découpage de la dictée aux pauses de la voix (sans dépendance au
 * navigateur : testé dans __tests__/decoupeur.test.ts). Voir dssn/DICTEE.md.
 *
 * - l'audio est ramené à 16 kHz et analysé par trames de 20 ms ;
 * - une trame « parle » si son niveau dépasse SEUIL_RELATIF fois le bruit de
 *   fond, mesuré en continu (il descend vite, remonte lentement) ;
 * - coupe après 0,6 s de silence si le morceau contient au moins 0,4 s de voix ;
 * - coupe de force avant la fenêtre de Whisper, au moment le plus calme des
 *   2 dernières secondes ;
 * - un morceau sans voix n'est jamais livré ;
 * - la limite de la partie est comptée en temps audio : à la limite, la
 *   dictée finit à la prochaine pause, `toleranceSecondes` au plus.
 */

export const FREQUENCE = 16000;
export const TRAME = 320; // 20 ms à 16 kHz
export const SECONDES_TRAME = TRAME / FREQUENCE;
const PAUSE_TRAMES = 30; // 0,6 s
const VOIX_MIN_TRAMES = 20; // 0,4 s de voix pour couper à une pause
const VOIX_MIN_LIVREE = 8; // 0,16 s : en dessous (un clic), rien n'est livré
const PREROLL_TRAMES = 15; // 0,3 s gardées avant le début de la voix
const RECHERCHE_CALME_TRAMES = 100; // 2 s
const SEUIL_MIN = 0.012; // ≈ -38 dBFS
const SEUIL_RELATIF = 3;
const PLANCHER_INITIAL = 0.004;
const PLANCHER_MAX = 0.05;
const PLANCHER_MONTEE = 1.004; // ×2 en ≈ 3,5 s de bruit continu

export interface MorceauAudio {
  index: number;
  wav: Blob;
  duree: number;
}

export interface OptionsDecoupeur {
  morceauMaxSecondes: number;
  partieMaxSecondes: number;
  toleranceSecondes?: number;
  onMorceau: (morceau: MorceauAudio) => void;
  onNiveau?: (niveau: number) => void;
  /** La limite de la partie est atteinte (la barre passe au rouge). */
  onLimite?: () => void;
  /** La partie est finie : plus rien ne sera livré. */
  onFin: () => void;
}

export class Decoupeur {
  private options: OptionsDecoupeur;
  // Rééchantillonnage vers 16 kHz (moyenne glissante).
  private phase = 0;
  private somme = 0;
  private nb = 0;
  private enAttente: number[] = [];
  // Morceau en cours.
  private trames: Float32Array[] = [];
  private niveaux: number[] = [];
  private voix: boolean[] = [];
  private silence = 0;
  private plancher = PLANCHER_INITIAL;
  private index = 0;
  private tramesTotales = 0;
  private voixEntendue = false;
  // Fin de partie.
  private limiteAtteinte = false;
  private tramesDepuisLimite = 0;
  private fini = false;

  constructor(options: OptionsDecoupeur) {
    this.options = options;
  }

  /** Durée d'audio reçue, en secondes. */
  get secondes() {
    return this.tramesTotales * SECONDES_TRAME;
  }

  /** Au moins une trame de voix a été entendue pendant la partie. */
  get aEntenduDeLaVoix() {
    return this.voixEntendue;
  }

  get morceauxLivres() {
    return this.index;
  }

  get termine() {
    return this.fini;
  }

  /** Échantillons bruts du micro, à leur fréquence d'origine. */
  ajouter(entree: Float32Array, frequenceSource: number) {
    if (this.fini) {
      return;
    }
    const ratio = frequenceSource / FREQUENCE;
    for (const x of entree) {
      this.somme += x;
      this.nb += 1;
      this.phase += 1;
      if (this.phase >= ratio) {
        this.enAttente.push(this.somme / this.nb);
        this.phase -= ratio;
        this.somme = 0;
        this.nb = 0;
      }
    }
    while (this.enAttente.length >= TRAME && !this.fini) {
      this.traiterTrame(Float32Array.from(this.enAttente.splice(0, TRAME)));
    }
  }

  /** Arrêt par l'utilisateur : le dernier morceau est livré s'il a de la voix. */
  vider() {
    if (this.fini) {
      return;
    }
    this.couper(this.trames.length);
    this.finir();
  }

  /** Annulation : rien de ce qui n'est pas encore livré ne part. */
  annuler() {
    this.trames = [];
    this.niveaux = [];
    this.voix = [];
    this.finir();
  }

  private finir() {
    if (this.fini) {
      return;
    }
    this.fini = true;
    this.options.onNiveau?.(0);
    this.options.onFin();
  }

  private traiterTrame(trame: Float32Array) {
    this.tramesTotales += 1;
    let carres = 0;
    for (const v of trame) {
      carres += v * v;
    }
    const niveau = Math.sqrt(carres / trame.length);
    this.options.onNiveau?.(Math.min(1, niveau * 9));

    this.plancher =
      niveau < this.plancher
        ? this.plancher * 0.9 + niveau * 0.1
        : Math.min(this.plancher * PLANCHER_MONTEE, PLANCHER_MAX);
    const parle = niveau > Math.max(SEUIL_MIN, this.plancher * SEUIL_RELATIF);
    const dejaVoix = this.voix.some(Boolean);
    this.voixEntendue ||= parle;

    this.trames.push(trame);
    this.niveaux.push(niveau);
    this.voix.push(parle);
    this.silence = parle ? 0 : this.silence + 1;

    if (
      !this.limiteAtteinte &&
      this.secondes >= this.options.partieMaxSecondes
    ) {
      this.limiteAtteinte = true;
      this.options.onLimite?.();
    }

    if (!dejaVoix && !parle) {
      // Avant la voix : ne garder qu'un court élan.
      if (this.trames.length > PREROLL_TRAMES) {
        this.trames.shift();
        this.niveaux.shift();
        this.voix.shift();
      }
      if (this.limiteAtteinte) {
        this.finir();
      }
      return;
    }

    if (this.limiteAtteinte) {
      this.tramesDepuisLimite += 1;
      const tolerance = (this.options.toleranceSecondes ?? 5) / SECONDES_TRAME;
      if (
        this.silence >= PAUSE_TRAMES ||
        this.tramesDepuisLimite >= tolerance
      ) {
        this.vider();
      }
      return;
    }

    const tramesVoix = this.voix.filter(Boolean).length;
    if (this.silence >= PAUSE_TRAMES && tramesVoix >= VOIX_MIN_TRAMES) {
      // Garder 0,2 s de silence en fin de morceau, le reste ouvre le suivant.
      this.couper(this.trames.length - PAUSE_TRAMES + 10);
      return;
    }
    const max = Math.round(
      (this.options.morceauMaxSecondes - 5) / SECONDES_TRAME,
    );
    if (this.trames.length >= max) {
      // Personne ne s'arrête : couper au plus calme des 2 dernières secondes.
      const debut = this.trames.length - RECHERCHE_CALME_TRAMES;
      let calme = debut;
      for (let i = debut; i < this.trames.length; i++) {
        if (this.niveaux[i] < this.niveaux[calme]) {
          calme = i;
        }
      }
      this.couper(calme + 1);
    }
  }

  /** Livre les `jusqua` premières trames si elles contiennent de la voix. */
  private couper(jusqua: number) {
    const trames = this.trames.splice(0, jusqua);
    const voix = this.voix.splice(0, jusqua);
    this.niveaux.splice(0, jusqua);
    this.silence = 0;
    if (voix.filter(Boolean).length < VOIX_MIN_LIVREE) {
      return;
    }
    this.options.onMorceau({
      index: this.index++,
      wav: encoderWav(trames),
      duree: trames.length * SECONDES_TRAME,
    });
  }
}

/** WAV PCM 16 bits mono 16 kHz (valeurs hors [-1, 1] écrêtées). */
export const encoderWav = (trames: Float32Array[]) => {
  const nb = trames.reduce((total, t) => total + t.length, 0);
  const tampon = new ArrayBuffer(44 + nb * 2);
  const vue = new DataView(tampon);
  const ecrire = (pos: number, texte: string) =>
    [...texte].forEach((c, i) => vue.setUint8(pos + i, c.charCodeAt(0)));
  ecrire(0, 'RIFF');
  vue.setUint32(4, 36 + nb * 2, true);
  ecrire(8, 'WAVE');
  ecrire(12, 'fmt ');
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true);
  vue.setUint16(22, 1, true);
  vue.setUint32(24, FREQUENCE, true);
  vue.setUint32(28, FREQUENCE * 2, true);
  vue.setUint16(32, 2, true);
  vue.setUint16(34, 16, true);
  ecrire(36, 'data');
  vue.setUint32(40, nb * 2, true);
  let pos = 44;
  for (const trame of trames) {
    for (const v of trame) {
      const s = Math.max(-1, Math.min(1, v));
      vue.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      pos += 2;
    }
  }
  return new Blob([tampon], { type: 'audio/wav' });
};
