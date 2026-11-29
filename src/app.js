import './polyfills.js';
import { HAClient } from './ha-client.js';
import { initEngine } from './motor.js';
import { createDemo } from './demo.js';
import { icons } from './icons.generated.js';

const $ = id => document.getElementById(id);
const storageKey = 'aura.standalone.connection';
let config = {}, client, mountedClient, activeSettings, started = false, demo = false, toastTimer, savedConnection;
const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
const write = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); return true; } catch (_) { return false; } };

window.AuraIcon = (name, size = 20) => `<svg class="aura-icon" aria-hidden="true" viewBox="0 0 24 24" style="width:${size}px;height:${size}px;display:inline-block;flex:none;fill:currentColor"><path d="${icons[name] || icons['mdi:help-circle-outline']}"></path></svg>`;
window.AuraLegacyCSS = !(window.CSS && CSS.supports('color', 'color-mix(in srgb, red, blue)'));
document.documentElement.classList.toggle('legacy-css', window.AuraLegacyCSS);

function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

function setLite(value) {
  document.documentElement.classList.toggle('lite', !!value);
  write('aura.standalone.lite', String(!!value));
}

function apiUrl(path) {
  if (!path) return '';
  return path.charAt(0) === '/' && client ? client.url + path : path;
}
window.AuraApiUrl = apiUrl;

function mount(hass) {
  Object.values(hass.states).forEach(state => {
    if (state.attributes.entity_picture) state.attributes.entity_picture = apiUrl(state.attributes.entity_picture);
  });
  if (!started) {
    initEngine(hass);
    const A = window.Aura;
    A.meddela = notify;
    A.info = (_element, id) => entityDialog(id);
    A.popup = hash => {
      const item = A.k?.dammar?.find(entry => entry.popup === hash);
      if (item) entityDialog(item.e);
      else notify('Den här länken avser en Lovelace-popup. Använd enhetskortets vanliga kontroller i Aura.');
    };
    const click = A.klick;
    A.klick = (event, root) => {
      const link = event.target.closest('[data-a="lank"]');
      if (link) { window.open(apiUrl(link.dataset.v), '_blank', 'noopener,noreferrer'); return; }
      return click(event, root);
    };
    const slide = A.glidare;
    A.glidare = root => {
      if (!document.documentElement.classList.contains('lite') && Element.prototype.animate) slide(root);
    };
    A.gnFilm = (() => { const original = A.gnFilm; return (...args) => {
      if (!document.documentElement.classList.contains('lite') && original) return original(...args);
    }; })();
    window.__auraKalla = 'Fristående webbapp · app.js';
    started = true;
  }
  const A = window.Aura;
  if (mountedClient !== client) {
    // A new login owns new subscriptions. Reconnects of the same client restore
    // subscriptions themselves and keep the engine's cached UI.
    A.todoSub = {};
    A.vaderSub = {};
    A.todo = {};
    A.vader = {};
    A.kal = {};
    mountedClient = client;
  }
  A.hass = hass;
  // Only rebuild the shell when the entity inventory/config changes.
  // State changes patch the active cards and preserve focused inputs.
  const previous = A.skalK;
  const html = A.render($('app'), activeSettings);
  if (previous !== A.skalK || !$('app').firstChild) $('app').innerHTML = html;
  A.patchaSnart();
}

function status(state, message) {
  $('connection').textContent = message;
  $('connection').hidden = state === 'ready';
  document.documentElement.classList.toggle('has-banner', state !== 'ready');
  document.documentElement.classList.toggle('disconnected', state !== 'ready' && state !== 'warning');
  requestAnimationFrame(() => {
    const root = document.querySelector('#app .aura');
    if (root && window.Aura) window.Aura.hojd(root);
  });
  if (state === 'ready') {
    $('setup').hidden = true;
    $('app').hidden = false;
    $('connection-settings').hidden = false;
    $('connect').disabled = false;
    if (savedConnection && !write(storageKey, JSON.stringify(savedConnection))) {
      notify('Webbläsaren tillåter inte lokal lagring. Anslutningen gäller tills sidan stängs.');
    }
    mount(client.hass);
  } else if (state === 'auth-invalid') {
    write(storageKey, null);
    savedConnection = null;
    $('setup').hidden = false;
    $('app').hidden = true;
    $('setup-error').textContent = message;
    $('ha-token').value = '';
    $('connect').disabled = false;
  } else if (state === 'offline') {
    $('connect').disabled = false;
    if (!started) $('setup-error').textContent = message;
  }
}

function connect(event) {
  if (event) event.preventDefault();
  $('setup-error').textContent = '';
  if (client) client.close();
  const url = $('ha-url').value.trim(), token = $('ha-token').value.trim();
  if (!token) { $('setup-error').textContent = 'Ange en åtkomsttoken.'; return; }
  if (location.protocol === 'https:' && /^http:\/\//i.test(url)) {
    $('setup-error').textContent = 'En HTTPS-sida behöver en HTTPS-adress till Home Assistant.'; return;
  }
  try {
    client = new HAClient(url, token, {
      onStatus: status,
      onChange: hass => { if (client.ready && started) mount(hass); }
    });
    savedConnection = $('remember').checked ? { url: client.url, token } : null;
    write(storageKey, null);
    setLite($('lite').checked);
    activeSettings = config.mitt_hem || {};
    $('connect').disabled = true;
    client.connect();
  } catch (error) { $('setup-error').textContent = error.message; $('connect').disabled = false; }
}

function openDialog(title, html) {
  const old = $('standalone-dialog');
  if (old) old.close();
  const previousFocus = document.activeElement;
  const wrapper = document.createElement('div');
  wrapper.id = 'standalone-dialog';
  wrapper.className = 'standalone-overlay';
  wrapper.innerHTML = `<section class="standalone-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button class="dialog-close" aria-label="Stäng">✕</button><h2>${esc(title)}</h2>${html}</section>`;
  const close = () => {
    if (wrapper.cleanup) wrapper.cleanup();
    wrapper.remove();
    document.removeEventListener('keydown', keydown);
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  };
  wrapper.close = close;
  const keydown = event => {
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') {
      const inputs = wrapper.querySelectorAll('button, input, select, a[href]');
      const first = inputs[0], last = inputs[inputs.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  wrapper.addEventListener('click', event => { if (event.target === wrapper || event.target.closest('.dialog-close')) close(); });
  document.addEventListener('keydown', keydown);
  document.body.appendChild(wrapper);
  wrapper.querySelector('button').focus();
  return wrapper;
}

function entityDialog(id) {
  const state = window.Aura.hass.states[id];
  if (!state) return notify('Entiteten finns inte: ' + id);
  const domain = id.split('.')[0], attrs = state.attributes;
  const button = (label, service, data = {}) => `<button data-service="${service}" data-json="${esc(JSON.stringify(data))}">${label}</button>`;
  const select = (label, values, value, command, key) => !values?.length ? '' : `<label>${label}
    <select data-select="${key}" data-command="${command}">${values.map(option => `<option value="${esc(option)}" ${option === value ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`;
  const number = (label, value, min, max, step, command, key, type = 'number') => `<label>${label}
    <input data-number="${key}" data-command="${command}" type="${type}" min="${esc(min)}" max="${esc(max)}" step="${esc(step)}" value="${esc(value)}"></label>`;
  let controls = '';
  if (['light', 'switch', 'input_boolean', 'fan'].includes(domain)) controls += button('Slå på', 'turn_on') + button('Stäng av', 'turn_off');
  if (domain === 'light') controls += '<button data-light-panel>Ljusstyrka och färg</button>';
  if (domain === 'fan' && attrs.percentage != null) controls += number('Hastighet (%)', attrs.percentage, 0, 100, attrs.percentage_step || 1, 'set_percentage', 'percentage', 'range');
  if (domain === 'lock') controls += button('Lås', 'lock') + button('Lås upp', 'unlock');
  if (domain === 'vacuum') {
    controls += button('Starta', 'start') + button('Pausa', 'pause') + button('Stoppa', 'stop') + button('Till laddaren', 'return_to_base');
    controls += select('Sugkraft', attrs.fan_speed_list, attrs.fan_speed, 'set_fan_speed', 'fan_speed');
    const map = window.Aura.k.dammar.find(item => item.e === id)?.karta;
    if (map) controls += `<button data-show-entity="${esc(map)}">Karta</button>`;
  }
  if (domain === 'cover') {
    controls += button('Öppna', 'open_cover') + button('Stoppa', 'stop_cover') + button('Stäng', 'close_cover');
    if (attrs.current_position != null) controls += number('Öppning (%)', attrs.current_position, 0, 100, 1, 'set_cover_position', 'position', 'range');
  }
  if (domain === 'media_player') {
    controls += button('Spela/pausa', 'media_play_pause') + button('Föregående', 'media_previous_track') + button('Nästa', 'media_next_track');
    if (attrs.volume_level != null) controls += number('Volym', attrs.volume_level, 0, 1, 0.01, 'volume_set', 'volume_level', 'range');
    controls += select('Källa', attrs.source_list, attrs.source, 'select_source', 'source');
  }
  if (domain === 'scene' || domain === 'script') controls += button('Aktivera', 'turn_on');
  if (domain === 'button' || domain === 'input_button') controls += button('Tryck', 'press');
  if (domain === 'climate') {
    controls += number('Temperatur', attrs.temperature, attrs.min_temp || 5, attrs.max_temp || 35, attrs.target_temp_step || 0.5, 'set_temperature', 'temperature');
    controls += select('Driftläge', attrs.hvac_modes, state.state, 'set_hvac_mode', 'hvac_mode');
    controls += select('Förinställning', attrs.preset_modes, attrs.preset_mode, 'set_preset_mode', 'preset_mode');
    controls += select('Fläkt', attrs.fan_modes, attrs.fan_mode, 'set_fan_mode', 'fan_mode');
    controls += select('Luftriktning', attrs.swing_modes, attrs.swing_mode, 'set_swing_mode', 'swing_mode');
  }
  if (domain === 'number' || domain === 'input_number') {
    controls += `<label>Värde <input data-number="value" data-command="set_value" type="number" min="${esc(attrs.min)}" max="${esc(attrs.max)}" step="${esc(attrs.step || 1)}" value="${esc(state.state)}"></label>`;
  }
  if (domain === 'select' || domain === 'input_select') {
    controls += select('Val', attrs.options, state.state, 'select_option', 'option');
  }
  if (domain === 'input_text' || domain === 'text') controls += `<label>Text <input data-text value="${esc(state.state)}" maxlength="${esc(attrs.max || 255)}"></label>`;
  if (domain === 'input_datetime') {
    if (attrs.has_date) controls += `<label>Datum <input data-date type="date" value="${esc(state.state.slice(0, 10))}"></label>`;
    if (attrs.has_time) controls += `<label>Tid <input data-time type="time" step="1" value="${esc(state.state.slice(-8))}"></label>`;
  }
  let stream = false;
  const imageUrl = () => {
    const attributes = window.Aura.hass.states[id]?.attributes || attrs;
    return apiUrl(attributes.access_token ? `/api/${domain === 'image' ? 'image_proxy' : stream ? 'camera_proxy_stream' : 'camera_proxy'}/${encodeURIComponent(id)}?token=${encodeURIComponent(attributes.access_token)}` : attributes.entity_picture);
  };
  if (['camera', 'image'].includes(domain) && imageUrl()) {
    controls += `<img class="entity-camera" src="${esc(imageUrl())}" alt="${esc(attrs.friendly_name || id)}">`;
    if (domain === 'camera' && attrs.access_token) controls += '<button data-camera-live>Live</button>';
  }
  const panel = openDialog(attrs.friendly_name || id, `<p class="entity-id">${esc(id)}</p><p>Status: <strong data-entity-state>${esc(state.state)}</strong> ${esc(attrs.unit_of_measurement || '')}</p>
    <div class="entity-controls">${controls}</div><div data-history></div><details><summary>Attribut</summary><dl>${Object.keys(attrs).filter(key => !/token/i.test(key)).map(key => `<dt>${esc(key)}</dt><dd>${esc(typeof attrs[key] === 'object' ? JSON.stringify(attrs[key]) : attrs[key])}</dd>`).join('')}</dl></details>`);
  const send = (service, data) => window.Aura.hass.callService(domain, service, { entity_id: id, ...data }).catch(error => notify(error.message));
  panel.addEventListener('click', event => {
    if (event.target.closest('[data-light-panel]')) { panel.close(); window.Aura.ljuspanel(id); return; }
    const map = event.target.closest('[data-show-entity]');
    if (map) { entityDialog(map.dataset.showEntity); return; }
    const live = event.target.closest('[data-camera-live]');
    if (live) { stream = !stream; live.textContent = stream ? 'Stillbild' : 'Live'; panel.querySelector('.entity-camera').src = imageUrl(); return; }
    const target = event.target.closest('[data-service]');
    if (target) send(target.dataset.service, JSON.parse(target.dataset.json));
  });
  panel.addEventListener('change', event => {
    if (event.target.hasAttribute('data-number') && event.target.checkValidity()) {
      send(event.target.dataset.command, { [event.target.dataset.number]: +event.target.value });
    }
    if (event.target.hasAttribute('data-select')) send(event.target.dataset.command, { [event.target.dataset.select]: event.target.value });
    if (event.target.hasAttribute('data-text')) send('set_value', { value: event.target.value });
    if (event.target.hasAttribute('data-date')) send('set_datetime', { date: event.target.value });
    if (event.target.hasAttribute('data-time')) send('set_datetime', { time: event.target.value });
  });
  let ticks = 0;
  const timer = setInterval(() => {
    const current = window.Aura.hass.states[id];
    if (current) panel.querySelector('[data-entity-state]').textContent = current.state;
    const image = panel.querySelector('.entity-camera');
    if (image && !stream && ++ticks % 10 === 0) image.src = imageUrl() + (imageUrl().includes('?') ? '&' : '?') + 't=' + Date.now();
  }, 1000);
  panel.cleanup = () => clearInterval(timer);
  if (domain === 'sensor' && Number.isFinite(Number(state.state))) {
    window.Aura.hass.callWS({ type: 'history/history_during_period', start_time: new Date(Date.now() - 86400000).toISOString(),
      entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: true }).then(data => {
      if (!panel.isConnected) return;
      const points = (data[id] || []).map(row => ({ value: Number(row.s ?? row.state),
        time: row.lu || row.lc ? (row.lu || row.lc) * 1000 : Date.parse(row.last_updated || row.last_changed) })).filter(point => Number.isFinite(point.value) && Number.isFinite(point.time));
      if (points.length < 2) return;
      const min = Math.min(...points.map(point => point.value)), max = Math.max(...points.map(point => point.value));
      const start = points[0].time, span = Math.max(1, points[points.length - 1].time - start);
      const line = points.map(point => `${5 + (point.time - start) / span * 390},${90 - (point.value - min) / (max - min || 1) * 80}`).join(' ');
      panel.querySelector('[data-history]').innerHTML = `<p>Senaste dygnet · ${esc(min)}–${esc(max)} ${esc(attrs.unit_of_measurement || '')}</p>
        <svg viewBox="0 0 400 100" role="img" aria-label="Historik för senaste dygnet"><polyline points="${line}" fill="none" stroke="#8c632f" stroke-width="2"/></svg>`;
    }).catch(() => {});
  }
}

function connectionDialog() {
  const panel = openDialog('Anslutning', `<p>${demo ? 'Demoläge – inga riktiga enheter styrs.' : esc(client.url)}</p>
    <label class="check"><input id="settings-lite" type="checkbox" ${document.documentElement.classList.contains('lite') ? 'checked' : ''}> Lättläge</label>
    <p class="help">Webbläsare: ${esc(navigator.userAgent)}</p>
    <button id="disconnect">${demo ? 'Avsluta demo' : 'Logga ut / byt anslutning'}</button>`);
  panel.querySelector('#settings-lite').onchange = event => {
    setLite(event.target.checked);
    if (window.Aura) { window.Aura.skalK = null; mount(window.Aura.hass); }
  };
  panel.querySelector('#disconnect').onclick = () => {
    write(storageKey, null);
    if (client) client.close();
    location.replace(location.pathname); // Reload clears all engine timers and integration caches.
  };
}

function startDemo() {
  demo = true;
  if (client) { client.close(); client = null; }
  savedConnection = null;
  const data = createDemo(hass => mount(hass));
  activeSettings = data.settings;
  setLite($('lite').checked);
  $('setup').hidden = true;
  $('app').hidden = false;
  $('connection-settings').hidden = false;
  $('connection').hidden = false;
  $('connection').textContent = 'Demoläge · inga riktiga enheter styrs';
  document.documentElement.classList.add('has-banner');
  document.documentElement.classList.remove('disconnected');
  mount(data.hass);
}

async function boot() {
  $('ha-url').value = location.origin;
  const flex = document.createElement('div');
  flex.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  flex.appendChild(document.createElement('div'));
  flex.appendChild(document.createElement('div'));
  document.body.appendChild(flex);
  document.documentElement.classList.toggle('no-flex-gap', flex.scrollHeight !== 1);
  flex.remove();
  try {
    const query = new URLSearchParams(location.search);
    const urlToken = query.get('token');
    if (urlToken !== null) {
      query.delete('token');
      const search = query.toString();
      history.replaceState(history.state, '', location.pathname + (search ? '?' + search : '') + location.hash);
    }
    const response = await fetch('config.json', { cache: 'no-store' });
    if (response.status === 404) {
      const defaults = await fetch('config.example.json', { cache: 'no-store' });
      if (!defaults.ok) throw new Error('config.example.json saknas.');
      config = await defaults.json();
    } else {
      if (!response.ok) throw new Error('config.json kunde inte läsas (HTTP ' + response.status + ').');
      config = await response.json();
    }
    if (!config || typeof config !== 'object' || Array.isArray(config) ||
        !config.mitt_hem || typeof config.mitt_hem !== 'object' || Array.isArray(config.mitt_hem)) {
      throw new Error('config.json behöver ett objekt med inställningarna i "mitt_hem".');
    }
    const preference = read('aura.standalone.lite');
    $('lite').checked = preference == null ? config.lite !== false : preference === 'true';
    if (config.homeAssistantUrl) $('ha-url').value = config.homeAssistantUrl;
    $('connect-form').onsubmit = connect;
    $('demo').onclick = startDemo;
    $('connection-settings').onclick = connectionDialog;
    if (!window.CSS || !CSS.supports('display', 'grid') || !CSS.supports('--aura-test', '0')) {
      throw new Error('Den här WebView-versionen saknar CSS Grid eller CSS-variabler. Chrome/WebView 57 eller senare behövs.');
    }
    if (urlToken !== null) {
      $('ha-token').value = urlToken.trim();
      $('remember').checked = false;
      return connect();
    }
    if (/(?:^|[?&])demo(?:=1)?(?:&|$)/.test(location.search)) return startDemo();
    const saved = read(storageKey);
    if (saved) {
      let credentials;
      try { credentials = JSON.parse(saved); } catch (_) { write(storageKey, null); }
      if (credentials?.url && credentials?.token) {
        $('ha-url').value = credentials.url;
        $('ha-token').value = credentials.token;
        $('remember').checked = true;
        connect();
      }
    }
  } catch (error) {
    $('setup-error').textContent = 'Kunde inte starta Aura: ' + error.message;
    $('connect').disabled = true;
    $('demo').disabled = true;
  }
}

boot();
