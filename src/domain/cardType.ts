/**
 * Card "types", like the energy types of a collectible card game: each article gets one from its
 * Wikidata description (and first sentence), and the type sets the card's colours and badge.
 */
export type CardType = 'sport' | 'culture' | 'science' | 'nature' | 'histoire' | 'lieu' | 'personne' | 'savoir';

export const TYPES: Record<CardType, { name: string; color: string; dark: string; light: string }> = {
  personne: { name: 'Personnalité', color: '#ff8a3d', dark: '#9c3f0c', light: '#ffe2cc' },
  lieu: { name: 'Lieu', color: '#16b3a4', dark: '#075e57', light: '#cdf3ef' },
  nature: { name: 'Nature', color: '#46b34a', dark: '#1f6623', light: '#d9f2d6' },
  science: { name: 'Sciences', color: '#3d7bff', dark: '#173f9e', light: '#d6e3ff' },
  culture: { name: 'Culture', color: '#e23f97', dark: '#871853', light: '#ffd6ec' },
  histoire: { name: 'Histoire', color: '#d0942a', dark: '#74500c', light: '#f8e6c3' },
  sport: { name: 'Sport', color: '#ff4757', dark: '#9b1422', light: '#ffd5d9' },
  savoir: { name: 'Savoir', color: '#8e74d6', dark: '#4a3591', light: '#e6defb' },
};

const RULES: [CardType, RegExp][] = [
  ['sport', /football|joueu(r|se) de (tennis|basket|rugby|hockey|handball|volley|golf)|athl[eè]te|cycliste|pilote (automobile|de course|de moto|de formule)|boxeu|nageu|judoka|skieu|tennism|entra[iî]neur|olympique|championnat|coupe du monde|club (de|sportif)|équipe (nationale|de)|sportif|sportive|lutteu|escrimeu|gymnaste|marathon|grand prix/],
  ['culture', /acteu|actrice|chanteu|musicien|compositeu|rappeu|groupe (de|musical)|album|chanson|single|\bfilm\b|série (télévisée|d'animation)|téléfilm|roman|écrivain|poète|poétesse|peintre|sculpt|artiste|réalisat|dessinat|bande dessinée|manga|\bœuvre|tableau|jeu vidéo|émission|animat(eur|rice) de|humoriste|dans(eur|euse)|opéra|\bthéâtre|photographe|mannequin|personnage de fiction|youtubeu|vidéaste|livre|disque/],
  ['science', /scientifique|physicien|chimiste|mathématicien|astronome|biologiste|informaticien|inventeu|planète|étoile|galaxie|astéroïde|comète|élément chimique|composé chimique|molécule|théorème|maladie|protéine|\bgène\b|logiciel|langage de programmation|ordinateur|technolog|satellite|fusée|sonde spatiale|avion|automobile|modèle de|marque|entreprise|algorithme|médicament|vaccin|unité de mesure|concept/],
  ['nature', /espèce|genre d|famille d|animal|plante|arbre|oiseau|mammifère|insecte|poisson|reptile|amphibien|champignon|fleur|taxon|race d|minéral|roche|volcan|montagne|sommet|massif|rivière|fleuve|\blac\b|cours d'eau|forêt|parc national|désert|glacier|océan|\bmer\b/],
  ['histoire', /bataille|guerre|siège d|traité|révolution|empire|royaume|dynastie|époque|période|civilisation|ancien(ne)? |siècle|archéolog|château|monument historique|abbaye|cathédrale|église|basilique|pharaon|empereur|\broi\b|\breine\b|pape|chevalier|événement|attentat|élection/],
  ['lieu', /commune|ville|village|pays|capitale|région|département|province|état (des|du|de)|quartier|arrondissement|municipalité|localité|comté|canton|territoire|gare|aéroport|\brue\b|\bplace\b|\bpont\b|bâtiment|édifice|stade|musée|île|archipel|station|métropole|agglomération/],
  ['personne', /\b(homme|femme) (politique|d'affaires|d'état)|personnalité|philosophe|militaire|prince|princesse|journaliste|entrepreneu|ingénieu|médecin|avocat|économiste|religieu|diplomate|aristocrate|noble|explorat|navigat|résistant|syndicaliste|influenceu/],
];

export function cardType(label: string, extract: string): CardType {
  const l = label.toLowerCase();
  for (const [t, rx] of RULES) if (rx.test(l)) return t;
  const first = extract.slice(0, 220).toLowerCase();
  if (/\bnée? (le|en|à|vers)\b/.test(first)) return 'personne';
  for (const [t, rx] of RULES) if (rx.test(first)) return t;
  return 'savoir';
}
