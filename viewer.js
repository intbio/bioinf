'use strict';

const $ = selector => document.querySelector(selector);
const lecture = new URLSearchParams(location.search).get('lecture');
const folder = 'lectures/' + lecture + '/';
const slide = $('#slide');
const position = $('#position');
const dialog = $('dialog');
const grid = $('#grid');
const search = $('input[type="search"]');
const onlyMedia = $('#only-media');
const seek = $('#seek');
let slides = [];
let index = -1;
let clips = [];
let master = null;
let playing = false;
let soundOn = true;
let showCaptions = false;

function notice(text) {
  $('#notice').hidden = !text;
  $('#notice').textContent = text;
}

function place(element, box) {
  const [left, top, width, height] = box;
  for (const [key, value] of Object.entries({ left, top, width, height })) {
    element.style[key] = value + '%';
  }
  slide.append(element);
}

function clock(time) {
  return Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
}

function updateTime() {
  const t = Number(seek.value);
  $('#time').textContent = clock(t) + ' / ' + clock(Number(seek.max));
  seek.setAttribute('aria-valuetext', $('#time').textContent);
}

function setPlayback(active) {
  playing = active;
  $('#play').classList.toggle('playing', active);
  if (active) slide.classList.add('started');
  const label = active ? 'Пауза' : 'Воспроизвести';
  $('#play').ariaLabel = label;
  $('#play').title = label + ' (пробел)';
  for (const video of clips) {
    if (!active) {
      video.pause();
    } else if (!video.ended) {
      video.play().catch(error => {
        if (clips.includes(video) && error.name !== 'AbortError') setPlayback(false);
      });
    }
  }
}

function seekTo(time) {
  for (const clip of clips) {
    // Некоторые анимации на одном слайде делают несколько оборотов за общий цикл.
    clip.currentTime = clip.loop && clip.duration ? time % clip.duration : Math.min(time, clip.duration);
  }
  slide.classList.add('started');
  seek.value = time;
  updateTime();
}

function togglePlayback() {
  if (!master) return;
  if (master.ended || master.currentTime >= master.duration - 0.01) seekTo(0);
  setPlayback(!playing);
}

function setAudio() {
  for (const clip of clips) {
    clip.muted = !soundOn || !clip.dataset.audio;
    if (clip.textTracks.length) clip.textTracks[0].mode = showCaptions ? 'showing' : 'disabled';
  }
  $('#sound').classList.toggle('muted', !soundOn);
  $('#sound').setAttribute('aria-pressed', soundOn);
  $('#captions').setAttribute('aria-pressed', showCaptions);
}

function makeClip(item, number) {
  const wrap = document.createElement('div');
  wrap.className = 'clip';
  place(wrap, item.box);
  const video = document.createElement('video');
  video.playsInline = true;
  video.loop = !!item.animation;
  video.preload = 'auto';
  video.muted = !item.audio || !soundOn;
  if (item.audio) video.dataset.audio = 'yes';
  video.ariaLabel = (item.animation ? 'Анимация ' : 'Видео ') + (number + 1);
  video.src = folder + item.file;
  if (item.captions) {
    const track = document.createElement('track');
    track.kind = 'captions';
    track.label = 'Русский';
    track.srclang = 'ru';
    track.src = folder + item.captions;
    video.append(track);
  }
  wrap.append(video);
  video.addEventListener('click', togglePlayback);
  video.addEventListener('error', () => {
    if (clips.includes(video)) notice('Видео не загрузилось. Обновите страницу, чтобы повторить попытку.');
  });
  if (!item.animation) {
    const button = document.createElement('button');
    button.className = 'start';
    button.ariaLabel = 'Воспроизвести видео';
    button.innerHTML = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 4v16l13-8z"/></svg>';
    button.addEventListener('click', togglePlayback);
    wrap.append(button);
  }
  const expand = document.createElement('button');
  expand.className = 'expand';
  expand.title = expand.ariaLabel = 'Увеличить видео';
  expand.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 3H3v6m12 12h6v-6M3 3l6 6m12 12-6-6"/></svg>';
  expand.addEventListener('click', () => {
    const expanded = wrap.classList.toggle('expanded');
    expand.title = expand.ariaLabel = expanded ? 'Уменьшить видео' : 'Увеличить видео';
    expand.setAttribute('aria-pressed', expanded);
  });
  wrap.append(expand);
  return video;
}

function loadMedia(items) {
  clips = items.map(makeClip);
  const group = clips;
  $('#media').hidden = false;
  $('#kind').textContent = items[0].animation ? 'Анимация' : 'Видео';
  $('#sound').hidden = !items.some(item => item.audio);
  $('#captions').hidden = !items.some(item => item.captions);
  setAudio();
  $('#play').disabled = seek.disabled = true;
  seek.value = 0;
  $('#time').textContent = 'Загрузка…';
  // Один ползунок для всех объектов, длительность задаёт самая длинная запись.
  Promise.all(group.map(video => new Promise(resolve => {
    video.addEventListener('loadedmetadata', resolve, { once: true });
  }))).then(() => {
    if (group !== clips) return;
    master = clips.reduce((a, b) => a.duration >= b.duration ? a : b);
    seek.max = master.duration;
    $('#play').disabled = seek.disabled = false;
    updateTime();
    master.ontimeupdate = () => {
      seek.value = master.currentTime;
      updateTime();
    };
    master.onended = () => setPlayback(false);
    if (master.loop && !matchMedia('(prefers-reduced-motion: reduce)').matches) setPlayback(true);
  });
}

function unloadMedia() {
  setPlayback(false);
  if (master) master.ontimeupdate = master.onended = null;
  master = null;
  const previous = clips;
  clips = [];
  for (const clip of previous) {
    clip.removeAttribute('src');
    clip.load();
  }
  $('#media').hidden = true;
}

function show(target) {
  if (!slides[target] || target === index) return;
  index = target;
  const page = slides[index];
  const img = new Image();
  img.alt = page.text || 'Слайд ' + page.n;
  img.draggable = false;
  img.onerror = () => {
    if (img.isConnected) notice('Не удалось загрузить слайд. Проверьте соединение и обновите страницу.');
  };
  img.src = folder + page.n + '.webp';
  notice('');
  unloadMedia();
  slide.classList.remove('started');
  slide.replaceChildren(img);
  for (const link of page.links || []) {
    const a = document.createElement('a');
    if (link.page) {
      a.href = '#' + link.page;
      a.ariaLabel = 'Перейти к слайду ' + link.page;
    } else {
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.ariaLabel = 'Источник, ' + new URL(link.url).hostname;
    }
    place(a, link.box);
  }
  if (page.media) loadMedia(page.media);
  position.value = index + 1;
  const label = page.n + ' / ' + slides.at(-1).n;
  $('#counter').textContent = label;
  position.setAttribute('aria-valuetext', 'Слайд ' + label);
  $('#previous').disabled = index === 0;
  $('#next').disabled = index === slides.length - 1;
  history.replaceState(null, '', '#' + page.n);
  // Загружаем вперёд только соседний слайд, без его видеозаписей.
  if (slides[index + 1]) new Image().src = folder + slides[index + 1].n + '.webp';
}

function showFromUrl() {
  // Якорь соответствует номеру в оригинале до исключения скрытых страниц.
  const n = Number(location.hash.slice(1));
  const target = slides.findIndex(page => page.n === n);
  show(target === -1 ? 0 : target);
}

function filterGrid() {
  const query = search.value.trim().toLowerCase();
  let matches = 0;
  slides.forEach((page, i) => {
    const match = (String(page.n) === query || page.text.toLowerCase().includes(query))
      && (!onlyMedia.checked || page.media);
    grid.children[i].hidden = !match;
    if (match) matches++;
  });
  $('#empty').hidden = matches !== 0;
}

function openGrid() {
  setPlayback(false);
  if (!grid.childElementCount) {
    slides.forEach((page, i) => {
      const button = document.createElement('button');
      const img = new Image();
      img.loading = 'lazy';
      img.alt = '';
      img.src = folder + 'thumb/' + page.n + '.webp';
      const label = page.media ? (page.media[0].animation ? ' · Анимация' : ' · Видео') : '';
      button.append(img, 'Слайд ' + page.n + label);
      button.addEventListener('click', () => {
        dialog.close();
        show(i);
      });
      grid.append(button);
    });
  }
  grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const current = grid.children[index];
  current.setAttribute('aria-current', 'page');
  filterGrid();
  dialog.showModal();
  if (!current.hidden) current.scrollIntoView({ block: 'center' });
}

async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}

$('#fullscreen').hidden = !document.fullscreenEnabled;
$('#fullscreen').onclick = toggleFullscreen;
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'На весь экран';
  $('#fullscreen').ariaLabel = label;
  $('#fullscreen').title = label + ' (F)';
});
$('#previous').onclick = () => show(index - 1);
$('#next').onclick = () => show(index + 1);
position.oninput = () => show(position.valueAsNumber - 1);
$('#play').onclick = togglePlayback;
seek.oninput = () => {
  if (playing) setPlayback(false);
  seekTo(Math.min(master.duration - 0.01, seek.valueAsNumber));
};
$('#sound').onclick = () => { soundOn = !soundOn; setAudio(); };
$('#captions').onclick = () => { showCaptions = !showCaptions; setAudio(); };
$('#overview').onclick = openGrid;
$('#close').onclick = () => dialog.close();
onlyMedia.onchange = search.oninput = filterGrid;
search.onkeydown = event => {
  if (event.key === 'Enter') grid.querySelector('button:not([hidden])')?.click();
};
window.addEventListener('hashchange', showFromUrl);
window.addEventListener('pagehide', () => setPlayback(false));
document.addEventListener('keydown', event => {
  if (dialog.open || !slides.length || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key;
  if (event.target.matches('input, button, a') && key === ' ') return;
  if (event.target.matches('input') && !['f','g','Escape'].includes(key)) return;
  if (['ArrowRight', 'PageDown'].includes(key)) show(index + 1);
  else if (['ArrowLeft', 'PageUp'].includes(key)) show(index - 1);
  else if (key === 'Home') show(0);
  else if (key === 'End') show(slides.length - 1);
  else if (event.code === 'KeyF' && document.fullscreenEnabled) toggleFullscreen();
  else if (event.code === 'KeyG') openGrid();
  else if (key === 'Escape') $('.expanded .expand')?.click();
  else if (key === ' ') master ? togglePlayback() : show(index + 1);
  else return;
  event.preventDefault();
});

let touch;
slide.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
slide.addEventListener('touchend', event => {
  if (!touch || window.visualViewport?.scale > 1) return;
  const end = event.changedTouches[0];
  const dx = end.clientX - touch.clientX;
  if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - touch.clientY)) {
    show(index + (dx < 0 ? 1 : -1));
  }
  touch = null;
});
slide.addEventListener('click', event => {
  if (event.target.tagName !== 'IMG') return;
  show(index + (event.offsetX < slide.clientWidth * 0.25 ? -1 : 1));
});

async function init() {
  if (!/^(?:[1-9]|10)$/.test(lecture)) throw Error('Unknown lecture');
  const response = await fetch(folder + 'slides.json');
  if (!response.ok) throw Error('Missing slides');
  const data = await response.json();
  const title = 'Лекция ' + lecture + '. ' + data.title;
  document.title = title + ' — Биоинформатика';
  $('h1').textContent = title;
  slides = data.slides;
  $('#overview').disabled = false;
  onlyMedia.parentElement.hidden = !slides.some(s => s.media);
  position.max = slides.length;
  $('footer').hidden = false;
  showFromUrl();
}
init().catch(() => notice('Не удалось открыть презентацию. Вернитесь к списку лекций.'));
