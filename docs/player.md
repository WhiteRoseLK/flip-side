# Platine et lecteur YouTube

![La platine en lecture](screenshots/turntable.jpg)

La musique vient de YouTube, sans compte ni connexion à un service : chaque album de la collection pointe vers une vidéo ou une playlist (`youtube` dans `collection.json`, voir [collection.md](collection.md)).

## Écran de la platine

Le lecteur est une vraie iframe YouTube, placée dans la scène par `CSS3DRenderer` (`src/turntable/turntable.ts`) : elle suit l'écran de la platine quand la caméra bouge.

- La couche HTML est **derrière** le canvas WebGL. À l'emplacement de l'écran, un plan perce le canvas (matériau à opacité 0 sans mélange), ce qui laisse voir l'iframe tout en gardant l'ordre de profondeur : un objet 3D qui passe devant l'écran le cache normalement.
- Une fois le disque sur la platine, plus rien ne passe devant l'écran : le canvas laisse passer le pointeur au-dessus de l'écran et les contrôles du lecteur YouTube deviennent cliquables. Une pause ou une reprise faite depuis le lecteur (ses contrôles, les touches multimédia) fait lever ou poser le bras. Un clic dans le lecteur y déplace le focus clavier ; la page le reprend dès que la souris quitte l'écran, qu'on appuie ailleurs dans la page (au doigt aussi) ou que le disque quitte la platine, pour qu'Espace, Échap et les flèches marchent à nouveau. Au clavier, on peut entrer dans le lecteur avec Tab pendant la lecture et en ressortir avec Maj+Tab ; hors lecture, l'écran est inerte et Tab ne s'y arrête pas.
- Règles de YouTube : le lecteur reste visible pendant la lecture, et la caméra cadre la platine pour que l'écran fasse au moins 200 px de haut (vérifié par un test e2e). Le lecteur est servi par `youtube-nocookie.com`, qui limite le suivi ; le script de l'API vient de `www.youtube.com` et n'est chargé qu'au premier disque posé. La politique de sécurité du contenu n'autorise que ces deux domaines YouTube (voir [security.md](security.md)).

## Lecture

Le wrapper `src/player/youtube.ts` charge l'API IFrame une seule fois, crée un seul lecteur et met en file les commandes envoyées avant qu'il soit prêt. La platine suit un petit automate (`src/turntable/deck.ts`) piloté par `src/turntable/session.ts` :

| Platine                  | Bras                     | Plateau                | Lecteur                    |
| ------------------------ | ------------------------ | ---------------------- | -------------------------- |
| disque posé (`starting`) | descend                  | accélère à 33 ⅓ tr/min | vidéo chargée sans lecture |
| bras posé (`playing`)    | posé                     | tourne                 | lecture                    |
| bras levé (`paused`)     | levé au-dessus du disque | tourne                 | pause                      |
| fin de piste (`ended`)   | revient au repos         | s'arrête               | —                          |
| erreur (`error`)         | revient au repos         | s'arrête               | message sur l'écran        |
| disque retiré (`empty`)  | au repos                 | arrêté                 | arrêt                      |

Une vidéo que l'éditeur interdit d'intégrer (erreurs 101 / 150) affiche son explication sur l'écran ; il suffit alors de choisir une autre vidéo ou playlist pour cet album.

## Tests

- Unitaires : wrapper (API YouTube simulée), automate de la platine, session (platine et lecteur simulés), animation du disque jusqu'au plateau.
- Avec `prefers-reduced-motion`, le bras et le plateau atteignent leur position environ trois fois plus vite.
- E2E : `e2e/fake-youtube.js` remplace l'API IFrame (route Playwright) pour jouer, mettre en pause, finir et échouer sans réseau.
- Le parcours avec le vrai YouTube se vérifie à la main (voir le GIF du README).
