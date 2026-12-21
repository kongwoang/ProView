const screens = Array.from(document.querySelectorAll('.screen'));
const filters = document.querySelector('.filters');
const dialog = document.querySelector('dialog');
const viewport = dialog.querySelector('.viewport');
const full = document.getElementById('full');
const zoomButton = document.getElementById('zoom-button');
let visible = screens;
let current = 0;

const count = document.getElementById('count');
const overview = count.textContent;
filters.hidden = false;
filters.addEventListener('click', (event) => {
  const selected = event.target.closest('button');
  if (!selected) return;
  const role = selected.dataset.role;
  for (const button of filters.children) button.setAttribute('aria-pressed', button === selected);
  for (const screen of screens) screen.hidden = role !== 'all' && screen.dataset.role !== role;
  visible = screens.filter((screen) => !screen.hidden);
  count.textContent =
    role === 'all'
      ? overview
      : visible.length +
        (visible.length === 1 ? ' screen' : ' screens') +
        ' in the ' +
        selected.textContent.toLowerCase() +
        ' view. Select a screen to enlarge it.';
});

function setZoom(zoomed) {
  viewport.classList.toggle('zoomed', zoomed);
  zoomButton.title = zoomed ? 'Fit to screen' : 'Zoom in';
  zoomButton.setAttribute('aria-label', zoomButton.title);
  zoomButton.querySelector('use').setAttribute('href', zoomed ? '#expand' : '#zoom');
}

function show(index) {
  current = (index + visible.length) % visible.length;
  const screen = visible[current];
  setZoom(false);
  full.alt = screen.querySelector('img').alt;
  full.src = screen.href;
  document.getElementById('position').textContent = current + 1 + ' / ' + visible.length;
  document.getElementById('screen-title').textContent = screen.querySelector('h3').textContent;
  document.getElementById('description').textContent = screen.querySelector('p').textContent;
  document.getElementById('previous').hidden = visible.length === 1;
  document.getElementById('following').hidden = visible.length === 1;
  viewport.scrollTo(0, 0);
}

// The screenshot links still open on their own without dialog support.
if (typeof dialog.showModal === 'function') {
  for (const screen of screens) {
    screen.setAttribute('aria-haspopup', 'dialog');
    screen.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(visible.indexOf(screen));
      dialog.showModal();
    });
  }
}

function toggleZoom(event) {
  const zoomed = !viewport.classList.contains('zoomed');
  const box = full.getBoundingClientRect();
  const inPicture = event.target === full;
  const x = inPicture ? (event.clientX - box.left) / box.width : 0;
  const y = inPicture ? (event.clientY - box.top) / box.height : 0;
  setZoom(zoomed);
  viewport.scrollTo(
    x * full.clientWidth - viewport.clientWidth / 2,
    y * full.clientHeight - viewport.clientHeight / 2,
  );
}

zoomButton.addEventListener('click', toggleZoom);
viewport.addEventListener('click', toggleZoom);
document.getElementById('previous').addEventListener('click', () => show(current - 1));
document.getElementById('following').addEventListener('click', () => show(current + 1));
document.getElementById('dismiss').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('keydown', (event) => {
  if (viewport.classList.contains('zoomed')) return;
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
});
