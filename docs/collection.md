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

L'archive est lente : chaque pochette passe par deux redirections (`coverartarchive.org` → `archive.org/download` → un serveur de stockage `dnXXXX.ca.archive.org`) et met couramment 2 à 10 s, parfois plus, bien que les images ne pèsent que 30 à 160 Ko. Toutes les pochettes sont donc demandées dès que la page a fini de charger, sans attendre qu'un disque soit choisi (une requête par album, mise en cache). Tant que la pochette d'un disque sorti n'est pas arrivée, son recto montre la pochette générée (titre et artiste), remplacée par l'image dès qu'elle arrive.

Les pochettes ne sont pas copiées dans le dépôt ni servies par le site : le Cover Art Archive indique que les images appartiennent à leurs ayants droit, sans licence qui permette de les redistribuer. Le navigateur du visiteur les charge depuis l'archive.

## Ajouter un album

1. Chercher le release group sur MusicBrainz et copier son MBID (dans l'URL `musicbrainz.org/release-group/<mbid>`).
2. Trouver l'album sur YouTube Music et copier l'ID de sa playlist officielle (`OLAK5uy_…`, dans `list=` de l'URL).
3. Ajouter l'entrée, puis lancer `npm test` (validation) et `npm run e2e` (chargement des pochettes).
