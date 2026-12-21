/**
 * Traductions de la page de garde (textes écrits en anglais dans le code,
 * comme dans Docs), ajoutées par addResourceBundle comme pour la dictée.
 */
import { i18n as I18n } from 'i18next';

const FR: Record<string, string> = {
  'Cover page — ministry': 'Page de garde — ministère',
  'Official cover page: header, framed title, date':
    'Page de garde officielle : en-tête, titre encadré, date',
  'Summary of the document': 'Sommaire',
  'List of the headings, always up to date':
    'Liste des titres du document, toujours à jour',
  'The headings of the document will appear here.':
    'Les titres du document s’afficheront ici.',
  'Official templates': 'Modèles officiels',
  'Cover page': 'Page de garde',
  Country: 'Pays',
  Motto: 'Devise',
  'Name of the ministry': 'Nom du ministère',
  'Directorate (optional)': 'Direction (facultatif)',
  'Title of the document': 'Titre du document',
  'Title of the document (Enter: new line)':
    'Titre du document (Entrée : nouvelle ligne)',
  'Untitled document': 'Document sans titre',
  Subtitle: 'Sous-titre',
  'Month year': 'Mois année',
  Logo: 'Logo',
  'Flag of Senegal': 'Drapeau du Sénégal',
  'Change the logo': 'Changer le logo',
  'Uploading…': 'Envoi…',
  Flag: 'Drapeau',
  'Add an image': 'Ajouter une image',
  'Change the image': 'Changer l’image',
  'This file is not an image.': 'Ce fichier n’est pas une image.',
  'Remove the image': 'Retirer l’image',
};

let ajoute = false;

export const ajouterTraductionsPageDeGarde = (i18n: I18n) => {
  if (ajoute || !i18n.addResourceBundle) {
    return;
  }
  i18n.addResourceBundle('fr', 'translation', FR, true, false);
  ajoute = true;
};
