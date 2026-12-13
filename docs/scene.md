# Scène

Rendu Three.js (`src/scene/stage.ts`) : un mur sombre, un meuble en bois à deux cases (`src/shelf/shelf.ts`), une tranche par album et un présentoir qui montre la pochette de l'album choisi.

## Ambiance

- Lumière tamisée : un spot chaud au-dessus, une faible lumière ambiante ambrée, deux petites lumières sous le plateau du haut.
- Bois, mur et tranches sont des textures générées en canvas (`src/scene/textures.ts`) : seules les pochettes sont téléchargées.
- Vignette et grain sont dessinés en CSS par-dessus le canvas ; le grain s'arrête avec `prefers-reduced-motion`.

## Performance

- Rendu à la demande : une image n'est calculée que quand quelque chose change (survol, animation, pochette chargée, redimensionnement), jamais en boucle continue.
- `pixelRatio` plafonné à 2.
- Chaque pochette est chargée une seule fois : celle du premier album au démarrage (pour garnir le présentoir), les autres quand leur album est choisi.

## Pochettes

Au démarrage, la collection est validée (`loadCollection`) ; si elle est invalide, un message s'affiche et l'erreur détaillée part dans la console. Une pochette qui ne charge pas est remplacée par une pochette de repli générée (voir [collection.md](collection.md)).
