# Flip Side

Ta collection de vinyles sur une étagère en 3D, à écouter sur la platine.

**En ligne : https://flipside.whiterose.fr/**

![L'étagère de Flip Side](docs/screenshots/shelf.jpg)

## Utilisation

Parcours les tranches avec les flèches ← → ou en survolant l'étagère : la tranche choisie dépasse. Elle reste choisie quand la souris quitte l'étagère, comme au clavier.

Entrée ou un clic sort le disque : il quitte l'étagère, pivote pour montrer sa pochette face à toi, puis la pochette s'entrouvre et le vinyle en glisse. Échap ou le bouton « Ranger » le remet en place.

![Un disque sort de l'étagère](docs/screenshots/record-pick.gif)

Pour l'écouter, Entrée, le bouton « Jouer » ou un clic sur la platine : la pochette s'ouvre en grand, le vinyle part sur le plateau et la pochette vide retourne dans l'étagère. Le plateau accélère, le bras se pose et la musique démarre sur l'écran de la platine (lecteur YouTube, sans compte). Espace, le bouton ou un clic sur le bras le lève (pause) ou le repose (lecture). Échap remet le disque dans sa pochette, puis dans l'étagère.

![Un disque joue sur la platine](docs/screenshots/play.gif)

Sur téléphone : glisse le doigt sur l'étagère pour parcourir, touche une tranche pour sortir le disque, puis utilise les boutons du panneau. Les cadrages s'adaptent à l'écran en portrait.

![Flip Side sur téléphone](docs/screenshots/mobile.jpg)

## Développement

```sh
npm install
npm run dev      # serveur local
npm run lint     # ESLint + Prettier
npm test         # tests unitaires (Vitest)
npm run e2e      # tests de bout en bout (Playwright, Chromium)
npm run build    # build statique dans dist/ (chemins relatifs)
npm run build:pages  # build pour GitHub Pages, servi à la racine du domaine
```

## Déploiement

Chaque push sur `main` publie le site sur GitHub Pages (workflow `.github/workflows/pages.yml`) : build avec le chemin de base `/`, servi sur le domaine personnalisé `flipside.whiterose.fr` (réglage Pages du dépôt, enregistrement DNS `CNAME flipside → whiteroselk.github.io`). La politique de sécurité du contenu est dans la page elle-même, Pages n'envoyant pas d'en-têtes (voir [docs/security.md](docs/security.md)).

## Documentation

- [Collection : format des données et pochettes](docs/collection.md)
- [Scène : rendu, ambiance et performance](docs/scene.md)
- [Platine et lecteur YouTube](docs/player.md)
- [Mobile et performances](docs/performance.md)
- [Sécurité : politique de contenu](docs/security.md)
