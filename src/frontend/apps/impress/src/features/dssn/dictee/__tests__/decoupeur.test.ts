import { describe, expect, it, vi } from 'vitest';

import {
  Decoupeur,
  FREQUENCE,
  MorceauAudio,
  OptionsDecoupeur,
  encoderWav,
} from '../decoupeur';

/** Générateur pseudo-aléatoire déterministe (mêmes sons à chaque essai). */
const hasard = (graine = 42) => {
  let x = graine;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
};

type Signal = (t: number, alea: () => number) => number;

const silence: Signal = () => 0;
const bruit =
  (amplitude: number): Signal =>
  (_t, alea) =>
    (alea() * 2 - 1) * amplitude;
/** Voix simulée : son harmonique modulé en syllabes (4 par seconde). */
const voix =
  (amplitude: number): Signal =>
  (t) =>
    amplitude *
    (0.35 + 0.65 * Math.abs(Math.sin(2 * Math.PI * 4 * t))) *
    (Math.sin(2 * Math.PI * 180 * t) + 0.5 * Math.sin(2 * Math.PI * 360 * t));
const melange =
  (...signaux: Signal[]): Signal =>
  (t, alea) =>
    signaux.reduce((s, f) => s + f(t, alea), 0);

/** Joue une suite de [signal, secondes] comme le micro (blocs de 128). */
const jouer = (
  decoupeur: Decoupeur,
  sequence: [Signal, number][],
  frequence = 48000,
) => {
  const alea = hasard();
  let t = 0;
  for (const [signal, secondes] of sequence) {
    const total = Math.round(secondes * frequence);
    for (let debut = 0; debut < total; debut += 128) {
      const bloc = new Float32Array(Math.min(128, total - debut));
      for (let i = 0; i < bloc.length; i++) {
        bloc[i] = signal(t, alea);
        t += 1 / frequence;
      }
      decoupeur.ajouter(bloc, frequence);
    }
  }
};

const creer = (options: Partial<OptionsDecoupeur> = {}) => {
  const morceaux: MorceauAudio[] = [];
  const onFin = vi.fn();
  const onLimite = vi.fn();
  const decoupeur = new Decoupeur({
    morceauMaxSecondes: 30,
    partieMaxSecondes: 120,
    onMorceau: (m) => morceaux.push(m),
    onFin,
    onLimite,
    ...options,
  });
  return { decoupeur, morceaux, onFin, onLimite };
};

describe('Decoupeur : sons sans voix', () => {
  it('ne livre rien pour un silence', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [[silence, 10]]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(0);
    expect(decoupeur.aEntenduDeLaVoix).toBe(false);
  });

  it('ne livre rien pour un souffle très faible (-60 dBFS)', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [[bruit(0.002), 10]]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(0);
  });

  it('ne livre rien pour un clic isolé', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [silence, 1],
      [bruit(0.8), 0.06],
      [silence, 2],
    ]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(0);
  });

  it("s'adapte à un bruit de fond constant (ventilateur, -35 dBFS)", () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [[bruit(0.03), 20]]);
    decoupeur.vider();
    // Le bruit peut passer pour de la voix le temps que le plancher monte,
    // mais pas pendant 20 s : au plus quelques secondes livrées.
    const livre = morceaux.reduce((s, m) => s + m.duree, 0);
    expect(livre).toBeLessThan(6);
  });
});

describe('Decoupeur : voix', () => {
  it('coupe une phrase par pause', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [silence, 0.5],
      [voix(0.2), 2.5],
      [silence, 1],
      [voix(0.2), 3],
      [silence, 1],
      [voix(0.2), 2],
      [silence, 1],
    ]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(3);
    morceaux.forEach((m, i) => expect(m.index).toBe(i));
    expect(morceaux[1].duree).toBeGreaterThan(3);
    expect(morceaux[1].duree).toBeLessThan(4);
  });

  it('ne coupe pas sur une respiration courte (0,3 s)', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [voix(0.2), 2],
      [silence, 0.3],
      [voix(0.2), 2],
      [silence, 1],
    ]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(1);
  });

  it('entend une voix basse (-30 dBFS)', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [voix(0.03), 3],
      [silence, 1],
    ]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(1);
  });

  it('entend une voix dans un bruit de fond (≈ 15 dB au-dessus)', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [bruit(0.02), 8],
      [melange(bruit(0.02), voix(0.15)), 3],
      [bruit(0.02), 2],
      [melange(bruit(0.02), voix(0.15)), 3],
      [bruit(0.02), 2],
    ]);
    decoupeur.vider();
    const longs = morceaux.filter((m) => m.duree >= 2.5);
    expect(longs.length).toBeGreaterThanOrEqual(2);
  });

  it('accepte une voix saturée (micro trop près)', () => {
    const { decoupeur, morceaux } = creer();
    jouer(decoupeur, [
      [voix(1.5), 2],
      [silence, 1],
    ]);
    decoupeur.vider();
    expect(morceaux).toHaveLength(1);
  });

  it('coupe de force une parole sans pause avant la fenêtre de Whisper', () => {
    const { decoupeur, morceaux } = creer({ morceauMaxSecondes: 30 });
    jouer(decoupeur, [[voix(0.2), 70]]);
    decoupeur.vider();
    expect(morceaux.length).toBeGreaterThanOrEqual(3);
    morceaux.forEach((m) => expect(m.duree).toBeLessThanOrEqual(25.01));
    const total = morceaux.reduce((s, m) => s + m.duree, 0);
    expect(total).toBeGreaterThan(69);
  });

  it("livre le dernier morceau quand l'agent arrête sans pause", () => {
    const { decoupeur, morceaux, onFin } = creer();
    jouer(decoupeur, [[voix(0.2), 2]]);
    expect(morceaux).toHaveLength(0);
    decoupeur.vider();
    expect(morceaux).toHaveLength(1);
    expect(onFin).toHaveBeenCalledTimes(1);
  });

  it("n'envoie rien après une annulation", () => {
    const { decoupeur, morceaux, onFin } = creer();
    jouer(decoupeur, [[voix(0.2), 2]]);
    decoupeur.annuler();
    jouer(decoupeur, [
      [voix(0.2), 2],
      [silence, 1],
    ]);
    expect(morceaux).toHaveLength(0);
    expect(onFin).toHaveBeenCalledTimes(1);
  });
});

describe('Decoupeur : limite de la partie', () => {
  it('finit à la pause qui suit la limite, sans couper la phrase', () => {
    const { decoupeur, morceaux, onLimite, onFin } = creer({
      partieMaxSecondes: 10,
    });
    jouer(decoupeur, [
      [voix(0.2), 4],
      [silence, 1],
      [voix(0.2), 6.5], // déborde la limite de 1,5 s
      [silence, 1],
      [voix(0.2), 3], // ne doit plus être livré
    ]);
    expect(onLimite).toHaveBeenCalledTimes(1);
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(morceaux).toHaveLength(2);
    expect(decoupeur.secondes).toBeLessThan(12.5);
  });

  it('finit au plus tard après la tolérance si la phrase continue', () => {
    const { decoupeur, onFin } = creer({
      partieMaxSecondes: 10,
      toleranceSecondes: 5,
    });
    jouer(decoupeur, [[voix(0.2), 30]]);
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(decoupeur.secondes).toBeLessThanOrEqual(15.1);
  });

  it('finit tout de suite si la limite tombe dans un silence', () => {
    const { decoupeur, onFin } = creer({ partieMaxSecondes: 5 });
    jouer(decoupeur, [
      [voix(0.2), 2],
      [silence, 10],
    ]);
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(decoupeur.secondes).toBeLessThan(5.1);
  });
});

describe('Decoupeur : fréquences des micros', () => {
  it.each([16000, 44100, 48000])('mesure la bonne durée à %i Hz', (f) => {
    const { decoupeur, morceaux } = creer();
    jouer(
      decoupeur,
      [
        [voix(0.2), 3],
        [silence, 1],
      ],
      f,
    );
    decoupeur.vider();
    expect(decoupeur.secondes).toBeCloseTo(4, 1);
    expect(morceaux).toHaveLength(1);
  });
});

describe('encoderWav', () => {
  it('écrit un WAV PCM 16 bits mono 16 kHz, valeurs écrêtées', async () => {
    const wav = encoderWav([new Float32Array([0, 0.5, -0.5, 2, -2])]);
    const octets = await new Promise<ArrayBuffer>((ok) => {
      const lecteur = new FileReader();
      lecteur.onload = () => ok(lecteur.result as ArrayBuffer);
      lecteur.readAsArrayBuffer(wav);
    });
    const vue = new DataView(octets);
    const texte = (debut: number) =>
      String.fromCharCode(...new Uint8Array(octets, debut, 4));
    expect(texte(0)).toBe('RIFF');
    expect(texte(8)).toBe('WAVE');
    expect(vue.getUint16(22, true)).toBe(1);
    expect(vue.getUint32(24, true)).toBe(FREQUENCE);
    expect(vue.getUint16(34, true)).toBe(16);
    expect(vue.getUint32(40, true)).toBe(10);
    expect(vue.getInt16(44 + 6, true)).toBe(0x7fff);
    expect(vue.getInt16(44 + 8, true)).toBe(-0x8000);
    expect(octets.byteLength).toBe(54);
  });
});
