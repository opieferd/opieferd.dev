// MySpace mode: swaps the homepage stylesheets for myspace.css, moves the
// sections into a two-column profile and adds the friend space. Turning it
// off puts everything back.
(() => {
  const toggle = document.getElementById('myspace-toggle');
  const myspaceSheet = document.getElementById('myspace-css');
  if (!toggle || !myspaceSheet) return;
  const modernSheets = [...document.querySelectorAll('link[rel="stylesheet"]')]
    .filter((link) => link !== myspaceSheet && !link.href.includes('fonts.googleapis.com'));
  const main = document.getElementById('main-content');
  const columns = {
    left: ['.hero', '.currently-section', '.connect-section', '.skills'],
    right: ['.about']
  };
  const friends = [
    ['spacey_xoxo', '1333441842855018507'],
    ['ol_reliable__', '1249777025036587101'],
    ['chared_bar32137', '1334976515464626298'],
    ['imwuff', '1577740509609197769']
  ];
  const avatar = main.querySelector('.avatar img');
  const photo = avatar && avatar.getAttribute('src');
  let moved = [];

  function enter() {
    const profile = document.createElement('div');
    profile.className = 'ms-profile';
    for (const [side, selectors] of Object.entries(columns)) {
      const column = document.createElement('div');
      column.className = `ms-${side}`;
      for (const selector of selectors) {
        const el = main.querySelector(selector);
        if (!el) continue;
        const marker = document.createComment('myspace');
        el.before(marker);
        moved.push([el, marker]);
        column.append(el);
      }
      profile.append(column);
    }
    profile.querySelector('.ms-right').append(friendSpace());
    // Page-specific boxes (on /me), placed after a given section or at the end.
    document.querySelectorAll('.ms-extras [data-ms-column]').forEach((el) => {
      const column = profile.querySelector(`.ms-${el.dataset.msColumn}`);
      const anchor = el.dataset.msAfter && column.querySelector(`:scope > ${el.dataset.msAfter}`);
      const marker = document.createComment('myspace');
      el.before(marker);
      moved.push([el, marker]);
      anchor ? anchor.after(el) : column.append(el);
    });
    main.prepend(profile);
    if (avatar) avatar.src = '/assets/wren-pfp.jpg';
  }

  function friendSpace() {
    const box = document.createElement('section');
    box.className = 'ms-friends';
    box.setAttribute('aria-labelledby', 'ms-friends-title');
    box.innerHTML = `<h2 id="ms-friends-title">opieferd's Friend Space</h2>
      <p class="ms-friends-count">opieferd has ${friends.length} friends.</p>
      <div class="ms-friends-grid">${friends.map(([name, discord]) =>
        `<a class="ms-friend" href="https://discord.com/users/${discord}/" target="_blank" rel="noopener noreferrer"><span>${name}</span><img src="/assets/friends/${name}.jpg" alt="" width="90" height="90" loading="lazy"></a>`).join('')}</div>`;
    return box;
  }

  function leave() {
    moved.forEach(([el, marker]) => marker.replaceWith(el));
    moved = [];
    if (avatar) avatar.src = photo;
    main.querySelector('.ms-profile')?.remove();
  }

  function apply(on) {
    if (on === document.documentElement.classList.contains('myspace')) return;
    modernSheets.forEach((link) => { link.media = on ? 'not all' : 'all'; });
    myspaceSheet.media = on ? 'all' : 'not all';
    document.documentElement.classList.toggle('myspace', on);
    on ? enter() : leave();
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? '« Back to 2026' : '★ MySpace mode';
    try { localStorage.setItem('myspace', on ? '1' : '0'); } catch {}
  }

  toggle.addEventListener('click', () => {
    apply(!document.documentElement.classList.contains('myspace'));
    window.scrollTo(0, 0);
  });
  let saved = null;
  try { saved = localStorage.getItem('myspace'); } catch {}
  // /me opens in MySpace mode. Elsewhere the last choice is kept.
  if (document.documentElement.dataset.myspace === 'default' || saved === '1') apply(true);
})();
