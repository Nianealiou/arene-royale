# Arène Royale v7 — corrections techniques

## Corrections appliquées
- Mise à jour des matrices monde avant le calcul de l'orientation du torse et des épaules dans la correction procédurale.
- Déplacement du joueur découpé en sous-étapes (balayage de capsule) afin de réduire le passage à travers les murs et bâtiments lors des déplacements rapides ou des chutes de FPS.
- Résolution horizontale séparée sur X et Z pour améliorer le glissement le long des obstacles.
- Conservation d'une tentative de franchissement des petites marches.
- Cache du Service Worker versionné et activation de la nouvelle version après action de l'utilisateur.
- Boutons de mise à jour et d'installation PWA.

## Limites de validation
Les vérifications statiques et de syntaxe ne remplacent pas un test sur téléphone. Les collisions dépendent aussi de la géométrie réelle des fichiers GLB et doivent être testées sur chacune des cinq cartes. Le bouton d'installation propose l'installation PWA ; il ne fabrique pas un APK Android natif.
