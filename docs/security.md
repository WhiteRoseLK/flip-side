# Sécurité

## Politique de sécurité du contenu (CSP)

Le site construit (`npm run build`) porte une Content-Security-Policy dans une balise `<meta>` en tête de `index.html`, ajoutée par un petit plugin Vite (`vite.config.ts`). Le site est hébergé sur GitHub Pages, qui ne permet pas d'envoyer d'en-têtes HTTP : la balise est la seule option. Ses sources (`'self'`) suivent le domaine où le site est servi, sans réglage. Le serveur de développement n'en a pas, car son rechargement à chaud injecte des scripts en ligne que la politique bloquerait.

La politique (`src/security/csp.ts`) n'autorise que ce que l'application charge vraiment :

| Directive                  | Autorisé                                                                    | Pour                                                        |
| -------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `default-src`              | le site lui-même                                                            | tout le reste                                               |
| `script-src`               | le site, `www.youtube.com/iframe_api` et `www.youtube.com/s/player/`        | le script de l'API IFrame YouTube et le script qu'il charge |
| `frame-src`                | `www.youtube-nocookie.com`                                                  | le lecteur                                                  |
| `img-src`                  | le site, `data:`, hôtes de pochettes (`COVER_HOSTS`) et leurs sous-domaines | pochettes, grain du film                                    |
| `style-src`, `connect-src` | le site                                                                     |                                                             |
| `object-src`               | rien                                                                        |                                                             |
| `base-uri`, `form-action`  | rien                                                                        |                                                             |

Aucun script en ligne ni `eval`. YouTube n'est autorisé que sur les chemins exacts de ses scripts, pas sur tout `youtube.com`. Ajouter un hôte de pochettes dans `COVER_HOSTS` l'autorise aussi dans la politique ; les adresses YouTube viennent de `src/player/youtube.ts`. Les images du lecteur (`ytimg.com`) se chargent dans son iframe, hors de la politique de la page.

Limite : `frame-ancestors` (empêcher qu'un autre site intègre Flip Side) ne fonctionne qu'en en-tête HTTP, pas en `<meta>` ; il faudra un hébergeur qui permet les en-têtes pour l'ajouter.

## Vérification

- Tests unitaires de la politique (`src/security/csp.test.ts`).
- E2E (`e2e/csp.spec.ts`) : le site construit porte la politique, et un parcours complet (pochette, lecture) ne déclenche aucune violation ; `e2e/covers.spec.ts` vérifie aussi que les 12 pochettes, redirections comprises, passent sans violation. Les autres tests e2e tournent eux aussi avec la politique active.
- Le vrai YouTube (l'e2e le remplace par un faux) se vérifie à la main sur le build : lecture qui avance, aucune violation.
