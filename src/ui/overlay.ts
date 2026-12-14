import type { Album } from '../data/collection';
import { armTarget, type Deck } from '../turntable/deck';

const details = (album: Album) => `${album.year} · ${album.genre}`;

const DECK_STATUS: Record<Deck['phase'], string> = {
  empty: '',
  starting: 'Le bras se pose…',
  playing: 'Lecture',
  paused: 'En pause, bras levé',
  ended: 'Fin du disque',
  error: '',
};

export type Overlay = {
  showAlbum: (album: Album | null) => void;
  /** Hides the shelf caption while a record is out of the shelf. */
  setRecordOut: (out: boolean) => void;
  /**
   * Shows the details panel of the record in hand (null hides it): `look` while holding it,
   * `deck` once it is on the turntable.
   */
  showRecord: (album: Album | null, mode?: 'look' | 'deck') => void;
  /** Reflects the turntable state in the panel (arm button label, status line). */
  showDeck: (deck: Deck) => void;
  onPlay: (fn: () => void) => void;
  onToggleArm: (fn: () => void) => void;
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
       <p class="deck-status" data-testid="deck-status"></p>
       <div class="actions">
         <button type="button" class="play">Jouer <kbd>Entrée</kbd></button>
         <button type="button" class="arm"><span>Lever le bras</span> <kbd>Espace</kbd></button>
         <button type="button" class="put-back">Ranger <kbd>Échap</kbd></button>
       </div>
     </aside>
     <p class="help help-shelf">
       <span class="help-mouse">← → ou survol pour parcourir · Entrée ou clic pour sortir le disque</span>
       <span class="help-touch">Glisse pour parcourir · touche une tranche pour sortir le disque</span>
     </p>`,
  );
  const caption = root.querySelector<HTMLElement>('.caption')!;
  const panel = root.querySelector<HTMLElement>('.record-panel')!;
  const putBack = panel.querySelector<HTMLButtonElement>('.put-back')!;
  const play = panel.querySelector<HTMLButtonElement>('.play')!;
  const arm = panel.querySelector<HTMLButtonElement>('.arm')!;
  const deckStatus = panel.querySelector<HTMLElement>('.deck-status')!;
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
    showRecord(album, mode = 'look') {
      panel.hidden = !album;
      panel.dataset.mode = mode;
      play.hidden = mode !== 'look';
      arm.hidden = mode !== 'deck';
      if (mode === 'look') deckStatus.textContent = '';
      // The live region stays in the page so screen readers reliably announce the change.
      status.textContent = album ? `Disque sorti : ${album.artist}, ${album.album}` : '';
      if (!album) return;
      field('.artist').textContent = album.artist;
      field('.album').textContent = album.album;
      field('.meta').textContent = details(album);
    },
    showDeck(deck) {
      deckStatus.textContent = deck.phase === 'error' ? deck.message : DECK_STATUS[deck.phase];
      deckStatus.classList.toggle('error', deck.phase === 'error');
      arm.querySelector('span')!.textContent =
        armTarget(deck) === 'down' ? 'Lever le bras' : 'Poser le bras';
      // While the arm is landing there is nothing to toggle yet.
      arm.disabled = deck.phase === 'error' || deck.phase === 'empty' || deck.phase === 'starting';
    },
    onPlay(fn) {
      play.addEventListener('click', fn);
    },
    onToggleArm(fn) {
      arm.addEventListener('click', fn);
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
