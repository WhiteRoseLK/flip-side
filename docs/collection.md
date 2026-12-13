# Collection

La collection vit dans `src/data/collection.json` : un tableau d'albums, validé au chargement par `parseCollection` (`src/data/collection.ts`). Une donnée invalide lève une erreur qui liste chaque problème avec l'index de l'album.

| Champ                      | Type                                  | Obligatoire | Rôle                                                                        |
| -------------------------- | ------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `id`                       | texte unique                          | oui         | identifiant stable (`artiste-album`)                                        |
| `artist`, `album`, `genre` | texte (200 caractères max)            | oui         | affichage                                                                   |
| `year`                     | entier entre 1900 et 2100             | oui         | année de sortie                                                             |
| `mbid`                     | UUID                                  | oui         | release group [MusicBrainz](https://musicbrainz.org), sert à la pochette    |
| `youtube`                  | `{ type: "video" \| "playlist", id }` | oui         | source de lecture (ID vidéo de 11 caractères, ou ID de playlist)            |
| `cover`                    | URL `https://`                        | non         | remplace la pochette Cover Art Archive ; hôtes autorisés dans `COVER_HOSTS` |
| `color`                    | `#rrggbb`                             | non         | teinte de la tranche et de la pochette de repli                             |

## Pochettes

Par défaut, la pochette vient du [Cover Art Archive](https://coverartarchive.org) : `https://coverartarchive.org/release-group/<mbid>/front-500`. Les images sont servies avec CORS, donc utilisables comme textures WebGL. Les champs inconnus sont ignorés. Si une image ne charge pas, une pochette de repli est dessinée (aplat de `color`, titre et artiste).

## Ajouter un album

1. Chercher le release group sur MusicBrainz et copier son MBID (dans l'URL `musicbrainz.org/release-group/<mbid>`).
2. Trouver l'album sur YouTube Music et copier l'ID de sa playlist officielle (`OLAK5uy_…`, dans `list=` de l'URL).
3. Ajouter l'entrée, puis lancer `npm test` (validation) et `npm run e2e` (chargement des pochettes).
