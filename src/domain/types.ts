/** Six rarity tiers, same ladder as the reference game: Commune → Légendaire. */
export type Rarity = 0 | 1 | 2 | 3 | 4 | 5;

/** A card is a snapshot of one Wikipedia article. `id` is the French page id (stable across renames). */
export interface CardData {
  id: number;
  title: string;
  /** Short Wikidata description ("capitale de la France"). */
  label: string;
  /** First sentences of the article intro, plain text. */
  extract: string;
  /** Thumbnail URL on upload.wikimedia.org, or empty when the article has no image. */
  image: string;
  imageW: number;
  imageH: number;
  /** Page views over the last 60 days (the basis of rarity). */
  views: number;
  rarity: Rarity;
  attack: number;
  defense: number;
  hp: number;
  /** Unix ms when this snapshot was fetched. */
  fetchedAt: number;
}

export interface OwnedCard {
  /** Number of copies owned. */
  n: number;
  /** Shiny copies among them. */
  shiny: number;
  firstAt: number;
  locked: boolean;
  fav: boolean;
  folder: string;
}

/** 'classique' | 'rare' | 'dore' or a theme id ('sport', 'cinema'…). */
export type PackKind = string;

export interface PackDef {
  kind: PackKind;
  /** Themed boosters draw only from articles of these Wikipedia portals. */
  theme?: string;
  name: string;
  size: number;
  /** Minimum rarity guaranteed on the last card, if any. */
  guarantee?: Rarity;
  /** Price in coins; classic packs are paid with the booster reserve instead. */
  price: number;
  tagline: string;
  palette: { a: string; b: string; ink: string };
}

export interface PulledCard {
  id: number;
  shiny: boolean;
  isNew: boolean;
}

export interface Auction {
  key: string;
  cardId: number;
  seller: string;
  price: number;
  bids: number;
  endsAt: number;
  /** Who holds the highest bid: 'me' or an NPC name. */
  leader: string;
  /** Coins the player has in escrow on this auction (refunded when outbid). */
  myBid: number;
  /** Ceiling the NPC bidders will go up to. */
  cap: number;
}

export interface Note {
  text: string;
  at: number;
  read: boolean;
}
