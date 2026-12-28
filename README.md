# Terre Noire

Un jeu de construction de ville au bord du Nil, dans le navigateur. Une seule moisson par an, une crue
que l'on devine sans la connaître, et une cité entière à nourrir jusqu'à la suivante.

![La cité de l'accueil](docs/accueil.jpg)

Jeu original : nom, cartes, textes, dessins et sons ont été créés pour lui. Il n'y a aucun fichier
d'image ni de son importé. Les dessins et la musique sont produits par du code au démarrage.

## Lancer le jeu

Il faut Node.js 22.12 ou plus récent, et un navigateur avec WebGL 2.

```
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée, en général http://localhost:5173.

Pour jouer depuis une autre machine du même réseau, sans rien y installer, lancez ceci sur celle qui a le
projet, puis ouvrez dans l'autre l'adresse « Network » affichée. Le jeu tourne entièrement dans le
navigateur : seule la machine où l'on regarde compte pour la vitesse.

```
npm run lan
```

## Jouer

Commencez par **Premiers pas**, le tutoriel. Il dure environ cinq minutes.

### L'idée

1. Des maisons au bord d'une route attirent des habitants. Un tiers environ travaille.
2. Des bras font tourner les fermes, posées sur la plaine sombre près du fleuve.
3. La moisson tombe au mois 10. Les porteurs la rentrent dans les greniers. Ce qui reste dehors est
   perdu quand l'eau monte, au mois 1.
4. Un marchand sert les maisons à portée de son marché. Nourries, elles grandissent et logent plus de
   monde. Plus de monde, c'est plus de bras, et plus de bouches.

### Le fleuve

La crue se mesure en coudées. Le nilomètre, en bas à droite, montre le niveau du fleuve et la crue
annoncée au mois 11.

| Crue | Effet |
|---|---|
| 12 ou moins | Seules les terres basses, près du fleuve, reçoivent du limon |
| 14 à 17 | Bonne année : presque toute la plaine est fertile |
| 18 et plus | Les fermes basses sont noyées et donnent moitié moins |

Près du fleuve, une ferme craint les fortes crues. Loin du fleuve, elle craint les faibles. Le calque
« Terres et crue » montre la hauteur de chaque case.

### Commandes

| Action | Souris et clavier |
|---|---|
| Se déplacer | glisser la carte, flèches, ZQSD, ou cliquer sur la carte réduite |
| Zoomer | molette, pincement, `+` et `-` |
| Construire | choisir à gauche, puis cliquer. Glisser pour une route, des maisons ou des jardins |
| Ranger l'outil | clic droit ou `Échap` |
| Route, démolir | `R`, `X` |
| Pause, vitesses | `Espace`, `1`, `2`, `3` |
| Conseillers | `C`, ou un clic sur un chiffre de la barre du haut |
| Contempler la ville sans l'interface | `H` |
| Enregistrer, charger | `Ctrl` ou `Cmd` + `S` |

Sur un pavé tactile, les réglages du menu permettent de choisir si le défilement à deux doigts zoome ou déplace la carte.

### Quand quelque chose ne va pas

- Cliquez sur une maison : sa fiche dit ce qui lui manque, pourquoi, et dans combien de jours elle
  change de niveau.
- Le bouton **Conseil** liste les problèmes, les plus graves en premier. Un clic y mène.
- Une erreur de placement se démolit et se rembourse en entier pendant dix jours. Démolir un bâtiment
  habité ou plein demande une confirmation, qui dit ce qui serait perdu.
- Un marché proche de son grenier nourrit environ 300 habitants. Un grenier garde 2 400 grains.
- En cas de disette, un grenier peut acheter du grain au palais. Il peut aussi vendre le surplus.

### Missions

On gagne quand tous les objectifs sont réunis en même temps. On perd si le délai passe, si le trésor
reste en dette une année entière, ou si tous les habitants partent.

| Mission | Objectifs | Délai |
|---|---|---|
| Le premier sillon | 300 habitants, 24 maisons de briques, 1 800 de nourriture en réserve | 8 ans |
| Argile et papyrus | 450 habitants, 12 maisons à étage, 2 500 debens | 10 ans |
| La demeure d'éternité | pyramide achevée, 10 belles demeures, faveur des dieux à 60 | 14 ans |

Le bac à sable propose les trois cartes, tous les bâtiments, sans objectif ni défaite.

![Un quartier de la mission 2](docs/ville.jpg)

La touche `H` masque l'interface. Si la souris se repose, la vue se promène toute seule au-dessus de la ville.

![La même ville en mode contemplation](docs/contemplation.jpg)

## Sauvegardes

Les parties sont enregistrées dans le navigateur (IndexedDB), avec un numéro de version. Le jeu
enregistre aussi tout seul à chaque nouvel an. Une ville s'exporte dans un fichier et se réimporte,
sur la même machine ou une autre. Un fichier abîmé, étranger ou d'une autre version est refusé avec
une explication.

## Mesure de performance

Objectif : au moins 60 images par seconde avec 1 000 marcheurs, sur le Mac de Max, dans une fenêtre
visible.

**Objectif atteint.** Mesure faite par Max sur son Mac, avec la version `a9e104c` :

| Mesure | Valeur |
|---|---|
| Machine | MacBook Air M1 (2020) |
| Navigateur | Chrome 159.0.0.0 |
| Carte graphique | ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version) |
| Fenêtre | 1384 × 823, densité 2 |
| Scène | 1 027 marcheurs, 202 bâtiments, 30 s |
| Moyenne | 60 images par seconde |
| 1 % le plus lent | 56,7 images par seconde |
| Images les plus lentes | 17,8 ms, 17,7 ms, 17,7 ms, 17,7 ms, 17,7 ms |
| Images au-delà de 17,5 ms | 1,6 % |
| Calcul par image | 3,2 ms en moyenne, 7,5 ms au plus |
| Date | 28 décembre 2026 |

L'écran de ce Mac affiche au plus 60 images par seconde, soit une toutes les 16,7 ms. Une image sautée
aurait pris environ 33 ms. La plus lente en a pris 17,8 : aucune n'a été sautée. Le calcul du jeu occupe en
moyenne 3,2 ms sur les 16,7 disponibles, sans compter le dessin par la carte graphique.

Pour refaire la mesure :

```
npm install
npm run bench
```

Sans rien installer sur la machine à mesurer : `npm run lan` sur celle qui a le projet, puis l'adresse
« Network » suivie de `?bench` dans le navigateur de l'autre.

La page s'ouvre : cliquez sur « Lancer la mesure » et laissez la fenêtre visible 35 secondes. La scène
est toujours la même (une grande ville, 1 000 passants plus quelques travailleurs, un trajet de caméra
fixe). Indiquez le modèle de la machine, puis copiez le tableau.

## Tests

| Commande | Ce qu'elle vérifie |
|---|---|
| `npm test` | la simulation, le déterminisme, les sauvegardes, que chaque mission peut être gagnée, et qu'un joueur qui fait n'importe quoi ne casse rien |
| `npm run test:e2e` | le jeu construit, dans Chrome, par les boutons et la souris |
| `npm run test:e2e:long` | les missions 2 et 3 gagnées par l'interface, une vingtaine de minutes sans carte graphique |
| `npm run build` | les types stricts et la version de production |

Les tests Playwright utilisent le Chrome installé. Pour le Chromium de Playwright :
`npx playwright install chromium`, puis `PW_CHANNEL=chromium npm run test:e2e`.

La suite Playwright comprend une partie complète de la mission 1, de l'accueil à la victoire, sans accès
à l'état du jeu. Chaque test échoue si la console affiche une erreur.

## Ce qui manque ou reste faible

- **Performance** : mesurée sur un seul Mac, dans Chrome, avec un écran à 60 images par seconde. Ni Safari,
  ni un écran plus rapide, ni une machine plus ancienne n'ont été mesurés.
- **Son** : aucun humain ne l'a encore écouté. Les niveaux et les durées ont été mesurés, pas le plaisir.
- **Équilibrage** : les trois missions ont été gagnées dans le navigateur par Claude, avec les commandes du
  jeu et sans plan écrit d'avance. La mission 2 a pris 5 ans et 8 mois sur 10, malgré une première année sans
  récolte. La mission 3 a été gagnée dès l'an 5 sur 16 : trop facile. La pyramide demande depuis plus de deux fois
  plus de pierre et de travail, il faut 10 belles demeures au lieu de 6, et le délai est de 14 ans. Avec ces
  réglages, seul le joueur automatique l'a regagnée. Aucune personne n'a encore jugé la difficulté.
- **Navigateurs** : la suite de tests tourne dans Chrome 158. WebKit (le moteur de Safari) et Firefox ont
  été essayés à la main : construire, jouer, enregistrer, recharger. Safari lui-même n'a pas été essayé.
- **Écrans** : prévu pour un ordinateur, confortable à partir de 1280 × 720. La barre du haut se resserre
  jusqu'à 930 pixels de large. Pas de version pour téléphone, et pas de commandes tactiles.
- **Clavier** : les menus se parcourent au clavier, mais placer un bâtiment demande une souris.
- **Contenu** : trois cartes, une seule pyramide, pas de guerre, pas de fêtes de quartier, pas de mission
  aléatoire.
- **Longue partie** : au bac à sable, une grande ville bien tenue finit par ne plus manquer d'argent.
- **Langue** : français seulement. Les textes sont regroupés dans `src/text` pour en ajouter une autre.

## Le code

- `src/data` : toutes les valeurs d'équilibrage (bâtiments, coûts, production, missions, cartes).
- `src/sim` : la simulation, déterministe, à pas fixe, sans aucun lien avec l'affichage.
- `src/render` : le monde, dessiné avec PixiJS en WebGL. `src/render/art` contient les dessins.
- `src/ui` : l'interface, en Preact et CSS.
- `src/persistence`, `src/audio`, `src/app` : sauvegardes, sons, boucle de jeu.
- `tools` : galerie des dessins, cartes en texte, parties automatiques, pour le développement.

Voir aussi [DESIGN.md](DESIGN.md), [DECISIONS.md](DECISIONS.md) et [PLAN.md](PLAN.md).
