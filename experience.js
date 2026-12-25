// INTERACCIONES · ruleta, cupones, contador, mapa y canción
// All interactions run in the visitor's browser. No server is required.
const svgNS = 'http://www.w3.org/2000/svg';
const activityIcons = ['dance', 'ice', 'food', 'film', 'walk', 'coffee', 'fire', 'surprise'];
const wheelColors = ['#e7b49f', '#e8cf91', '#b9cbb2', '#dcab9e', '#a9c4af', '#eed9ae', '#d6a3a0', '#c9bbd8'];
function couponIcon(title) {
  const text = title.toLocaleLowerCase('es');
  if (text.includes('sushi')) return 'sushi';
  if (text.includes('helado')) return 'ice';
  if (text.includes('baile')) return 'dance';
  if (text.includes('película')) return 'film';
  if (text.includes('pintura')) return 'paint';
  if (text.includes('pasión')) return 'fire';
  return 'heart';
}
const segmentAngle = 360 / gift.activities.length;
const isSurprise = label => label.trim().toLocaleLowerCase('es') === 'sorpresa';
const wheel = document.querySelector('#wheel');
const spinButton = document.querySelector('#spin-button');
const result = document.querySelector('#wheel-result');
let spinState = 'idle', rotation = 0, lastFrame = 0, animationId = 0;
let couponState = {};
const couponStorageKey = storageKey + '-coupons';
try { couponState = JSON.parse(localStorage.getItem(couponStorageKey) || '{}') || {}; } catch {}
let revealedCoupons = {};
try { revealedCoupons = JSON.parse(localStorage.getItem(couponStorageKey + '-revealed') || '{}') || {}; } catch {}

function svgNode(tag, attrs = {}) {
  const node = document.createElementNS(svgNS, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}
function icon(name, className = 'icon') {
  const node = svgNode('svg', { class: className, 'aria-hidden': 'true' });
  node.append(svgNode('use', { href: '#i-' + name }));
  return node;
}
function point(degrees, radius) {
  const a = degrees * Math.PI / 180;
  return [200 + Math.cos(a) * radius, 200 + Math.sin(a) * radius];
}
function drawWheel() {
  wheel.replaceChildren();
  wheel.append(svgNode('circle', { cx: 200, cy: 200, r: 195, fill: '#c6a568' }));
  wheel.append(svgNode('circle', { cx: 200, cy: 200, r: 188, fill: '#f9e8bd', stroke: '#80613a', 'stroke-width': 1 }));
  gift.activities.forEach((label, index) => {
    const start = -90 - segmentAngle / 2 + index * segmentAngle, end = start + segmentAngle;
    const a = point(start, 181), b = point(end, 181);
    wheel.append(svgNode('path', {
      d: 'M200 200 L' + a.join(' ') + ' A181 181 0 0 1 ' + b.join(' ') + ' Z',
      fill: wheelColors[index], stroke: '#faf0d5', 'stroke-width': 2
    }));
    const group = svgNode('g', { transform: 'rotate(' + (index * segmentAngle) + ' 200 200)' });
    const use = svgNode('use', { href: '#i-' + (isSurprise(label) ? 'surprise' : activityIcons[index]), x: 186, y: 52, width: 28, height: 28,
      fill: 'none', stroke: '#30463a', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    group.append(use);
    const lines = [''];
    label.split(/\s+/).forEach(word => {
      const last = lines.length - 1;
      if (lines[last] && (lines[last] + ' ' + word).length > 12 && lines.length < 3) lines.push(word);
      else lines[last] += (lines[last] ? ' ' : '') + word;
    });
    lines.forEach((line, lineIndex) => {
      const text = svgNode('text', { x: 200, y: 96 + lineIndex * 12, 'text-anchor': 'middle',
        fill: '#263a30', 'font-size': line.length > 14 ? 8 : 10.5, 'font-weight': 650, 'font-family': 'Segoe UI, Arial, sans-serif' });
      text.textContent = line; group.append(text);
    });
    wheel.append(group);
  });
  for (let i = 0; i < 48; i++) {
    const [cx, cy] = point(i * 7.5, 190.5);
    wheel.append(svgNode('circle', { cx, cy, r: 1.35, fill: '#80613a' }));
  }
  wheel.append(svgNode('circle', { cx: 200, cy: 200, r: 39, fill: '#284536', stroke: '#e7ce93', 'stroke-width': 5 }));
}
function renderActivities() {
  const list = document.querySelector('#activity-list');
  list.replaceChildren();
  gift.activities.forEach((label, index) => {
    const chip = element('span', 'activity-chip');
    const dot = element('i'); dot.style.background = wheelColors[index];
    chip.append(dot, element('span', '', label)); list.append(chip);
  });
  document.querySelector('#wheel-hint').textContent = gift.activities.length + ' ideas para compartir';
}
function paintRotation() { wheel.style.transform = 'rotate(' + rotation + 'deg)'; }
function spinFrame(time) {
  if (spinState !== 'spinning') return;
  if (lastFrame) rotation += Math.min(time - lastFrame, 50) * .19;
  lastFrame = time; paintRotation();
  animationId = requestAnimationFrame(spinFrame);
}
function stopWheel() {
  spinState = 'stopping'; cancelAnimationFrame(animationId);
  spinButton.disabled = true; spinButton.textContent = 'Eligiendo…';
  const index = Math.floor(Math.random() * gift.activities.length);
  const desired = (360 - index * segmentAngle) % 360;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
  const extra = reduced ? 0 : 720;
  const target = Math.ceil((rotation + extra - desired) / 360) * 360 + desired;
  const start = rotation, duration = reduced ? 180 : 3000;
  let began;
  function decelerate(time) {
    if (began === undefined) began = time;
    const progress = Math.min(1, (time - began) / duration);
    rotation = start + (target - start) * (1 - Math.pow(1 - progress, 3));
    paintRotation();
    if (progress < 1) { animationId = requestAnimationFrame(decelerate); return; }
    rotation = ((rotation % 360) + 360) % 360; paintRotation();
    spinState = 'idle'; spinButton.disabled = false; spinButton.textContent = 'Girar otra vez';
    result.hidden = false;
    const picked = isSurprise(gift.activities[index])
      ? gift.activities.filter(label => !isSurprise(label)) : null;
    const plan = picked?.length ? picked[Math.floor(Math.random() * picked.length)] : gift.activities[index];
    result.textContent = (picked ? '¡Sorpresa! · ' : 'Nuestro próximo plan · ') + plan;
  }
  animationId = requestAnimationFrame(decelerate);
}
spinButton.addEventListener('click', () => {
  if (spinState === 'spinning') { stopWheel(); return; }
  if (spinState !== 'idle') return;
  spinState = 'spinning'; lastFrame = 0; result.hidden = true;
  spinButton.textContent = 'Parar'; animationId = requestAnimationFrame(spinFrame);
});

function saveCoupons() {
  try { localStorage.setItem(couponStorageKey, JSON.stringify(couponState)); } catch {}
}
function showCoupon(card, title, index, key) {
    const used = Boolean(couponState[key]);
    card.replaceChildren();
    card.className = 'coupon-card coupon-revealed' + (used ? ' redeemed' : '');
    const top = element('div', 'coupon-top');
    const badge = element('span', 'coupon-icon'); badge.append(icon(couponIcon(title)));
    top.append(badge, element('span', 'coupon-number', 'N.º ' + String(index + 1).padStart(2, '0')));
    const headingEl = element('h3', '', title);
    const subtitle = element('p', '', used ? 'Canjeado en este dispositivo.' : 'Un momento para disfrutar juntos.');
    const bottom = element('div', 'coupon-bottom');
    const button = action(used ? 'Deshacer canje' : 'Canjear cupón', 'coupon-action', () => {
      heading('CUPONES DE AMOR', used ? '¿Deshacer el canje?' : '¿Canjear este cupón?');
      content.append(element('p', '', used ? 'El cupón volverá a estar disponible.' : '«' + title + '» quedará marcado como canjeado en este navegador.'));
      const actions = element('div', 'form-actions');
      actions.append(action(used ? 'Deshacer' : 'Confirmar canje', 'primary-button dark-button', () => {
        if (used) delete couponState[key]; else couponState[key] = true;
        saveCoupons(); renderCoupons(); dialog.close(); toast(used ? 'Cupón disponible' : 'Cupón canjeado');
      }), action('Cancelar', 'secondary-button', () => dialog.close()));
      content.append(actions); if (!dialog.open) dialog.showModal();
    });
    bottom.append(element('span', 'coupon-tag', used ? 'CANJEADO' : 'PARA DOS'), button);
    card.append(top, headingEl, subtitle, bottom);
}
function scratchCoupon(card, title, index, key) {
  const canvas = element('canvas', 'scratch-canvas');
  canvas.width = 480; canvas.height = 210; canvas.tabIndex = 0;
  canvas.setAttribute('role', 'button');
  canvas.setAttribute('aria-label', 'Revelar cupón ' + (index + 1) + '. Pulsa Enter o espacio.');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) { showCoupon(card, title, index, key); return; }
  const foil = ctx.createLinearGradient(0, 0, 480, 210);
  [[0, '#b4bfae'], [.19, '#dfe2cd'], [.36, '#a1af9e'], [.52, '#e4dfc6'], [.7, '#b2bca9'], [1, '#d6d9c1']]
    .forEach(([stop, color]) => foil.addColorStop(stop, color));
  ctx.fillStyle = foil; ctx.fillRect(0, 0, 480, 210);
  ctx.strokeStyle = 'rgba(74, 94, 74, .12)'; ctx.lineWidth = 1;
  for (let x = -210; x < 480; x += 9) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 210, 210); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(73, 91, 70, .45)'; ctx.setLineDash([5, 5]);
  ctx.strokeRect(13, 13, 454, 184); ctx.setLineDash([]);
  ctx.fillStyle = '#415642'; ctx.textAlign = 'center';
  ctx.font = '32px Georgia, serif'; ctx.fillText('✦', 240, 69);
  ctx.font = 'bold 24px Segoe UI, Arial, sans-serif'; ctx.fillText('Raspa aquí', 240, 105);
  ctx.font = '15px Segoe UI, Arial, sans-serif'; ctx.fillText('Cupón ' + String(index + 1).padStart(2, '0'), 240, 135);
  ctx.font = '20px Georgia, serif'; ctx.fillText('✧     ✦     ✧', 240, 171);
  card.className = 'coupon-card scratch-card';
  const underlay = element('div', 'scratch-underlay');
  underlay.setAttribute('aria-hidden', 'true');
  underlay.append(icon(couponIcon(title)), element('span', '', title));
  card.append(underlay, canvas);
  const hint = element('button', 'scratch-hint', 'Revelar cupón');
  hint.type = 'button';
  hint.addEventListener('click', () => reveal(true));
  card.append(hint);
  let drawing = false, done = false, previous, distance = 0, lastCheck = 0;
  function reveal(focus = false) {
    if (done) return;
    done = true; revealedCoupons[key] = true;
    try { localStorage.setItem(couponStorageKey + '-revealed', JSON.stringify(revealedCoupons)); } catch {}
    showCoupon(card, title, index, key);
    if (focus) card.querySelector('button')?.focus();
  }
  function position(event) {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * canvas.width / rect.width,
      (event.clientY - rect.top) * canvas.height / rect.height];
  }
  function check() {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0, sampled = 0;
    for (let y = 0; y < canvas.height; y += 8) for (let x = 0; x < canvas.width; x += 8) {
      sampled++; if (pixels[(y * canvas.width + x) * 4 + 3] < 128) cleared++;
    }
    if (cleared / sampled >= .4) reveal();
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || done) return;
    event.preventDefault(); drawing = true; distance = 0; previous = position(event);
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(previous[0], previous[1], 26, 0, Math.PI * 2); ctx.fill();
  });
  canvas.addEventListener('pointermove', event => {
    if (!drawing || done) return;
    const next = position(event);
    distance += Math.hypot(next[0] - previous[0], next[1] - previous[1]);
    ctx.lineWidth = 52; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(...previous); ctx.lineTo(...next); ctx.stroke(); previous = next;
    if (performance.now() - lastCheck > 80) { lastCheck = performance.now(); check(); }
  });
  canvas.addEventListener('pointerup', () => {
    if (!drawing || done) return;
    drawing = false;
    if (distance < 8) reveal(); else check();
  });
  canvas.addEventListener('pointercancel', () => { drawing = false; });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); reveal(true); }
  });
  canvas.addEventListener('click', event => { if (event.detail === 0) reveal(true); });
}
function renderCoupons() {
  const grid = document.querySelector('#coupon-grid');
  const cards = [];
  gift.coupons.forEach((title, index) => {
    const key = title + ':' + index;
    const card = element('article', 'coupon-card');
    if (revealedCoupons[key] || couponState[key]) showCoupon(card, title, index, key);
    else {
      try { scratchCoupon(card, title, index, key); }
      catch (error) {
        card.replaceChildren();
        const reveal = action('Revelar cupón ' + (index + 1), 'outline-button', () => showCoupon(card, title, index, key));
        card.append(reveal);
      }
    }
    cards.push(card);
  });
  grid.replaceChildren(...cards);
}
function renderClock() {
  const container = document.querySelector('#live-clock');
  const date = new Date(gift.date + 'T00:00:00');
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000)) || 0;
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  if (!container.children.length) {
    ['días', 'horas', 'min', 'seg'].forEach(label => {
      const cell = element('div'); cell.append(element('strong'), element('small', '', label)); container.append(cell);
    });
  }
  values.forEach((value, index) => container.children[index].firstChild.textContent = String(value).padStart(2, '0'));
}
window.refreshExperience = function () {
  cancelAnimationFrame(animationId); spinState = 'idle'; rotation = 0; paintRotation();
  spinButton.textContent = 'Girar ruleta'; result.hidden = true;
  try {
    drawWheel(); renderActivities(); spinButton.disabled = false; spinButton.hidden = false;
    document.querySelector('.wheel-stage')?.classList.add('wheel-enhanced');
    const fallback = document.querySelector('#wheel-fallback');
    if (fallback) fallback.hidden = true;
  } catch (error) { console.warn('Ruleta: se conserva la vista básica.', error); }
  try { renderCoupons(); } catch (error) { console.warn('Se conservan los cupones básicos.', error); }
  try { renderClock(); } catch (error) { console.warn('No se pudo actualizar el contador.', error); }
  window.refreshMap?.(); window.refreshMusic?.();
};
let mapLoaded = false;
const branches = {};
function selectedBranch() {
  const point = parseMapLocation(gift.mapLocation || '');
  return Object.keys(branches).find(key => {
    const branch = parseMapLocation(branches[key].location);
    return point && Math.abs(point.lat - branch.lat) < .0001 && Math.abs(point.lng - branch.lng) < .0001;
  }) || 'custom';
}
function mapDetails() {
  const point = gift.mapLocation ? parseMapLocation(gift.mapLocation) : null;
  const search = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(gift.place);
  return { point, url: point?.url || search };
}
window.refreshMap = function () {
  const { point, url } = mapDetails();
  document.querySelector('#place-title').textContent = gift.place;
  const date = new Date(gift.date + 'T00:00:00');
  const formatted = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  document.querySelector('#meeting-date').textContent = 'Nos conocimos el ' + formatted + '.';
  document.querySelector('#maps-link').href = url;
  const branch = selectedBranch();
  document.querySelector('#branch-field').hidden = isViewer || true;
  document.querySelector('#branch-select').value = branch;
  document.querySelector('#map-note').textContent = branch !== 'custom' ? branches[branch].address
    : point?.lat !== undefined ? 'Ubicación añadida a nuestra historia.'
    : point ? 'Abre Google Maps para ver el punto exacto del enlace.'
    : isViewer ? 'Consulta la ubicación en Google Maps.' : 'Puedes añadir la ubicación exacta en Personalizar.';
  if (mapLoaded) {
    document.querySelector('#map-frame')?.remove();
    document.querySelector('.map-art').style.display = '';
    document.querySelector('#map-caption').hidden = false;
    document.querySelector('#map-caption').textContent = 'Mapa ilustrado';
    document.querySelector('#show-map').textContent = 'Ver mapa';
    mapLoaded = false;
  }
};
document.querySelector('#branch-select').addEventListener('change', event => {
  if (isViewer) return;
  const branch = branches[event.target.value];
  if (!branch) return;
  const wasOpen = mapLoaded;
  const previous = gift.mapLocation;
  gift.mapLocation = branch.location;
  if (!saveGift()) { gift.mapLocation = previous; window.refreshMap(); return; }
  window.refreshMap();
  if (wasOpen) document.querySelector('#show-map').click();
});
document.querySelector('#show-map').addEventListener('click', () => {
  const button = document.querySelector('#show-map');
  if (mapLoaded) {
    document.querySelector('#map-frame')?.remove();
    document.querySelector('.map-art').style.display = '';
    document.querySelector('#map-caption').hidden = false;
    document.querySelector('#map-caption').textContent = 'Mapa ilustrado';
    button.textContent = 'Ver mapa'; mapLoaded = false; return;
  }
  const { point } = mapDetails();
  const frame = element('iframe');
  frame.id = 'map-frame'; frame.title = 'Mapa de ' + gift.place; frame.loading = 'lazy';
  frame.referrerPolicy = 'no-referrer';
  if (point && Number.isFinite(point.lat) && Number.isFinite(point.lng)) {
    const { lat, lng } = point;
    const bbox = [Math.max(-180, lng - .012), Math.max(-85, lat - .007), Math.min(180, lng + .012), Math.min(85, lat + .007)];
    frame.src = 'https://www.openstreetmap.org/export/embed.html?bbox=' + encodeURIComponent(bbox.join(',')) +
      '&layer=mapnik&marker=' + encodeURIComponent(lat + ',' + lng);
  } else {
    frame.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(gift.place) + '&z=15&output=embed';
  }
  document.querySelector('.map-art').style.display = 'none';
  const caption = document.querySelector('#map-caption');
  caption.hidden = Boolean(point && Number.isFinite(point.lat) && Number.isFinite(point.lng));
  caption.textContent = 'Búsqueda aproximada · confirma el punto';
  document.querySelector('#map-stage').append(frame);
  mapLoaded = true;
  document.querySelector('#show-map').textContent = 'Cerrar mapa';
});
let audioUrl = '';
window.refreshMusic = function () {
  document.querySelector('#music-heading').textContent = gift.musicTitle;
    const spotify = document.querySelector('#spotify-link');
    const tracks = {
      'Quiero Ver · Café Tacvba': 'https://open.spotify.com/track/4SgHTtN1fi2akP4jNKZf95',
      'Lo Que Siento · Cuco': 'https://open.spotify.com/track/3zoFkjJCH2ntsad8kfRhyi'
    };
    spotify.hidden = !tracks[gift.musicTitle];
    if (tracks[gift.musicTitle]) spotify.href = tracks[gift.musicTitle];
  const audio = document.querySelector('#gift-audio');
  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = ''; }
  if (currentAudio) {
    audioUrl = URL.createObjectURL(currentAudio); audio.src = audioUrl; audio.hidden = false;
  } else { audio.pause(); audio.removeAttribute('src'); audio.hidden = true; }
};
document.querySelector('#gift-audio').addEventListener('play', () => document.querySelector('.record-art').classList.add('playing'));
document.querySelector('#gift-audio').addEventListener('pause', () => document.querySelector('.record-art').classList.remove('playing'));
window.refreshExperience();
setInterval(renderClock, 1000);

const progressBar = document.querySelector('.scroll-progress span');
const navLinks = [...document.querySelectorAll('.navigation a')];
function updateScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progressBar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
  let current = '';
  navLinks.forEach(link => {
    const section = document.querySelector(link.getAttribute('href'));
    if (section && section.getBoundingClientRect().top < 150) current = link.getAttribute('href');
  });
  navLinks.forEach(link => {
    const active = link.getAttribute('href') === current;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  });
}
let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(() => { updateScroll(); scrollQueued = false; }); }
}, { passive: true });
window.addEventListener('resize', updateScroll);
updateScroll();
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
  }), { threshold: .08 });
  document.querySelectorAll('.reveal').forEach(section => {
    section.classList.add('will-reveal'); observer.observe(section);
  });
}
