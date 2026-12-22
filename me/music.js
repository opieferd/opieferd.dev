// /me playlist: pick a track from the list, play the next one when a track
// ends, and start the first track on load. Browsers block sound until the
// visitor interacts, so a blocked start waits for the first click or key.
(() => {
  const audio = document.getElementById('audioPlayer');
  const list = document.querySelector('.ms-playlist');
  if (!audio || !list) return;
  const buttons = [...list.querySelectorAll('button')];
  const cover = document.querySelector('.custom-audio-player .audio-icon');
  const title = document.querySelector('.custom-audio-player .audio-title');
  let current = Math.max(0, buttons.findIndex((b) => b.getAttribute('aria-current')));

  function load(i) {
    current = (i + buttons.length) % buttons.length;
    const b = buttons[current];
    buttons.forEach((x) => x.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'true');
    audio.src = b.dataset.src;
    if (cover) cover.src = b.dataset.cover;
    if (title) title.textContent = b.textContent;
    return audio.play().catch(() => {});
  }

  buttons.forEach((b, i) => b.addEventListener('click', () => load(i)));
  audio.addEventListener('ended', () => load(current + 1));

  const events = ['pointerdown', 'keydown', 'touchstart'];
  const unlock = (event) => {
    events.forEach((e) => document.removeEventListener(e, unlock, true));
    // The player's own controls handle their click themselves.
    if (event.target.closest?.('.custom-audio-player, .ms-playlist')) return;
    if (audio.paused) audio.play().catch(() => {});
  };
  audio.play().catch(() => events.forEach((e) => document.addEventListener(e, unlock, true)));
})();
