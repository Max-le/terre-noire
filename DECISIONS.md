# Décisions

Choix faits sans demander, avec leur raison. Le plus récent en bas.

1. **Nom : « Terre Noire ».** « Akhet », le premier choix, est déjà porté par plusieurs jeux, dont
   un jeu de stratégie sur la crue du Nil.
2. **Langue.** Jeu et documents en français, identifiants de code en anglais. Les textes du jeu sont
   regroupés dans `src/text` pour permettre une autre langue plus tard.
3. **Versions.** TypeScript 7, Vite 8, Vitest 5, PixiJS 8.24, Preact 11, Playwright 1.66, figées par
   `package-lock.json`.
4. **Pas de preset Preact pour Vite.** Il n'apporte ici que le rechargement à chaud des composants,
   au prix de Babel. Le JSX est compilé par Vite directement.
5. **Données en TypeScript.** Les fichiers de `src/data` ne contiennent que des valeurs. Le format
   TypeScript, plutôt que JSON, permet les commentaires et la vérification des types.
6. **Tournées planifiées, pas aléatoires.** Dans le genre, les marcheurs errent au hasard et une
   maison peut décliner par malchance. Ici, une maison à portée est toujours servie : le joueur peut
   comprendre et corriger un problème de service.
7. **Crue en coudées.** L'échelle du nilomètre (12 : disette, 16 : abondance, 18 : désastre) donne
   un nombre simple à comparer avec la hauteur de chaque case.
8. **Mesure de performance sur Mac.** La session de développement tourne sur un serveur Linux sans
   écran ni accélération graphique. La mesure demandée sera faite par Max sur son Mac avec la page
   de test. Aucun chiffre mesuré ailleurs n'est présenté comme équivalent.
9. **Le palais achète et vend du grain.** Ajouté après la première partie : une fois la moisson rentrée, il
   n'y avait plus rien à décider. Vendre finance la croissance mais parie sur la prochaine crue. Acheter
   coûte cher, mais une famine se rattrape toujours.
10. **Service minimum.** Quand les bras manquent, chaque bâtiment garde une personne. Sans cela, la garde
    du feu et les marchés fermaient, et une ville en difficulté ne pouvait plus se relever.
11. **Chaque bien a sa propre réserve dans un entrepôt.** Dans le genre, un entrepôt plein d'argile bloque
    souvent la poterie. Ici, aucun bien ne prend la place d'un autre.
12. **Diagnostic de livraison.** Une rue coupée faisait croire à un entrepôt plein. Le jeu distingue
    maintenant « aucune route », « aucun entrepôt » et « plein », sur la fiche, en pastille et au conseil.
13. **Rencontres.** Sept imprévus à deux réponses, avec prix et effet annoncés. Sans réponse, la seconde
    s'applique après soixante jours. Absents de la mission 1, pour ne pas charger la découverte.
14. **Pas de défaite sans objectif.** Le tutoriel et le bac à sable ne peuvent pas être perdus.
15. **Dotation du palais plafonnée.** Une grande ville doit vivre de ses impôts et de son commerce.
16. **Le grain ne passe pas par les caravanes des cités.** Il se négocie avec le palais, depuis le grenier.
    Cela évite deux circuits pour le même bien.
17. **Sauvegardes vérifiées de bout en bout.** Une empreinte repère les fichiers abîmés. Un contrôle de
    chaque valeur refuse les contenus impossibles, même si l'empreinte est juste. L'identité d'une ville
    après rechargement est testée sur la suite de la partie, pas seulement à l'instant du chargement.
18. **Tests de bout en bout sans accès à l'état.** Le jeu publie seulement la position de la caméra sur le
    canvas. Les tests s'en servent pour viser les cases, comme un joueur vise avec ses yeux.
19. **Shaders dédiés au sol et à l'eau.** Le shader générique de PixiJS lit jusqu'à seize textures par pixel.
    Un shader à une texture pour le sol, et une limite de quatre textures pour les sprites, ont divisé le
    temps de dessin par trois ou plus en rendu logiciel.
20. **Rendu allégé automatique.** Sans carte graphique, l'eau est fixe et les nuages disparaissent.
    `?calm=0` et `?calm=1` forcent l'un ou l'autre mode.
21. **Sons mesurés, pas écoutés.** La machine de développement n'a pas de sortie audio. Chaque effet a été
    rendu hors ligne pour contrôler son niveau, sa durée et l'absence de saturation.
22. **Vie du décor hors simulation.** Passants, ouvriers, barques et oiseaux sont dessinés par la vue. Ils ne
    changent rien à la partie et ne sont pas enregistrés.
