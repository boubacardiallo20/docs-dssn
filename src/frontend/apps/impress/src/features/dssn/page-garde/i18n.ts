/**
 * Traductions de la page de garde (textes écrits en anglais dans le code,
 * comme dans Docs), du sommaire et de la numérotation des pages.
 */
import { i18n as I18n } from 'i18next';

import { type Textes, ajouterTraductions } from '../traductions';

const FR: Textes = {
  'Cover page — ministry': 'Page de garde — ministère',
  'Official cover page: header, framed title, date':
    'Page de garde officielle : en-tête, titre encadré, date',
  'Summary of the document': 'Sommaire',
  'List of the headings, always up to date':
    'Liste des titres du document, toujours à jour',
  'The headings of the document will appear here.':
    'Les titres du document s’afficheront ici.',
  'Number the pages': 'Numéroter les pages',
  'Official templates': 'Modèles officiels',
  Country: 'Pays',
  Motto: 'Devise',
  'Name of the ministry': 'Nom du ministère',
  'Directorate (optional)': 'Direction (facultatif)',
  'Title of the document': 'Titre du document',
  'Title of the document (Enter: new line)':
    'Titre du document (Entrée : nouvelle ligne)',
  'Untitled document': 'Document sans titre',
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

const DE: Textes = {
  'Cover page — ministry': 'Deckblatt – Ministerium',
  'Official cover page: header, framed title, date':
    'Offizielles Deckblatt: Kopf, gerahmter Titel, Datum',
  'Summary of the document': 'Inhaltsverzeichnis',
  'List of the headings, always up to date':
    'Liste der Überschriften, immer aktuell',
  'The headings of the document will appear here.':
    'Die Überschriften des Dokuments erscheinen hier.',
  'Number the pages': 'Seiten nummerieren',
  'Official templates': 'Offizielle Vorlagen',
  Country: 'Land',
  Motto: 'Motto',
  'Name of the ministry': 'Name des Ministeriums',
  'Directorate (optional)': 'Direktion (optional)',
  'Title of the document': 'Titel des Dokuments',
  'Title of the document (Enter: new line)':
    'Titel des Dokuments (Eingabetaste: neue Zeile)',
  'Untitled document': 'Unbenanntes Dokument',
  'Month year': 'Monat Jahr',
  Logo: 'Logo',
  'Flag of Senegal': 'Flagge Senegals',
  'Change the logo': 'Logo ändern',
  'Uploading…': 'Wird hochgeladen…',
  Flag: 'Flagge',
  'Add an image': 'Bild hinzufügen',
  'Change the image': 'Bild ändern',
  'This file is not an image.': 'Diese Datei ist kein Bild.',
  'Remove the image': 'Bild entfernen',
};

const NL: Textes = {
  'Cover page — ministry': 'Voorblad – ministerie',
  'Official cover page: header, framed title, date':
    'Officieel voorblad: kop, omkaderde titel, datum',
  'Summary of the document': 'Inhoudsopgave',
  'List of the headings, always up to date':
    'Lijst van de koppen, altijd actueel',
  'The headings of the document will appear here.':
    'De koppen van het document verschijnen hier.',
  'Number the pages': 'Pagina’s nummeren',
  'Official templates': 'Officiële sjablonen',
  Country: 'Land',
  Motto: 'Motto',
  'Name of the ministry': 'Naam van het ministerie',
  'Directorate (optional)': 'Directie (optioneel)',
  'Title of the document': 'Titel van het document',
  'Title of the document (Enter: new line)':
    'Titel van het document (Enter: nieuwe regel)',
  'Untitled document': 'Naamloos document',
  'Month year': 'Maand jaar',
  Logo: 'Logo',
  'Flag of Senegal': 'Vlag van Senegal',
  'Change the logo': 'Logo wijzigen',
  'Uploading…': 'Uploaden…',
  Flag: 'Vlag',
  'Add an image': 'Afbeelding toevoegen',
  'Change the image': 'Afbeelding wijzigen',
  'This file is not an image.': 'Dit bestand is geen afbeelding.',
  'Remove the image': 'Afbeelding verwijderen',
};

const ES: Textes = {
  'Cover page — ministry': 'Portada — ministerio',
  'Official cover page: header, framed title, date':
    'Portada oficial: encabezado, título enmarcado, fecha',
  'Summary of the document': 'Índice',
  'List of the headings, always up to date':
    'Lista de los títulos, siempre actualizada',
  'The headings of the document will appear here.':
    'Los títulos del documento aparecerán aquí.',
  'Number the pages': 'Numerar las páginas',
  'Official templates': 'Plantillas oficiales',
  Country: 'País',
  Motto: 'Lema',
  'Name of the ministry': 'Nombre del ministerio',
  'Directorate (optional)': 'Dirección (opcional)',
  'Title of the document': 'Título del documento',
  'Title of the document (Enter: new line)':
    'Título del documento (Intro: nueva línea)',
  'Untitled document': 'Documento sin título',
  'Month year': 'Mes año',
  Logo: 'Logotipo',
  'Flag of Senegal': 'Bandera de Senegal',
  'Change the logo': 'Cambiar el logotipo',
  'Uploading…': 'Subiendo…',
  Flag: 'Bandera',
  'Add an image': 'Añadir una imagen',
  'Change the image': 'Cambiar la imagen',
  'This file is not an image.': 'Este archivo no es una imagen.',
  'Remove the image': 'Quitar la imagen',
};

/** Langues de l'interface de Docs (l'anglais est dans le code). */
export const TRADUCTIONS = { fr: FR, de: DE, nl: NL, es: ES };

export const ajouterTraductionsPageDeGarde = (i18n: I18n) =>
  ajouterTraductions(i18n, TRADUCTIONS);
