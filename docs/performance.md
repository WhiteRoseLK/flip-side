# Mobile et performances

## Mobile et tactile

- **Glisser** horizontalement sur l'étagère fait défiler les disques (un disque tous les 40 px, vers la gauche = suivant) ; un toucher sur une tranche sort le disque. Le geste ne déclenche pas de sortie à la fin d'un glissement (`src/ui/swipe.ts`).
- **Cadrages** (`src/scene/framing.ts`) : chaque vue (étagère, disque tenu, platine) dit ce qu'elle doit montrer en paysage et en portrait, et la caméra recule juste assez pour que tout tienne ; entre les deux (écran presque carré), les cadrages se fondent l'un dans l'autre, et après une rotation la caméra glisse vers le nouveau. En portrait, la caméra cadre la case des tranches et le disque tenu entier. Sur la platine, elle ne recule jamais au point que le lecteur YouTube passe sous 200 px de haut (règle YouTube), en portrait comme en paysage : sur un téléphone couché, elle se rapproche et se centre sur l'écran.
- **Panneau** en bas de l'écran sur petit écran ou en portrait, boutons d'au moins 44 px de haut, aide adaptée au toucher.
- Pendant la lecture, sur tout appareil tactile (y compris un ordinateur à écran tactile), les touchers sur l'écran vont directement au lecteur YouTube ; le bras se pilote par les boutons du panneau.
- Téléphone en paysage : panneau compact.

![Téléphone en paysage](screenshots/mobile-landscape.jpg)

## Performances

- **Ombres** recalculées seulement quand un objet qui en projette bouge (tranche, disque, bras), plus à chaque image d'un plateau qui tourne.
- **Résolution** plafonnée à 1,5× sur écran tactile (2× ailleurs), ombres en 512 px au lieu de 1024, antialiasing coupé sur les écrans à forte densité.
- **Grain** figé sur écran tactile et avec `prefers-reduced-motion` ; la caméra rejoint ses cadrages plus vite en mouvement réduit.
- La première image de la scène est marquée (`performance.mark('flip-side:first-frame')`) pour mesurer le chargement.

## Mesurer

```sh
npm run build && npm run preview   # sert le build sur http://localhost:4173
node scripts/perf.mjs http://localhost:4173/ mesure
```

Deux profils, deux passes chacun :

- **ordinateur** : 1280×800, GPU ;
- **mobile bas de gamme** : Pixel 7 émulé, rendu logiciel, CPU ralenti ×4, réseau 4G lent (1,6 Mb/s, 150 ms).

Le profil ordinateur tourne dans Chromium sans interface, plafonné à 60 images/s : il sert à vérifier qu'on ne régresse pas, pas à montrer un gain. Le script relève le chargement (`load`, LCP, première image) et les images par seconde pendant la sortie d'un disque puis pendant la lecture (YouTube simulé).
