# Scène

Rendu Three.js (`src/scene/stage.ts`) : un mur sombre, un meuble en bois à deux cases (`src/shelf/shelf.ts`), une tranche par album. Le disque sorti (`src/record/`) est décrit plus bas.

## Ambiance

- Lumière tamisée : un spot chaud au-dessus, une faible lumière ambiante ambrée, deux petites lumières sous le plateau du haut.
- Bois, mur et tranches sont des textures générées en canvas (`src/scene/textures.ts`) : seules les pochettes sont téléchargées.
- Vignette et grain sont dessinés en CSS par-dessus le canvas ; le grain s'arrête avec `prefers-reduced-motion`.

## Performance

- Rendu à la demande : une image n'est calculée que quand quelque chose change (survol, animation, pochette chargée, redimensionnement), jamais en boucle continue.
- `pixelRatio` plafonné à 2.
- Chaque pochette est chargée une seule fois, dès que son album est choisi (survol ou flèches), pour être prête quand le disque sort.

## Pochettes

Au démarrage, la collection est validée (`loadCollection`) ; si elle est invalide, un message s'affiche et l'erreur détaillée part dans la console. Une pochette qui ne charge pas est remplacée par une pochette de repli générée (voir [collection.md](collection.md)).

## Sortir un disque

Le disque suit une machine d'états (`src/record/machine.ts`) : `shelf` → `picked` (il sort et vient face à la caméra) → `open` (vinyle sorti) → `returning` → `shelf`. Pour jouer : `open` → `unsleeving` (pochette grande ouverte) → `placing` (vinyle vers le plateau) → `onDeck` ; ranger depuis la platine passe par `unplacing` puis `returning`. Les événements incohérents (sortir un second disque, ranger un disque déjà rangé) sont ignorés.

L'animation est une seule progression de 0 à 1 (`src/record/pose.ts`), découpée en étapes qui se chevauchent : la pochette glisse hors de l'étagère, vole vers la caméra en pivotant pour montrer sa face, marque une pause, puis son bord ouvert s'entrouvre (la pochette reste de face) et le vinyle glisse hors de la pochette. Ranger rejoue la même progression à l'envers. Avec `prefers-reduced-motion`, elle dure 0,5 s au lieu de 2,4 s.

Pendant qu'un disque est sorti, le parcours de l'étagère est suspendu et un panneau affiche artiste, album, année et genre ; une zone `aria-live` annonce le disque sorti aux lecteurs d'écran.

## Jouer un disque

Depuis le disque sorti, « Jouer » enchaîne une seconde progression (`src/record/playPose.ts`) : la pochette s'ouvre en grand et le vinyle sort complètement, puis le vinyle vole jusqu'au plateau en se couchant pendant que la pochette vide se referme et retourne dans l'étagère. La caméra glisse vers la platine. Ranger rejoue tout à l'envers. Détails de la lecture : [player.md](player.md).
