# Flip Side

Ta collection de vinyles sur une étagère en 3D, à écouter sur la platine.

![L'étagère de Flip Side](docs/screenshots/shelf.jpg)

## Utilisation

Parcours les tranches avec les flèches ← → ou en survolant l'étagère : la tranche choisie dépasse et sa pochette s'affiche sur le présentoir. Elle reste choisie quand la souris quitte l'étagère, comme au clavier.

## Développement

```sh
npm install
npm run dev      # serveur local
npm run lint     # ESLint + Prettier
npm test         # tests unitaires (Vitest)
npm run e2e      # tests de bout en bout (Playwright, Chromium)
npm run build    # build statique dans dist/
```

## Documentation

- [Collection : format des données et pochettes](docs/collection.md)
- [Scène : rendu, ambiance et performance](docs/scene.md)
