/**
 * The famous articles whose pictures illustrate each booster (they take turns on the pack).
 * Titles are French Wikipedia article titles; every one was checked to have a free picture.
 */
export const PACK_REFERENCES: Record<string, string[]> = {
  classique: ['Tour Eiffel', 'La Joconde', 'Albert Einstein', 'Lune', 'Grande Muraille', 'Statue de la Liberté', 'Léonard de Vinci', 'Pyramides de Gizeh', 'Napoléon Ier', 'Terre'],
  sport: ['Zinédine Zidane', 'Kylian Mbappé', 'Lionel Messi', 'Cristiano Ronaldo', 'Usain Bolt', 'Serena Williams', 'Roger Federer', 'Rafael Nadal', 'Michael Jordan', 'Teddy Riner'],
  cinema: ['Marilyn Monroe', 'Charlie Chaplin', 'Audrey Hepburn', 'Alfred Hitchcock', 'Steven Spielberg', 'Leonardo DiCaprio', 'Brigitte Bardot', 'Jean-Paul Belmondo', 'Meryl Streep', 'Omar Sy'],
  musique: ['The Beatles', 'Michael Jackson', 'Édith Piaf', 'Elvis Presley', 'Wolfgang Amadeus Mozart', 'Ludwig van Beethoven', 'Beyoncé', 'David Bowie', 'Johnny Hallyday', 'Freddie Mercury'],
  nature: ['Lion', 'Tigre', "Éléphant de savane d'Afrique", 'Panda géant', 'Baleine bleue', 'Loup gris', 'Ours blanc', 'Séquoia géant', 'Mont Blanc', 'Forêt amazonienne'],
  espace: ['Lune', 'Mars (planète)', 'Saturne (planète)', 'Terre', 'Soleil', 'Voie lactée', 'Station spatiale internationale', 'Apollo 11', 'Thomas Pesquet', 'Télescope spatial James-Webb'],
  histoire: ['Napoléon Ier', 'Jules César', "Jeanne d'Arc", 'Cléopâtre VII', 'Louis XIV', 'Charles de Gaulle', 'Toutânkhamon', 'Colisée', 'Château de Versailles', 'Abraham Lincoln'],
  arts: ['La Joconde', 'Vincent van Gogh', 'Claude Monet', 'Pablo Picasso', 'Frida Kahlo', 'Le Penseur', 'Victor Hugo', 'Molière', 'William Shakespeare', 'Auguste Rodin'],
  monde: ['Tour Eiffel', 'Taj Mahal', 'Machu Picchu', 'Grande Muraille', 'Statue de la Liberté', 'Pyramides de Gizeh', 'Mont Fuji', 'Venise', 'Opéra de Sydney', 'Colisée'],
  jeux: ['Nintendo Entertainment System', 'Game Boy', 'PlayStation', 'Nintendo Switch', 'Mega Drive', 'Xbox 360', 'PlayStation 5', "Borne d'arcade", 'Shigeru Miyamoto', 'Hideo Kojima'],
  gastronomie: ['Croissant (viennoiserie)', 'Baguette (pain)', 'Pizza', 'Sushi', 'Camembert de Normandie', 'Macaron', 'Champagne (AOC)', 'Crêpe', 'Tarte Tatin', 'Paul Bocuse'],
  rare: ['Diamant', 'Aurore polaire', 'Opale', 'Nébuleuse du Crabe', 'Arc-en-ciel', 'Améthyste', 'Cristal', "Galaxie d'Andromède", 'Émeraude', 'Paon bleu'],
  dore: ['Or', 'Masque funéraire de Toutânkhamon', 'Galerie des Glaces', "Ballon d'or", 'Lingot', 'Trésor', 'Harmandir Sahib', 'Pont du Golden Gate'],
};
