const defaults = {
  "sender": "",
  "recipient": "mi amor",
  "date": "2026-01-01",
  "place": "Nuestro lugar",
  "mapLocation": "",
  "musicTitle": "Nuestra canción",
  "message": "Un pequeño rincón para celebrar nuestra historia juntos.",
  "letter": "Mi amor,\n\nGracias por compartir tantos momentos conmigo. Que sigan llegando muchos más.",
  "photos": [],
  "activities": [
    "Bailar",
    "Comer helado",
    "Comer lo que tú quieras",
    "Ver una película",
    "Dar un paseo",
    "Tomar café",
    "Jugar juntos",
    "Sorpresa"
  ],
  "coupons": [
    "Una cita",
    "Helado para dos",
    "Un baile",
    "Noche de película",
    "Masaje relajante para los dos",
    "Pintura juntos",
    "Vale por un abrazo",
    "Vale por un beso",
    "Una noche especial"
  ]
};
// The bundled page carries its own gift data so it can be shared as a file.
const seedNode = document.querySelector('#gift-data');
let seedGift = {};
try { seedGift = JSON.parse(seedNode?.textContent || '{}'); } catch { seedGift = {}; }
if (seedGift.gift && Array.isArray(window.PUBLIC_PHOTOS)) seedGift.gift.photos = window.PUBLIC_PHOTOS;
// Shared gifts and downloaded copies open without the editor.
const isViewer = location.hash.startsWith('#regalo=') || seedGift.viewOnly === true;
document.documentElement.classList?.toggle('view-only', isViewer);
// Shared links keep gift data in the URL fragment, which is not sent to the server.
let sharedGift = null;
if (location.hash.startsWith('#regalo=')) {
  try {
    const encoded = location.hash.slice(8);
    const bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (parsed && Array.isArray(parsed.activities) && [6, 8].includes(parsed.activities.length) &&
        Array.isArray(parsed.coupons) && parsed.coupons.length > 0 && parsed.coupons.length <= 9) {
      const safeText = (value, limit, fallback = '') => typeof value === 'string' ? value.slice(0, limit) : fallback;
      sharedGift = {
        sender: safeText(parsed.sender, 40), recipient: safeText(parsed.recipient, 40),
        date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : defaults.date,
        place: safeText(parsed.place, 100, defaults.place), mapLocation: safeText(parsed.mapLocation, 500),
        musicTitle: safeText(parsed.musicTitle, 100, defaults.musicTitle),
        message: safeText(parsed.message, 220, defaults.message), letter: safeText(parsed.letter, 4000, defaults.letter),
        activities: parsed.activities.map(v => safeText(v, 40, 'Actividad')),
        coupons: parsed.coupons.map(v => safeText(v, 40, 'Cupón')),
        photos: Array.isArray(parsed.photos) ? parsed.photos.filter(v => typeof v === 'string' &&
          v.length < 1500000 && /^data:image\/(jpeg|png|webp);base64,/i.test(v)).slice(0, 12) : []
      };
      let hash = 0;
      for (const char of encoded) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
      seedGift = { id: 'shared-' + Math.abs(hash), gift: sharedGift };
    }
  } catch { /* Ignore an invalid shared link. */ }
}
const portableTemplate = '<!doctype html>\n' + document.documentElement.outerHTML;
// GUARDADO LOCAL · La configuración del HTML tiene prioridad al cambiarla.
let sourceHash = 0;
for (const ch of JSON.stringify(seedGift.gift || {})) sourceHash = ((sourceHash << 5) - sourceHash + ch.charCodeAt(0)) | 0;
const storageKey = 'nuestra-navidad-regalo-v1-' + (seedGift.id || 'editor') + (seedGift.sourceProject ? '-' + sourceHash : '');
let saved;
try { saved = isViewer ? null : JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { saved = null; }
let gift = { ...defaults, ...(seedGift.gift || {}), ...(saved || {}) };
if (!Array.isArray(gift.photos)) gift.photos = [];
if (!isViewer && gift.musicTitle === 'Lo Que Siento · Cuco') gift.musicTitle = defaults.musicTitle;
if (!Array.isArray(gift.activities)) gift.activities = [...defaults.activities];
if (gift.activities.length === 6) {
  gift.activities = gift.activities.map(v => v === 'Comer sushi' ? 'Comer lo que tú quieras' : v === 'Ver película' ? 'Ver una película' : v);
  gift.activities.push('Cardio tú y yo 😈', 'Sorpresa');
}
if (!Array.isArray(gift.coupons)) gift.coupons = [...defaults.coupons];
if (gift.coupons.length === 6 && gift.coupons[5] === 'Paseo juntos') {
  gift.coupons = gift.coupons.map(v => v === 'Masaje relajante' ? 'Masaje relajante para los dos' : v);
  gift.coupons[5] = 'Pintura juntos';
  gift.coupons.push('Vale por un abrazo', 'Vale por un beso', 'Vale por una noche de pasión tú y yo');
}
const embeddedAudio = typeof gift.audioData === 'string' ? gift.audioData : '';
delete gift.audioData;
const dialog = document.querySelector('#panel-dialog');
const content = document.querySelector('#dialog-content');
let activePanel = '';
let timerInterval;
let toastTimeout;
function toast(message) {
  const el = document.querySelector('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove('show'), 2800);
}
function saveGift() {
  if (isViewer) return false;
  try { localStorage.setItem(storageKey, JSON.stringify(gift)); return true; }
  catch { toast('No hay espacio para guardar. Prueba con menos fotos.'); return false; }
}
// PÁGINA Y GALERÍA
function updatePage() {
  document.querySelector('#hero-message').textContent = gift.message;
  const inlineLetter = document.querySelector('#inline-letter');
  if (inlineLetter) inlineLetter.textContent = gift.letter;
  document.querySelector('#dedication').textContent = gift.sender && gift.recipient
    ? `De ${gift.sender}, para ${gift.recipient}`
    : gift.recipient ? `Con amor, para ${gift.recipient}`
    : gift.sender ? `Con amor, ${gift.sender}` : 'Con amor, para ti';
  renderPhotoWall();
}
function renderPhotoWall() {
  const wall = document.querySelector('#photo-wall');
  if (!wall) return;
  wall.replaceChildren();
  wall.hidden = gift.photos.length === 0;
  const label = document.querySelector('#memories-label');
  if (label) label.textContent = !isViewer && !gift.photos.length ? 'Añadir fotos' : 'Ver recuerdos';
  gift.photos.forEach((src, index) => {
    const button = action('', 'wall-photo', () => showPhoto(index));
    button.setAttribute('aria-label', `Ampliar foto ${index + 1}`);
    const img = element('img'); img.src = src; img.alt = `Recuerdo ${index + 1}`;
    button.append(img); wall.append(button);
  });
}
function showPhoto(index) {
  activePanel = 'photo';
  heading('NUESTROS RECUERDOS', `Foto ${index + 1} de ${gift.photos.length}`);
  const img = element('img', 'photo-full'); img.src = gift.photos[index]; img.alt = `Recuerdo ${index + 1}`;
  content.append(img);
  const controls = element('div', 'form-actions');
  if (index > 0) controls.append(action('Anterior', 'secondary-button', () => showPhoto(index - 1)));
  if (index + 1 < gift.photos.length) controls.append(action('Siguiente', 'secondary-button', () => showPhoto(index + 1)));
  content.append(controls);
  if (!dialog.open) dialog.showModal();
  document.querySelector('#dialog-close').focus();
}
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function heading(kicker, title) {
  content.replaceChildren();
  content.append(element('div', 'dialog-kicker', kicker));
  const h = element('h2', '', title);
  h.id = 'dialog-title';
  content.append(h);
}
function action(label, className, fn) {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', fn);
  return button;
}
// VENTANAS DEL EDITOR
function openPanel(panel) {
  if (isViewer && panel === 'edit') return;
  activePanel = panel;
  clearInterval(timerInterval);
  if (panel === 'letter') {
    heading('UN MENSAJE PARA TI', 'Carta de amor');
    content.append(element('p', 'letter-text', gift.letter));
    const actions = element('div', 'form-actions');
    actions.append(action('Ver nuestros recuerdos ↗', 'secondary-button', () => openPanel('memories')));
    content.append(actions);
  } else if (panel === 'memories') {
    heading('NUESTRA GALERÍA', 'Nuestros recuerdos');
    content.append(element('p', '', gift.photos.length ? 'Nuestros momentos favoritos, juntos.' : 'Aquí puedes guardar las fotos de sus momentos favoritos.'));
    const grid = element('div', 'photo-grid');
    gift.photos.forEach((src, index) => {
      const figure = element('figure');
      const img = element('img');
      img.src = src;
      img.alt = `Recuerdo ${index + 1}`;
      const remove = action('×', 'remove-photo', () => {
        const previous = [...gift.photos];
        gift.photos.splice(index, 1);
        if (!saveGift()) gift.photos = previous;
          renderPhotoWall();
        openPanel('memories');
      });
      remove.setAttribute('aria-label', `Eliminar foto ${index + 1}`);
      figure.append(img);
      if (!isViewer) figure.append(remove);
      grid.append(figure);
    });
    content.append(grid);
      if (!isViewer && gift.photos.length < 12) {
      const label = element('label', 'secondary-button upload-label', 'Añadir fotos');
      const input = element('input');
      input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.hidden = true;
      input.addEventListener('change', async () => {
          const files = [...input.files].slice(0, 12 - gift.photos.length);
        const previous = [...gift.photos];
        try {
          for (const file of files) gift.photos.push(await resizePhoto(file));
          if (!saveGift()) gift.photos = previous;
          else toast('Fotos guardadas');
        } catch { gift.photos = previous; toast('No se pudo abrir una de las fotos.'); }
          renderPhotoWall();
        openPanel('memories');
      });
      label.append(input);
      content.append(label);
    }
      if (!isViewer) content.append(element('p', '', 'Hasta 12 fotos, guardadas en este navegador.'));
  } else if (panel === 'time') {
    heading('CADA INSTANTE CUENTA', 'Nuestro tiempo');
    const date = new Date(gift.date + 'T00:00:00');
    const dateText = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
    content.append(element('p', '', `Desde el ${dateText}.`));
    const timer = element('div', 'timer');
    const values = ['Días', 'Horas', 'Minutos'].map(label => {
      const cell = element('div');
      const value = element('strong', '', '0');
      cell.append(value, element('small', '', label)); timer.append(cell);
      return value;
    });
    content.append(timer);
    function tick() {
      const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000)) || 0;
      [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60]
        .forEach((v, i) => values[i].textContent = v.toLocaleString('es'));
    }
    tick(); timerInterval = setInterval(tick, 1000);
    if (!isViewer) content.append(action('Cambiar fecha', 'secondary-button', () => openPanel('edit')));
  } else if (panel === 'edit') {
    heading('TU REGALO', 'Personalizar');
    const form = element('form');
    const fields = {};
    function field(key, label, type, value, maxLength) {
      const wrap = element('label', 'form-field', label);
      const input = element(type === 'textarea' ? 'textarea' : 'input');
      if (type !== 'textarea') input.type = type;
      input.value = value; input.maxLength = maxLength;
      if (type === 'date') input.required = true;
      fields[key] = input; wrap.append(input); form.append(wrap);
    }
    field('sender', 'Tu nombre', 'text', gift.sender, 40);
    field('recipient', 'Nombre de tu pareja', 'text', gift.recipient, 40);
    field('date', 'Fecha en que nos conocimos', 'date', gift.date, 10);
    field('place', 'Lugar donde nos conocimos', 'text', gift.place, 100);
    field('mapLocation', 'Enlace de Google Maps o coordenadas (opcional)', 'text', gift.mapLocation, 500);
    field('musicTitle', 'Título de la canción y artista', 'text', gift.musicTitle, 100);
    field('message', 'Mensaje de bienvenida', 'textarea', gift.message, 220);
    field('letter', 'Tu carta', 'textarea', gift.letter, 4000);
    field('activities', 'Ruleta · 8 líneas, incluye Sorpresa', 'textarea', (gift.activities || defaults.activities).join('\n'), 700);
    field('coupons', 'Cupones · hasta 9 líneas', 'textarea', (gift.coupons || defaults.coupons).join('\n'), 700);
    const photoField = element('label', 'form-field', 'Fotos privadas · elige hasta 12');
    const photoInput = element('input'); photoInput.type = 'file'; photoInput.accept = 'image/*'; photoInput.multiple = true;
    photoField.append(photoInput); form.append(photoField);
    photoField.append(element('small', '', 'Las fotos quedan en este navegador hasta que decidas compartirlas.'));
    const importField = element('label', 'form-field', 'Importar configuración privada (opcional)');
    const importInput = element('input'); importInput.type = 'file'; importInput.accept = '.json,application/json';
    importField.append(importInput); form.append(importField);
    importInput.addEventListener('change', async () => {
      try {
        const file = importInput.files[0]; if (!file) return;
        const data = JSON.parse(await file.text());
        const limits = {sender:40,recipient:40,date:10,place:100,mapLocation:500,musicTitle:100,message:220,letter:4000};
        for (const [key, max] of Object.entries(limits)) if (typeof data[key] === 'string') gift[key] = data[key].slice(0,max);
        if (Array.isArray(data.activities) && data.activities.length === 8 && data.activities.every(x => typeof x === 'string')) gift.activities = data.activities.map(x => x.slice(0,40));
        if (Array.isArray(data.coupons) && data.coupons.length > 0 && data.coupons.length <= 9 && data.coupons.every(x => typeof x === 'string')) gift.coupons = data.coupons.map(x => x.slice(0,40));
        if (!saveGift()) return;
        updatePage(); window.refreshExperience?.(); window.refreshMap?.(); openPanel('edit'); toast('Configuración importada');
      } catch { toast('No se pudo importar el archivo JSON.'); }
    });
    const audioField = element('label', 'form-field', 'Añadir audio propio (opcional, hasta 12 MB)');
    const audioInput = element('input'); audioInput.type = 'file'; audioInput.accept = 'audio/*';
    audioField.append(audioInput); form.append(audioField);
    if (currentAudio) form.append(action('Quitar audio añadido', 'secondary-button', async () => {
      try { await storeAudio(null); currentAudio = null; window.refreshMusic?.(); toast('Audio eliminado de este navegador'); }
      catch { toast('No se pudo quitar el audio.'); }
    }));
    const actions = element('div', 'form-actions');
    const submit = element('button', 'primary-button', 'Guardar cambios');
    submit.type = 'submit';
    actions.append(submit, action('Cancelar', 'secondary-button', () => dialog.close()));
    form.append(actions);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const lines = key => fields[key].value.split('\n').map(v => v.trim()).filter(Boolean).map(v => v.slice(0, 40));
      const activities = lines('activities'), coupons = lines('coupons');
      if (activities.length !== 8 || !activities.some(v => v.toLocaleLowerCase('es') === 'sorpresa') || coupons.length < 1 || coupons.length > 9) {
        toast('Escribe 8 opciones, incluida Sorpresa, y entre 1 y 9 cupones.'); return;
      }
      const audioFile = audioInput.files?.[0];
      if (audioFile && (!audioFile.type.startsWith('audio/') || audioFile.size > 12 * 1024 * 1024)) {
        toast('Elige un archivo de audio de hasta 12 MB.'); return;
      }
      if (fields.mapLocation.value.trim() && !parseMapLocation(fields.mapLocation.value.trim())) {
        toast('Usa un enlace de Google Maps o coordenadas válidas.'); return;
      }
      const previous = { ...gift };
      Object.keys(fields).filter(key => key !== 'activities' && key !== 'coupons').forEach(key => { gift[key] = fields[key].value.trim() || defaults[key]; });
      gift.activities = activities; gift.coupons = coupons;
      const addedPhotos = Array.from(photoInput.files || []);
      if (gift.photos.length + addedPhotos.length > 12) { gift = previous; toast('El límite es de 12 fotos.'); return; }
      try {
        const newPhotos = await Promise.all(addedPhotos.map(resizePhoto));
        gift.photos = [...gift.photos, ...newPhotos];
      } catch { gift = previous; toast('No se pudo abrir una foto.'); return; }
      if (!saveGift()) { gift = previous; return; }
      if (audioFile) {
        try { await storeAudio(audioFile); currentAudio = audioFile; }
        catch { toast('Los textos se guardaron, pero no se pudo guardar el audio.'); }
      }
      updatePage(); window.refreshExperience?.(); window.refreshMusic?.(); window.refreshMap?.();
      dialog.close(); toast('Tu regalo está personalizado');
    });
    content.append(form);
    if (seedNode) {
      const exportArea = element('div', 'export-area');
      exportArea.append(element('p', '', 'Comparte los cambios guardados. El enlace incluye textos y fotos cuando caben. El audio añadido se incluye al descargar el archivo.'));
      exportArea.append(action('Descargar regalo', 'secondary-button', downloadGift));
      exportArea.append(action('Guardar copia editable', 'secondary-button', () => downloadGift(true)));
      exportArea.append(action('Copiar enlace de visualización', 'secondary-button', shareGift));
      content.append(exportArea);
    }
  }
  if (!dialog.open) dialog.showModal();
  document.querySelector('#dialog-close').focus();
}
// ENLACE DE SOLO VISUALIZACIÓN
async function shareGift() {
  if (isViewer) return;
  if (!['https:','http:'].includes(location.protocol)) { toast('Abre la página publicada para generar enlaces.'); return; }
  heading('COMPARTIR REGALO', 'Crear enlace de visualización');
  content.append(element('p', '', 'Los enlaces sin fotos son cortos. Si incluyes fotos, el enlace puede ser demasiado largo para WhatsApp.'));
  const include = element('input'); include.type = 'checkbox'; include.checked = true;
  const label = element('label', 'form-field', 'Incluir mis fotos en el enlace'); label.append(include); content.append(label);
  const output = element('textarea', 'share-link'); output.readOnly = true; output.hidden = true;
  const generate = action('Generar enlace', 'primary-button dark-button', async () => {
    generate.disabled = true;
    try {
      const payload = {...gift, photos: include.checked ? await Promise.all(gift.photos.map(compactPhoto)) : []};
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
      const encoded = btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const url = location.origin + location.pathname + '#regalo=' + encoded;
      if (url.length > 1500000) { toast('El enlace es demasiado grande. Descarga el regalo con fotos.'); return; }
      output.value = url; output.hidden = false; output.focus(); output.select();
      if (url.length > 8000) toast('El enlace con fotos puede cortarse en WhatsApp. Usa Descargar regalo si ocurre.');
      else toast('Enlace generado');
    } catch { toast('No se pudieron preparar las fotos.'); }
    finally { generate.disabled = false; }
  });
  content.append(generate, output, action('Copiar enlace generado', 'secondary-button', async () => {
    if (!output.value) return;
    try { await navigator.clipboard.writeText(output.value); toast('Enlace copiado'); }
    catch { output.focus(); output.select(); toast('Copia el enlace seleccionado'); }
  }));
  content.append(action('Descargar regalo con fotos', 'secondary-button', () => downloadGift(false)));
}
function compactPhoto(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, 720 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', .68));
      } catch (error) { reject(error); }
    };
    image.onerror = reject; image.src = src;
  });
}
// VALIDACIÓN DEL MAPA
function parseMapLocation(value) {
  function coordinates(text) {
    const match = text?.match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (!match) return null;
    const lat = Number(match[1]), lng = Number(match[2]);
    return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  }
  const direct = coordinates(value);
  if (direct) return { ...direct, url: 'https://www.google.com/maps/search/?api=1&query=' + direct.lat + ',' + direct.lng };
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = ['google.com', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl'].includes(host);
    if (url.protocol !== 'https:' || !allowed || (host === 'goo.gl' && !url.pathname.startsWith('/maps'))) return null;
    const precise = decodeURIComponent(url.href).match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    const center = decodeURIComponent(url.href).match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const point = coordinates(precise ? precise[1] + ',' + precise[2] : center ? center[1] + ',' + center[2] :
      url.searchParams.get('query') || url.searchParams.get('q') || '');
    return { ...(point || {}), url: url.href };
  } catch { return null; }
}
let currentAudio = null;
function audioDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB no disponible')); return; }
    const request = indexedDB.open('nuestra-navidad-audio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('audio');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function storeAudio(blob) {
  const db = await audioDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('audio', 'readwrite');
    transaction.objectStore('audio').put({ blob }, storageKey);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}
async function loadAudio() {
  const db = await audioDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('audio', 'readonly');
    const request = transaction.objectStore('audio').get(storageKey);
    request.onsuccess = () => resolve(request.result?.blob);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
  });
}
function blobDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function initializeAudio() {
  if (/^data:audio\/[a-z0-9.+-]+;base64,/i.test(embeddedAudio)) {
    try {
      const [type, data] = embeddedAudio.split(',');
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      currentAudio = new Blob([bytes], { type: type.slice(5).split(';')[0] });
    } catch {}
  }
  try {
    const stored = isViewer ? undefined : await loadAudio();
    if (stored !== undefined) currentAudio = stored;
  } catch {}
  window.refreshMusic?.();
}
// EMPAQUETADO · Convierte archivos del proyecto en un HTML autónomo al descargar.
async function embedProjectFiles(doc, exportGift) {
  async function resource(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error('No se pudo leer ' + url);
    return response;
  }
  for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
    const style = doc.createElement('style');
    style.textContent = await (await resource(link.getAttribute('href'))).text();
    link.replaceWith(style);
  }
  for (const script of doc.querySelectorAll('script[src]')) {
    const inline = doc.createElement('script');
    inline.textContent = await (await resource(script.getAttribute('src'))).text();
    script.replaceWith(inline);
  }
  const art = doc.querySelector('.hero-art img');
  if (art && !art.getAttribute('src').startsWith('data:')) {
    art.src = await blobDataUrl(await (await resource(art.getAttribute('src'))).blob());
  }
  exportGift.photos = await Promise.all(exportGift.photos.map(async src =>
    src.startsWith('data:') ? src : blobDataUrl(await (await resource(src)).blob())));
}
async function downloadGift(editable = false) {
  if (isViewer) return;
  const doc = new DOMParser().parseFromString(portableTemplate, 'text/html');
  const id = globalThis.crypto?.randomUUID?.() || String(Date.now()) + '-' + Math.random().toString(36).slice(2);
  let exportGift = { ...gift };
  if (seedGift.sourceProject) {
    try { await embedProjectFiles(doc, exportGift); }
    catch { toast('Abre el proyecto con el servidor local para descargar una copia completa.'); return; }
  }
  if (currentAudio) {
    try { exportGift.audioData = await blobDataUrl(currentAudio); }
    catch { toast('No se pudo preparar el audio.'); return; }
  }
  doc.querySelector('#gift-data').textContent = JSON.stringify({ id, viewOnly: editable !== true, gift: exportGift }).replace(/</g, '\\u003c');
  const blob = new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = editable === true ? 'nuestra-navidad-editor.html' : 'nuestra-navidad-regalo.html';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Regalo preparado para descargar');
}
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 720 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', .68));
      } catch (error) { reject(error); }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(); };
    img.src = url;
  });
}
const editButton = document.querySelector('#edit-open');
if (!isViewer) {
  editButton.hidden = false;
  editButton.addEventListener('click', () => openPanel('edit'));
}
document.querySelector('#letter-open')?.addEventListener('click', () => openPanel('letter'));
document.querySelectorAll('[data-panel]').forEach(button => button.addEventListener('click', () => openPanel(button.dataset.panel)));
document.querySelector('#dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { clearInterval(timerInterval); activePanel = ''; });
document.querySelectorAll('.navigation a').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.navigation a').forEach(a => a.classList.toggle('active', a === link));
}));
document.addEventListener('click', event => {
  if (!location.hash.startsWith('#regalo=')) return;
  const link = event.target.closest?.('a[href^="#"]');
  if (!link) return;
  const target = document.getElementById(link.getAttribute('href').slice(1));
  if (target) { event.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
});
const snowfall = document.querySelector('.snowfall');
for (let i = 0; i < 23; i++) {
  const flake = document.createElement('i');
  const size = 2 + (i % 3) * .7;
  Object.assign(flake.style, {
    left: ((i * 37 + 13) % 100) + '%',
    width: size + 'px', height: size + 'px',
    animationDuration: (8 + (i % 6) * 1.4) + 's',
    animationDelay: (-i * 1.37) + 's'
  });
  snowfall.append(flake);
}
updatePage();
initializeAudio();
if (location.hash.startsWith('#regalo=') && !sharedGift) {
  toast('Este enlace de regalo no es válido.');
  document.querySelector('main').hidden = true;
}

// Shared links and downloaded gifts begin with a sealed envelope.
// SOBRE ANIMADO
const entry = document.querySelector('#gift-entry');
if (entry && isViewer && (sharedGift || seedGift.viewOnly)) {
  const openEntry = document.querySelector('#entry-open');
  const background = [document.querySelector('.site-header'), document.querySelector('main')].filter(Boolean);
  document.querySelector('#entry-name').textContent = gift.salutation || gift.recipient.trim() || 'mi amor';
  const stars = entry.querySelector('.entry-stars');
  for (let i = 0; i < 24; i++) {
    const star = document.createElement('i');
    star.textContent = i % 3 === 0 ? '✦' : '✧';
    Object.assign(star.style, {
      left: ((i * 37 + 7) % 97) + '%', top: ((i * 23 + 9) % 91) + '%',
      fontSize: (9 + i % 4 * 4) + 'px', animationDelay: (-i * .37) + 's',
      animationDuration: (2.3 + i % 5 * .4) + 's'
    });
    stars.append(star);
  }
  background.forEach(node => { node.inert = true; });
  document.documentElement.classList.add('entry-locked');
  entry.hidden = false;
  openEntry.focus({ preventScroll: true });
  openEntry.addEventListener('click', () => {
    if (entry.classList.contains('opening')) return;
    entry.classList.add('opening');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => entry.classList.add('leaving'), reduced ? 0 : 550);
    setTimeout(() => {
      entry.hidden = true;
      background.forEach(node => { node.inert = false; });
      document.documentElement.classList.remove('entry-locked');
      window.scrollTo(0, 0);
      document.querySelector('#hero-title')?.focus({ preventScroll: true });
    }, reduced ? 0 : 1150);
  });
  entry.addEventListener('keydown', event => {
    if (event.key === 'Tab') { event.preventDefault(); openEntry.focus(); }
  });
}
