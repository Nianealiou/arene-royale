# Arène Royale v7 — corrections techniques

## Corrections intégrées
- Correction de l'orientation procédurale du torse : les rotations sont désormais calculées depuis les orientations monde de la pose animée courante, au lieu de réappliquer la correction sur des os déjà modifiés.
- Déplacement au sol découpé en sous-étapes de collision pour réduire la traversée des murs et bâtiments lors des déplacements rapides.
- Correction du cas de contact exact avec un mur : la capsule est repoussée selon la normale horizontale du triangle, au lieu d’être systématiquement poussée vers le haut.
- Même découpage de déplacement pour les phases de chute/parachute afin de mieux gérer les collisions avec les volumes de la carte.
- Caméra troisième personne : conservation du test de rayon existant contre la géométrie de la carte.
- Ajout d'un contrôle de mise à jour du Service Worker, avec validation manuelle avant activation et rechargement.
- Ajout d'un bouton d'installation PWA lorsque le navigateur le permet, avec instructions Chrome en solution de repli.

## Publication d'une prochaine version GitHub
1. Modifier les fichiers du jeu.
2. Dans `sw.js`, changer la valeur de `V` à chaque publication (identifiant unique, par exemple `ar-v8-20261210`).
3. Dans `index.html`, changer `BUILD` pour qu'il corresponde exactement à cette même valeur.
4. Publier les deux fichiers avec le reste du projet sur la branche GitHub Pages.

Le contrôle distant lit le `sw.js` de la branche par défaut du dépôt `nianealiou/arene-royale`. Si le dépôt ou son nom change, adapter `repo` dans `index.html`.

## Limite de l'installation Android
Le ZIP reçu ne contient aucun fichier APK. Le bouton ajouté installe le jeu comme application web progressive (PWA) depuis Chrome, ce qui crée une icône/raccourci et permet l'ouverture en plein écran. Il ne fabrique ni n'installe un APK Android natif. Pour un véritable APK, il faudra fournir un APK signé et son URL de téléchargement.

## Vérifications effectuées
- Syntaxe JavaScript du moteur validée avec `node --check`.
- Syntaxe du script d'interface validée avec `node --check`.
- Les collisions doivent encore être vérifiées en conditions réelles dans le navigateur sur les cinq cartes et les deux modes de caméra : un contrôle statique ne remplace pas un essai 3D.
