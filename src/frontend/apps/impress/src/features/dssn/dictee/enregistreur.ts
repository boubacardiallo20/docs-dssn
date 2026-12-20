/**
 * Enregistreur de dictée : capte le micro, découpe aux pauses de la voix et
 * livre chaque morceau en WAV 16 kHz mono (voir dssn/DICTEE.md).
 *
 * - une trame = 20 ms ; une trame « parle » si son niveau dépasse 3 fois le
 *   bruit de fond (mesuré en continu) ;
 * - coupe après 0,6 s de silence si le morceau contient au moins 0,4 s de voix ;
 * - coupe de force avant la fenêtre de Whisper, au moment le plus calme des
 *   2 dernières secondes ;
 * - un morceau sans voix n'est jamais envoyé.
 */

const FREQUENCE = 16000;
const TRAME = 320; // 20 ms à 16 kHz
const SECONDES_TRAME = TRAME / FREQUENCE;
const PAUSE_TRAMES = 30; // 0,6 s
const VOIX_MIN_TRAMES = 20; // 0,4 s
const PREROLL_TRAMES = 15; // 0,3 s gardées avant le début de la voix
const RECHERCHE_CALME_TRAMES = 100; // 2 s
const SEUIL_MIN = 0.012;

export interface MorceauAudio {
  index: number;
  wav: Blob;
  duree: number;
}

export interface OptionsEnregistreur {
  morceauMaxSecondes: number;
  onNiveau: (niveau: number) => void;
  onMorceau: (morceau: MorceauAudio) => void;
  onFin: () => void;
}

const CODE_WORKLET = `
class CaptureDSSN extends AudioWorkletProcessor {
  process(entrees) {
    const canal = entrees[0] && entrees[0][0];
    if (canal) this.port.postMessage(canal.slice(0));
    return true;
  }
}
registerProcessor('capture-dssn', CaptureDSSN);
`;

export class Enregistreur {
  private options: OptionsEnregistreur;
  private contexte?: AudioContext;
  private flux?: MediaStream;
  private noeuds: AudioNode[] = [];
  // Rééchantillonnage vers 16 kHz (moyenne glissante).
  private ratio = 3;
  private phase = 0;
  private somme = 0;
  private nb = 0;
  private enAttente: number[] = [];
  // Morceau en cours.
  private trames: Float32Array[] = [];
  private niveaux: number[] = [];
  private voix: boolean[] = [];
  private silence = 0;
  private plancher = 0.004;
  private index = 0;
  // Fin demandée (limite de la partie atteinte).
  private finDemandee = false;
  private tramesDepuisDemande = 0;
  private toleranceTrames = 250;
  private termine = false;

  constructor(options: OptionsEnregistreur) {
    this.options = options;
  }

  async demarrer() {
    this.flux = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    if (this.termine) {
      // Annulé pendant la demande d'autorisation : ne pas garder le micro.
      this.flux.getTracks().forEach((piste) => piste.stop());
      return;
    }
    const contexte = new AudioContext();
    this.contexte = contexte;
    this.ratio = contexte.sampleRate / FREQUENCE;
    const source = contexte.createMediaStreamSource(this.flux);
    // Sortie muette : le graphe doit aller jusqu'aux haut-parleurs pour tourner.
    const muet = contexte.createGain();
    muet.gain.value = 0;
    muet.connect(contexte.destination);

    let capture: AudioNode;
    try {
      const url = URL.createObjectURL(
        new Blob([CODE_WORKLET], { type: 'application/javascript' }),
      );
      await contexte.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const worklet = new AudioWorkletNode(contexte, 'capture-dssn');
      worklet.port.onmessage = (e: MessageEvent<Float32Array>) =>
        this.recevoir(e.data);
      capture = worklet;
    } catch {
      // Navigateur ou politique de sécurité sans AudioWorklet : solution ancienne.
      const processeur = contexte.createScriptProcessor(4096, 1, 1);
      processeur.onaudioprocess = (e) =>
        this.recevoir(e.inputBuffer.getChannelData(0).slice());
      capture = processeur;
    }
    source.connect(capture);
    capture.connect(muet);
    this.noeuds = [source, capture, muet];
  }

  /** Limite de la partie atteinte : finir à la prochaine pause (5 s au plus). */
  demanderFin(toleranceSecondes = 5) {
    this.finDemandee = true;
    this.toleranceTrames = Math.round(toleranceSecondes / SECONDES_TRAME);
    if (!this.voix.some(Boolean)) {
      this.arreter();
    }
  }

  /** Arrêt par l'utilisateur : le dernier morceau est envoyé. */
  arreter() {
    this.couper(this.trames.length);
    this.terminer();
  }

  /** Annulation : rien de ce qui n'est pas encore envoyé ne part. */
  annuler() {
    this.trames = [];
    this.niveaux = [];
    this.voix = [];
    this.terminer();
  }

  private terminer() {
    if (this.termine) {
      return;
    }
    this.termine = true;
    this.noeuds.forEach((n) => n.disconnect());
    this.flux?.getTracks().forEach((piste) => piste.stop());
    void this.contexte?.close();
    this.options.onNiveau(0);
    this.options.onFin();
  }

  private recevoir(entree: Float32Array) {
    if (this.termine) {
      return;
    }
    for (const x of entree) {
      this.somme += x;
      this.nb += 1;
      this.phase += 1;
      if (this.phase >= this.ratio) {
        this.enAttente.push(this.somme / this.nb);
        this.phase -= this.ratio;
        this.somme = 0;
        this.nb = 0;
      }
    }
    while (this.enAttente.length >= TRAME && !this.termine) {
      this.traiterTrame(Float32Array.from(this.enAttente.splice(0, TRAME)));
    }
  }

  private traiterTrame(trame: Float32Array) {
    let carres = 0;
    for (const v of trame) {
      carres += v * v;
    }
    const niveau = Math.sqrt(carres / trame.length);
    this.options.onNiveau(Math.min(1, niveau * 9));

    // Bruit de fond : descend vite, remonte lentement.
    this.plancher =
      niveau < this.plancher
        ? this.plancher * 0.9 + niveau * 0.1
        : Math.min(this.plancher * 1.002, 0.05);
    const parle = niveau > Math.max(SEUIL_MIN, this.plancher * 3);
    const dejaVoix = this.voix.some(Boolean);

    this.trames.push(trame);
    this.niveaux.push(niveau);
    this.voix.push(parle);
    this.silence = parle ? 0 : this.silence + 1;

    if (!dejaVoix && !parle) {
      // Avant la voix : ne garder qu'un court élan.
      if (this.trames.length > PREROLL_TRAMES) {
        this.trames.shift();
        this.niveaux.shift();
        this.voix.shift();
      }
      return;
    }

    if (this.finDemandee) {
      this.tramesDepuisDemande += 1;
      if (
        this.silence >= PAUSE_TRAMES ||
        this.tramesDepuisDemande >= this.toleranceTrames
      ) {
        this.arreter();
      }
      return;
    }

    const tramesVoix = this.voix.filter(Boolean).length;
    if (this.silence >= PAUSE_TRAMES && tramesVoix >= VOIX_MIN_TRAMES) {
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

  /** Envoie les `jusqua` premières trames si elles contiennent de la voix. */
  private couper(jusqua: number) {
    const trames = this.trames.splice(0, jusqua);
    const voix = this.voix.splice(0, jusqua);
    this.niveaux.splice(0, jusqua);
    this.silence = 0;
    if (voix.filter(Boolean).length < 8) {
      return;
    }
    this.options.onMorceau({
      index: this.index++,
      wav: encoderWav(trames),
      duree: trames.length * SECONDES_TRAME,
    });
  }
}

/** WAV PCM 16 bits mono 16 kHz. */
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
