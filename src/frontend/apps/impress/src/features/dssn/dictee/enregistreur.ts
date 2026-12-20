/**
 * Enregistreur de dictée : capte le micro et confie l'audio au Decoupeur,
 * qui le coupe aux pauses (voir decoupeur.ts et dssn/DICTEE.md).
 */
import { Decoupeur, OptionsDecoupeur } from './decoupeur';

export type { MorceauAudio } from './decoupeur';

/** Pourquoi la partie s'est terminée. */
export type RaisonFin = 'fin' | 'micro-perdu';

export interface OptionsEnregistreur extends Omit<OptionsDecoupeur, 'onFin'> {
  onFin: (raison: RaisonFin) => void;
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
  private decoupeur: Decoupeur;
  private contexte?: AudioContext;
  private flux?: MediaStream;
  private noeuds: AudioNode[] = [];
  private raison: RaisonFin = 'fin';

  constructor(options: OptionsEnregistreur) {
    this.decoupeur = new Decoupeur({
      ...options,
      onFin: () => {
        this.liberer();
        options.onFin(this.raison);
      },
    });
  }

  /** Durée d'audio enregistrée (temps réel du micro, pas de l'affichage). */
  get secondes() {
    return this.decoupeur.secondes;
  }

  get aEntenduDeLaVoix() {
    return this.decoupeur.aEntenduDeLaVoix;
  }

  async demarrer() {
    const flux = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.flux = flux;
    if (this.decoupeur.termine) {
      // Annulé pendant la demande d'autorisation : ne pas garder le micro.
      this.liberer();
      return;
    }
    // Micro débranché ou coupé par le système : finir proprement la partie.
    flux.getAudioTracks().forEach((piste) =>
      piste.addEventListener('ended', () => {
        this.raison = 'micro-perdu';
        this.decoupeur.vider();
      }),
    );

    const contexte = new AudioContext();
    this.contexte = contexte;
    if (contexte.state === 'suspended') {
      // Certains navigateurs démarrent le son en pause hors geste direct.
      await contexte.resume();
    }
    const source = contexte.createMediaStreamSource(flux);
    // Sortie muette : le graphe doit aller jusqu'aux haut-parleurs pour tourner.
    const muet = contexte.createGain();
    muet.gain.value = 0;
    muet.connect(contexte.destination);

    const recevoir = (donnees: Float32Array) =>
      this.decoupeur.ajouter(donnees, contexte.sampleRate);
    let capture: AudioNode;
    try {
      const url = URL.createObjectURL(
        new Blob([CODE_WORKLET], { type: 'application/javascript' }),
      );
      await contexte.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const worklet = new AudioWorkletNode(contexte, 'capture-dssn');
      worklet.port.onmessage = (e: MessageEvent<Float32Array>) =>
        recevoir(e.data);
      capture = worklet;
    } catch {
      // Navigateur ou politique de sécurité sans AudioWorklet : solution ancienne.
      const processeur = contexte.createScriptProcessor(4096, 1, 1);
      processeur.onaudioprocess = (e) =>
        recevoir(e.inputBuffer.getChannelData(0).slice());
      capture = processeur;
    }
    if (this.decoupeur.termine) {
      this.liberer();
      return;
    }
    source.connect(capture);
    capture.connect(muet);
    this.noeuds = [source, capture, muet];
  }

  /** Arrêt par l'utilisateur : le dernier morceau est envoyé. */
  arreter() {
    this.decoupeur.vider();
  }

  /** Annulation : rien de ce qui n'est pas encore envoyé ne part. */
  annuler() {
    this.decoupeur.annuler();
  }

  /**
   * Rend le micro et le contexte audio. Sans danger si appelé plusieurs
   * fois : l'annulation peut arriver avant que le micro soit obtenu.
   */
  private liberer() {
    this.noeuds.forEach((n) => n.disconnect());
    this.noeuds = [];
    this.flux?.getTracks().forEach((piste) => piste.stop());
    if (this.contexte && this.contexte.state !== 'closed') {
      void this.contexte.close().catch(() => undefined);
    }
  }
}
