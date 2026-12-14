import type { Album } from '../data/collection';

const details = (album: Album) => `${album.year} · ${album.genre}`;

export type Overlay = {
  showAlbum: (album: Album | null) => void;
  /** Hides the shelf caption while a record is out of the shelf. */
  setRecordOut: (out: boolean) => void;
  /** Shows the details panel of the record in hand (null hides it). */
  showRecord: (album: Album | null) => void;
  showError: (message: string) => void;
  onPutBack: (fn: () => void) => void;
};

/** HTML layer over the scene: title, focused album caption (announced to screen readers), help. */
export function createOverlay(root: HTMLElement): Overlay {
  root.insertAdjacentHTML(
    'beforeend',
    `<header class="brand">Flip Side</header>
     <p class="caption" aria-live="polite" data-testid="caption"></p>
     <p class="sr-only" aria-live="polite" data-testid="record-status"></p>
     <aside class="record-panel" data-testid="record-panel" hidden>
       <p class="artist"></p>
       <h2 class="album"></h2>
       <p class="meta"></p>
       <button type="button" class="put-back">Ranger <kbd>Échap</kbd></button>
     </aside>
     <p class="help help-shelf">← → ou survol pour parcourir · Entrée ou clic pour sortir le disque</p>`,
  );
  const caption = root.querySelector<HTMLElement>('.caption')!;
  const panel = root.querySelector<HTMLElement>('.record-panel')!;
  const putBack = panel.querySelector<HTMLButtonElement>('.put-back')!;
  const status = root.querySelector<HTMLElement>('.sr-only')!;
  const field = (selector: string) => panel.querySelector<HTMLElement>(selector)!;

  return {
    showAlbum(album) {
      caption.replaceChildren();
      if (!album) return;
      const title = document.createElement('strong');
      title.textContent = `${album.artist} — ${album.album}`;
      const meta = document.createElement('span');
      meta.textContent = details(album);
      caption.append(title, meta);
    },
    setRecordOut(out) {
      caption.hidden = out;
    },
    showRecord(album) {
      panel.hidden = !album;
      // The live region stays in the page so screen readers reliably announce the change.
      status.textContent = album ? `Disque sorti : ${album.artist}, ${album.album}` : '';
      if (!album) return;
      field('.artist').textContent = album.artist;
      field('.album').textContent = album.album;
      field('.meta').textContent = details(album);
    },
    showError(message) {
      caption.textContent = message;
      caption.classList.add('error');
    },
    onPutBack(fn) {
      putBack.addEventListener('click', fn);
    },
  };
}
