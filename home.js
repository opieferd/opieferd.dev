const copyButton = document.getElementById('copy-opie-orange');
const copyStatus = document.getElementById('orange-copy-status');
let copyReset;
copyButton.addEventListener('click', async () => {
  clearTimeout(copyReset);
  try {
    await navigator.clipboard.writeText('#EBAF36');
    copyButton.textContent = 'Copied';
    copyStatus.textContent = '';
    copyReset = setTimeout(() => { copyButton.textContent = 'Copy hex code'; }, 2500);
  } catch {
    copyStatus.textContent = 'Your browser blocked copying. The hex code is #EBAF36.';
  }
});

// Up up down down left right left right b a
const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let keys = [];
document.addEventListener('keydown', (event) => {
  keys = [...keys, event.key].slice(-konami.length);
  if (keys.join('|') !== konami.join('|')) return;
  keys = [];
  const cat = document.createElement('div');
  cat.className = 'easter-cat';
  cat.setAttribute('role', 'status');
  cat.textContent = 'meow! ฅ^•ﻌ•^ฅ';
  document.body.appendChild(cat);
  setTimeout(() => cat.remove(), 4500);
});
