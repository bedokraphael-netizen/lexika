# Lexika

Jeu de cartes à collectionner où chaque carte est un vrai article de Wikipédia en français :
sa photo, sa première phrase, sa description Wikidata — et une rareté fixée par le nombre de
lectures de l’article sur les 60 derniers jours.

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests unitaires (Vitest)
npm run build    # vérification des types + build de production dans dist/
```

Le dépôt se publie tout seul sur GitHub Pages à chaque push sur `main`
(`.github/workflows/deploy.yml` ; dans *Settings → Pages*, choisir la source « GitHub Actions »).

## Architecture

```
src/
  domain/     types et règles pures (raretés, taux, statistiques)
  wiki/       accès Wikipédia : http (timeouts, reprises, file d’attente), api (Action API +
              API REST des pages vues), cache (mémoire bornée + IndexedDB), pools (tirages
              pré-chargés par rareté), text (première phrase propre)
  state/      store (sauvegarde locale, boosters, réserve, forge, missions, succès), market
              (enchères et acheteurs simulés, séquestre), cards (pont cache → signaux)
  ui/         components (Card, Img, VirtualGrid, Sheet…), screens, opening (booster 3D
              three.js + révélation), tilt (une seule boucle rAF pour tous les reflets)
  styles/     tokens, carte (en unités cqw : proportions identiques à toutes les tailles), app
tests/        Vitest + jsdom
look/         captures d’écran hors ligne (Playwright + données Wikipédia figées)
```

Principes : aucune liste n’affiche plus que les lignes visibles (grille virtualisée) ; les
images arrivent au moment où elles entrent à l’écran, dans la taille de vignette Wikimedia
adaptée ; une photo n’est jamais recadrée au point de couper son sujet (elle est affichée en
entier sur un fond flouté d’elle-même) ; les animations n’utilisent que `transform`, `opacity`
et des variables CSS ; three.js est chargé à part, l’interface est utilisable avant.

Textes et images : Wikipédia et Wikimedia Commons, licence CC BY-SA 4.0. Lexika n’est pas
affilié à la Wikimedia Foundation.
