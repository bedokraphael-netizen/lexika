/**
 * Themed boosters. Each theme is a set of French Wikipedia portals: an article belongs to a theme
 * when it carries one of these "Portail …" banners (CirrusSearch `hastemplate:`), which is how
 * Wikipedia editors themselves classify articles.
 */
import type { PackDef } from './types';

export interface Theme { id: string; name: string; templates: string[]; palette: PackDef['palette'] }

export const THEMES: Theme[] = [
  { id: 'sport', name: 'Sport', palette: { a: '#12935f', b: '#03231a', ink: '#8dffc9' },
    templates: ['Portail football', 'Portail sport', 'Portail tennis', 'Portail rugby à XV', 'Portail basket-ball', 'Portail cyclisme', 'Portail athlétisme', 'Portail Jeux olympiques', 'Portail Formule 1'] },
  { id: 'cinema', name: 'Cinéma', palette: { a: '#b3132b', b: '#1a0207', ink: '#ffb3be' },
    templates: ['Portail cinéma', 'Portail cinéma américain', 'Portail cinéma français', 'Portail séries télévisées', 'Portail animation'] },
  { id: 'musique', name: 'Musique', palette: { a: '#c2187a', b: '#24021a', ink: '#ffa6dd' },
    templates: ['Portail musique', 'Portail rock', 'Portail hip-hop', 'Portail chanson', 'Portail musique classique'] },
  { id: 'nature', name: 'Nature', palette: { a: '#3f8f2a', b: '#0b2006', ink: '#c9f59a' },
    templates: ['Portail zoologie', 'Portail mammifères', 'Portail botanique', 'Portail entomologie', 'Portail montagne', 'Portail paléontologie'] },
  { id: 'espace', name: 'Espace & sciences', palette: { a: '#2b2f9e', b: '#05061f', ink: '#9fb2ff' },
    templates: ['Portail astronomie', 'Portail physique', 'Portail chimie', 'Portail informatique', 'Portail aéronautique'] },
  { id: 'histoire', name: 'Histoire', palette: { a: '#8a5a22', b: '#1e1004', ink: '#ffd59a' },
    templates: ['Portail histoire', 'Portail Moyen Âge', 'Portail Rome antique', 'Portail Égypte antique', 'Portail Premier Empire', 'Portail Renaissance'] },
  { id: 'arts', name: 'Arts & lettres', palette: { a: '#6b3fa0', b: '#170a26', ink: '#e3c8ff' },
    templates: ['Portail peinture', 'Portail sculpture', 'Portail littérature'] },
  { id: 'monde', name: 'Monde & voyages', palette: { a: '#0f7fa8', b: '#021a24', ink: '#9fe6ff' },
    templates: ['Portail géographie', 'Portail îles', 'Portail architecture et urbanisme'] },
  { id: 'jeux', name: 'Jeux vidéo', palette: { a: '#3a1fb0', b: '#0a0430', ink: '#7dfff0' },
    templates: ['Portail jeu vidéo'] },
  { id: 'gastronomie', name: 'Gastronomie', palette: { a: '#c85a12', b: '#2a0e02', ink: '#ffc58f' },
    templates: ['Portail alimentation et gastronomie', 'Portail vin'] },
];

export const themeById = (id: string) => THEMES.find((t) => t.id === id);
