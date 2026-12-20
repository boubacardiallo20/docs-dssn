/**
 * Traductions de la dictée. Comme ailleurs dans Docs, les textes sont écrits
 * en anglais dans le code (t('…')) et traduits ici. Ajoutées avec
 * addResourceBundle, le mécanisme qu'utilise Docs pour ses traductions
 * personnalisées (useCustomTranslations) : translations.json n'est pas modifié.
 */
import { i18n as I18n } from 'i18next';

const FR: Record<string, string> = {
  'Voice dictation': 'Dictée vocale',
  'Dictate with the microphone, as is or translated':
    'Dicter au micro, texte tel quel ou traduit',
  Dictation: 'Dictée',
  'Dictation · part {{part}}': 'Dictée · partie {{part}}',
  'waiting for the microphone…': 'autorisation du micro…',
  'listening…': 'écoute…',
  'waiting for your voice': 'en attente de votre voix',
  '{{seconds}} s left': 'encore {{seconds}} s',
  'limit reached · end of sentence…': 'limite atteinte · fin de phrase…',
  'last transcriptions…': 'dernières transcriptions…',
  'translating…': 'traduction en cours…',
  'inserted ✓': 'insérée ✓',
  interrupted: 'interrompue',
  cancelled: 'annulée',
  'nothing inserted': 'rien d’inséré',
  'Part cancelled: nothing more will be inserted.':
    'Partie annulée : plus rien ne sera inséré.',
  'No words were recognized (noise, music?): speak closer to the microphone.':
    'Aucun mot reconnu (bruit, musique ?) : parlez plus près du micro.',
  Dictate: 'Dicter',
  'Dictate and translate': 'Dicter et traduire',
  'Translate into': 'Traduire en',
  'End the part': 'Terminer la partie',
  'Continue — part {{part}}': 'Continuer — partie {{part}}',
  Close: 'Fermer',
  'Insert as is': 'Insérer tel quel',
  'Speak normally: the text arrives at each pause.':
    'Parlez normalement : le texte arrive à chaque pause.',
  'Speak normally: the part will be translated when you end it.':
    'Parlez normalement : la partie sera traduite quand vous la terminerez.',
  'Allow the microphone if the browser asks.':
    'Autorisez le micro si le navigateur le demande.',
  'Dictation stops at the next pause (5 s at most).':
    'La dictée s’arrête à la prochaine pause (5 s au plus).',
  'The last pieces are coming back…': 'Les derniers morceaux reviennent…',
  'The AI is translating the part…': 'Traduction de la partie par l’IA…',
  'Pieces: {{count}} · {{duration}} of dictation · proofread before validating (Ctrl+Z to undo).':
    'Morceaux : {{count}} · {{duration}} de dictée · relisez avant de valider (Ctrl+Z pour annuler).',
  'No voice was heard: check the microphone (volume, mute), then try again.':
    'Aucune voix entendue : vérifiez le micro (volume, sourdine), puis recommencez.',
  'The microphone was disconnected: the part was stopped.':
    'Le micro a été débranché : la partie est arrêtée.',
  'The microphone is not allowed: allow it in the browser (icon left of the address), then restart the dictation.':
    'Le micro n’est pas autorisé : autorisez-le dans le navigateur (icône à gauche de l’adresse), puis relancez la dictée.',
  'No microphone was found on this computer.':
    'Aucun micro n’a été trouvé sur cet ordinateur.',
  'The microphone could not be started ({{reason}}).':
    'Le micro n’a pas pu démarrer ({{reason}}).',
  'Translation is unavailable for now (AI usage limit?). The dictated text is shown above: “Insert as is” keeps it.':
    'Traduction impossible pour l’instant (limite d’usage de l’IA ?). Le texte dicté est affiché ci-dessus : « Insérer tel quel » le garde.',
  'A piece could not be transcribed.': 'Un morceau n’a pas pu être transcrit.',
  'The transcription service does not respond.':
    'Le service de transcription ne répond pas.',
  'The document can no longer be edited: the dictation was stopped.':
    'Le document n’est plus modifiable : la dictée est arrêtée.',
  'Esc: cancel': 'Échap : annuler',
  'Esc: close': 'Échap : fermer',
  Wolof: 'Wolof',
  English: 'Anglais',
  Arabic: 'Arabe',
  Portuguese: 'Portugais',
  Spanish: 'Espagnol',
};

let ajoutees = false;

/** Ajoute les traductions une fois ; celles déjà définies sont gardées. */
export const ajouterTraductionsDictee = (i18n: I18n) => {
  if (ajoutees || !i18n.addResourceBundle) {
    return;
  }
  ajoutees = true;
  i18n.addResourceBundle('fr', 'translation', FR, true, false);
};
