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
