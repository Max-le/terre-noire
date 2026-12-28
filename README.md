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

**Cette mesure n'a pas encore été faite.** Le jeu a été développé sur un serveur Linux sans écran ni
carte graphique utilisable, où un chiffre n'aurait pas de sens. Pour la faire :

```
npm install
npm run bench
```

Sans rien installer sur le Mac : `npm run lan` sur la machine qui a le projet, puis l'adresse « Network »
suivie de `?bench` dans le navigateur du Mac.

La page s'ouvre : cliquez sur « Lancer la mesure » et laissez la fenêtre visible 35 secondes. La scène
est toujours la même (une grande ville, 1 000 passants plus quelques travailleurs, un trajet de caméra
fixe). Indiquez le modèle du Mac, copiez le tableau et collez-le ici à la place du suivant.

| Mesure | Valeur |
|---|---|
| Machine | à mesurer |
| Navigateur | à mesurer |
| Moyenne | à mesurer |
| Images les plus lentes | à mesurer |

Seul indice disponible : sur le processeur de ce serveur (Intel i5-3320M, 2012), le calcul du jeu prend
environ 6 ms par image dans cette scène, en 1280 × 720, sur les 16,7 ms permises à 60 images par seconde.
Le temps de dessin par la carte graphique n'est pas compris dans ce chiffre.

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

- **Performance sur Mac** : non mesurée, voir plus haut.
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
