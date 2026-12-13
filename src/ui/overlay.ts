import type { Album } from '../data/collection';

export type Overlay = {
  showAlbum: (album: Album | null) => void;
  showError: (message: string) => void;
};

/** HTML layer over the scene: title, focused album caption (announced to screen readers), help. */
export function createOverlay(root: HTMLElement): Overlay {
  root.insertAdjacentHTML(
    'beforeend',
    `<header class="brand">Flip Side</header>
     <p class="caption" aria-live="polite" data-testid="caption"></p>
     <p class="help">← → ou survol pour parcourir les disques</p>`,
  );
  const caption = root.querySelector<HTMLElement>('.caption')!;

  return {
    showAlbum(album) {
      caption.replaceChildren();
      if (!album) return;
      const title = document.createElement('strong');
      title.textContent = `${album.artist} — ${album.album}`;
      const meta = document.createElement('span');
      meta.textContent = `${album.year} · ${album.genre}`;
      caption.append(title, meta);
    },
    showError(message) {
      caption.textContent = message;
      caption.classList.add('error');
    },
  };
}
