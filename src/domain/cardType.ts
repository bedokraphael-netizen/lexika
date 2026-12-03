/**
 * Card "types", like the energy types of a collectible card game: each article gets one from its
 * Wikidata description (and first sentence), and the type sets the card's colours and its 3D badge.
 */
export type CardType =
  | 'cinema' | 'musique' | 'arts' | 'jeux' | 'sport' | 'gastronomie'
  | 'science' | 'nature' | 'histoire' | 'lieu' | 'personne' | 'savoir';

export const TYPE_IDS: CardType[] = ['cinema', 'musique', 'arts', 'jeux', 'sport', 'gastronomie', 'science', 'nature', 'histoire', 'lieu', 'personne', 'savoir'];

export const TYPES: Record<CardType, { name: string; color: string; dark: string; light: string }> = {
  cinema: { name: 'Cinéma', color: '#e0283f', dark: '#7a0f1d', light: '#ffd6dc' },
  musique: { name: 'Musique', color: '#d63384', dark: '#74103f', light: '#ffd6ea' },
  arts: { name: 'Arts', color: '#8b5cf6', dark: '#4a2a9a', light: '#e8deff' },
  jeux: { name: 'Jeux vidéo', color: '#19b8cc', dark: '#075d68', light: '#cdf5fa' },
  sport: { name: 'Sport', color: '#ff7a1a', dark: '#923604', light: '#ffe2cc' },
  gastronomie: { name: 'Gastronomie', color: '#e9b419', dark: '#7f5f05', light: '#fff2c2' },
  science: { name: 'Sciences', color: '#3d7bff', dark: '#173f9e', light: '#d8e4ff' },
  nature: { name: 'Nature', color: '#3fae46', dark: '#1d6322', light: '#d8f2d5' },
  histoire: { name: 'Histoire', color: '#b07a3a', dark: '#5c3a12', light: '#f2e2cc' },
  lieu: { name: 'Lieu', color: '#16b3a4', dark: '#075e57', light: '#cdf3ef' },
  personne: { name: 'Personnalité', color: '#ff7f9f', dark: '#9c2f4e', light: '#ffe0e8' },
  savoir: { name: 'Savoir', color: '#5c6bc0', dark: '#283272', light: '#dfe3fa' },
};

const RULES: [CardType, RegExp][] = [
  ['jeux', /jeu vidéo|jeux vidéo|console de jeu|nintendo|playstation|xbox|game designer|développeur de jeux|e-sport|esport/],
  ['cinema', /\bfilm\b|acteu|actrice|réalisat|cinéma|cinéaste|série (télévisée|d'animation)|téléfilm|scénariste|producteur de (cinéma|films)|personnage de fiction|dessin animé|studio d'animation|animat(eur|rice) de télévision|émission de télévision/],
  ['musique', /chanteu|musicien|compositeu|compositrice|rappeu|groupe (de|musical)|album|chanson|single|chef d'orchestre|opéra|\bdj\b|musique|pianiste|guitariste|violoniste|batteu|disque|orchestre|instrument de musique/],
  ['arts', /peintre|sculpt|artiste|écrivain|écrivaine|poète|poétesse|roman|livre|bande dessinée|manga|\bœuvre|tableau|photographe|architecte|dessinat|\bthéâtre|dramaturge|illustrat|musée d'art|mannequin|styliste|couturi/],
  ['gastronomie', /\bplat\b|cuisine|recette|fromage|\bvin\b|vignoble|boisson|pâtisserie|dessert|cuisinier|chef cuisinier|restaurant|\bfruit|légume|épice|aliment|sauce|bière|cocktail|\bpain\b|viennoiserie|spécialité culinaire|gastronom/],
  ['sport', /football|joueu(r|se) de|athl[eè]te|cycliste|pilote (automobile|de course|de moto|de formule)|boxeu|nageu|judoka|skieu|tennism|entra[iî]neur|olympique|championnat|coupe du monde|club (de|sportif)|équipe (nationale|de)|sportif|sportive|lutteu|escrimeu|gymnaste|marathon|grand prix|compétition/],
  ['science', /scientifique|physicien|chimiste|mathématicien|astronome|biologiste|informaticien|inventeu|planète|étoile|galaxie|astéroïde|comète|élément chimique|composé chimique|molécule|théorème|maladie|protéine|\bgène\b|logiciel|langage de programmation|ordinateur|technolog|satellite|fusée|sonde spatiale|avion|automobile|modèle de|entreprise|algorithme|médicament|vaccin|unité de mesure|intelligence artificielle/],
  ['nature', /espèce|genre d|famille d|animal|plante|arbre|oiseau|mammifère|insecte|poisson|reptile|amphibien|champignon|fleur|taxon|race d|minéral|roche|volcan|montagne|sommet|massif|rivière|fleuve|\blac\b|cours d'eau|forêt|parc national|désert|glacier|océan|\bmer\b/],
  ['histoire', /bataille|guerre|siège d|traité|révolution|empire|royaume|dynastie|époque|période|civilisation|ancien(ne)? |siècle|archéolog|château|monument historique|abbaye|cathédrale|église|basilique|pharaon|empereur|\broi\b|\breine\b|pape|chevalier|événement|attentat|élection|prise d'otages|fusillade|manifestation|catastrophe|naufrage|affaire /],
  ['lieu', /commune|ville|village|pays|capitale|région|département|province|état (des|du|de)|quartier|arrondissement|municipalité|localité|comté|canton|territoire|gare|aéroport|\brue\b|\bplace\b|\bpont\b|bâtiment|édifice|stade|musée|île|archipel|station|métropole|agglomération/],
  ['personne', /\b(homme|femme) (politique|d'affaires|d'état)|personnalité|philosophe|militaire|prince|princesse|journaliste|entrepreneu|ingénieu|médecin|avocat|économiste|religieu|diplomate|aristocrate|noble|explorat|navigat|résistant|syndicaliste|influenceu|humoriste/],
];

export function cardType(label: string, extract: string): CardType {
  const l = label.toLowerCase();
  for (const [t, rx] of RULES) if (rx.test(l)) return t;
  const first = extract.slice(0, 220).toLowerCase();
  if (/\bnée? (le|en|à|vers)\b/.test(first)) return 'personne';
  for (const [t, rx] of RULES) if (rx.test(first)) return t;
  return 'savoir';
}
