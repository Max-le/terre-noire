# Plan

Chaque jalon se termine de la même façon : tests, partie jouée dans le navigateur, corrections, commit.

- [x] **J1. Boucle minimale jouable.** Carte, crue, routes, maisons, puits, fermes, greniers,
      marchés, marcheurs, nourriture, évolution des maisons, interface de base. Joué environ
      10 minutes dans le navigateur, en trois parties. Corrigé grâce à ces parties : démarrage trop
      lent (don de grain, arrivées rapides), rien à décider après la moisson (vente de grain au
      palais), objectifs trop faciles, pas d'avertissement quand la moisson dépasse les greniers.
- [x] **J2. Économie et services.** Argile, poterie, carrière, entrepôt, temple, impôts, garde du
      feu, dispensaire, commerce, feu, maladie, faveur divine, conseillers, calques.
- [x] **J3. Monument et modes.** Pyramide par étapes, trois missions, tutoriel, bac à sable.
- [x] **J4. Sauvegardes.** IndexedDB, version de format, export, import, refus des fichiers invalides.
- [x] **J5. Preuves.** Test Playwright de la mission 1 par l'interface, test d'identité des
      sauvegardes, scène de mesure à 1 000 marcheurs. Mesure faite par Max sur son Mac.
- [x] **J6. Esthétique.** Un vrai chantier, demandé par Max.
  - [x] Décor : falaises naturelles, herbes, eau limoneuse pendant la crue, plaine qui verdit puis
        jaunit, ombres de nuages, reflets, barques, ibis et hippopotames.
  - [x] Vie : paysans aux champs, ouvriers sur le chantier, passants dans les rues.
  - [x] Bâtiments : trois variantes par niveau de maison, stocks visibles, étendards et fumées, rues
        pavées dans les beaux quartiers, pyramide qui monte entre deux étages.
  - [x] Animations : construction, embellissement des maisons, caméra adoucie, gerbes de fête.
  - [x] Interface : papyrus, nilomètre, accueil avec une vraie cité en fond, lettrage dessiné, portraits
        des conseillers, ordres de mission et victoires illustrés, transitions.
  - [x] Son : effets, ambiance et musique, tous synthétisés.
- [x] **J7. Finition.** Équilibrage, rencontres, réglages, essais dans WebKit et Firefox, README.
- [x] **J8. Seconde relecture.** Relecture complète du code et parties 2 et 3 jouées à la main.
  - [x] Pièges supprimés : maison encerclée qui arrêtait l'immigration, caravanes sans destination,
        rencontres payées pour rien, sauterelles qu'on pouvait ignorer, démolition d'un grenier plein.
  - [x] Boucle : marchands coordonnés, prévision de moisson toute l'année, pyramide plus longue.
  - [x] Conseil : cause de chaque recul, charge des marchés, durée et frein du chantier.
  - [x] Décor : dunes, bosquets, crue limoneuse, gazelles, chats, ibis, crocodiles, foule plus variée,
        danseuses et harpistes pendant les fêtes. Mode contemplation.
  - [x] Musique construite sur des thèmes.
  - [x] Preuves : joueur imprévisible, missions 2 et 3 rejouées par l'interface.
- [x] **Après.** Mesure de performance sur le Mac de Max : 60 images par seconde avec 1 027 marcheurs,
      aucune image sautée. Tableau dans le README.

Si le temps manque, l'ordre de priorité est celui de la demande : boucle stable et amusante,
interface claire, contenu, finition visuelle.
