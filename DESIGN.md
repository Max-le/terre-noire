# PharaOS : document de conception

*PharaOS* est un jeu de construction de ville en vue isométrique. Le joueur dirige une
nouvelle cité au bord du Nil. Le titre joue sur « Pharaon ». La ville vit de la « terre noire » (*Kemet*) : le limon déposé
chaque année par la crue, sans lequel il n'y a pas de récolte.

## Les quatre idées du jeu

1. **La crue donne le rythme.** Une seule récolte par an. Sa taille dépend de la hauteur de la
   crue, annoncée à l'avance avec une marge d'erreur. Il faut décider avant de savoir.
2. **Tout se déplace à pied.** Biens et services passent par les routes. La distance compte.
3. **Tout s'explique.** Chaque maison dit ce qui lui manque, depuis quand, et ce qu'elle risque.
4. **Aucune erreur n'est définitive tout de suite.** Une famine ou une dette se rattrape. On ne
   perd qu'après plusieurs mois d'avertissements.

## Le temps

| Unité | Durée en jeu | Durée réelle (vitesse 1) |
|---|---|---|
| Tick | pas de simulation fixe | 80 ms |
| Jour | 8 ticks | 0,64 s |
| Mois | 30 jours | 19 s |
| Année | 12 mois | 3 min 50 s |

Trois saisons de quatre mois :

- **Crue** (mois 1 à 4) : la plaine est sous l'eau. Les paysans sont libres pour le chantier.
- **Semailles** (mois 5 à 8) : le blé pousse, à condition que les fermes aient des bras.
- **Moisson** (mois 9 à 12) : récolte au mois 10, transport vers les greniers, puis annonce de la
  crue suivante.

## La crue

Elle se mesure en coudées, comme sur un nilomètre. Chaque case de plaine a une hauteur (11 à 16) :
la crue doit l'atteindre pour la fertiliser. Près du fleuve, la terre est sûre par crue faible,
mais noyée par une crue trop forte (18 et plus). Loin du fleuve, c'est l'inverse.
Où placer ses fermes est donc un vrai choix.

## La boucle principale

Terrain à bâtir → habitants → travailleurs → fermes → greniers → marchés → maisons nourries →
maisons plus grandes → plus d'habitants → plus de bouches à nourrir.

Les freins : l'argent, les bras, la terre fertile, la distance et la crue.

## Les maisons

Chaque niveau ajoute un seul besoin, pour que la cause d'un progrès ou d'un recul soit lisible.

| Niveau | Nom | Besoin ajouté |
|---|---|---|
| 1 | Abri de roseaux | aucun |
| 2 | Hutte de torchis | eau d'un puits |
| 3 | Maison de briques | nourriture |
| 4 | Maison blanchie | passage d'un prêtre |
| 5 | Maison à étage | poterie |
| 6 | Belle demeure | passage d'un médecin et deux aliments |
| 7 | Villa | cadre de vie agréable et papyrus |

Un besoin satisfait assez longtemps fait monter la maison. Un besoin perdu ouvre un délai affiché,
puis la maison redescend.

## Les marcheurs

Ils suivent les routes. Un marcheur de service ne tire pas son chemin au hasard : il part vers la
maison à sa portée qui attend depuis le plus longtemps, sert tout ce qu'il croise, puis continue
tant qu'il lui reste des pas. Une maison à portée finit toujours par être servie. La limite est le
temps : trop de maisons pour un seul marché, et les passages s'espacent.

## Dangers

- **Feu** : le risque monte dans chaque bâtiment, la ronde du garde du feu le fait baisser.
- **Maladie** : elle vient avec le manque d'eau, de nourriture et de soins.
- **Dieux** : la faveur dépend des temples et des fêtes. Elle pousse la crue vers le bon niveau, ou
  vers les extrêmes.

## Rencontres

De temps en temps, un imprévu demande une réponse : nomades, sauterelles, messager du palais, maître
artisan, veau sacré, barge échouée, fièvre. Deux réponses, dont le prix et l'effet sont écrits avant de
choisir. Le jeu ne s'arrête pas : attendre est aussi une réponse.

## Argent

Le palais verse une dotation, plafonnée. Le reste vient des impôts (là où un scribe passe), des caravanes
des cités voisines, et du grain vendu au palais.

## Ce que l'on voit

La lecture prime. Un problème se voit d'abord sur la carte (pastille, maison qui décline), puis s'explique
sur la fiche, puis se retrouve au conseil. Les saisons se lisent dans le paysage : eau limoneuse, plaine
verte, épis dorés, terre craquelée. Le désert a ses dunes et ses gazelles, l'eau ses ibis et ses crocodiles. L'interface reprend les outils du scribe : papyrus, encre noire, encre
rouge pour les titres et les alertes, et un nilomètre pour la crue.

## Le monument

Une pyramide à degrés, bâtie étage par étage avec la pierre livrée. Le chantier avance surtout
pendant la crue, quand les paysans sont libres.

## Modes

Un tutoriel, trois missions avec conditions de victoire et de défaite, un bac à sable.

## Architecture

- `src/data` : toutes les valeurs d'équilibrage, sans logique.
- `src/sim` : la simulation. Aucun accès au DOM, à PixiJS, à l'horloge ou à `Math.random`.
  Même graine et mêmes ordres au même tick donnent la même ville.
- `src/render` : lit l'état, dessine le monde avec PixiJS (WebGL). Ne modifie jamais l'état.
- `src/ui` : interface Preact en HTML/CSS par-dessus le canvas. Agit seulement par des ordres.
- `src/persistence` : sauvegardes versionnées (IndexedDB, export et import de fichier).
- `src/app` : boucle de jeu, entrées, lien entre les couches.
