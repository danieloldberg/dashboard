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
      if (link) return notify('Home Assistants administration öppnas separat: ' + apiUrl(link.dataset.v));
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
  if (old) old.remove();
  const previousFocus = document.activeElement;
  const wrapper = document.createElement('div');
  wrapper.id = 'standalone-dialog';
  wrapper.className = 'standalone-overlay';
  wrapper.innerHTML = `<section class="standalone-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button class="dialog-close" aria-label="Stäng">✕</button><h2>${esc(title)}</h2>${html}</section>`;
  const close = () => {
    wrapper.remove();
    document.removeEventListener('keydown', keydown);
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  };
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
  let controls = '';
  if (['light', 'switch', 'input_boolean', 'fan'].includes(domain)) controls += button('Slå på', 'turn_on') + button('Stäng av', 'turn_off');
  if (domain === 'lock') controls += button('Lås', 'lock') + button('Lås upp', 'unlock');
  if (domain === 'vacuum') controls += button('Starta', 'start') + button('Pausa', 'pause') + button('Till laddaren', 'return_to_base');
  if (domain === 'cover') controls += button('Öppna', 'open_cover') + button('Stoppa', 'stop_cover') + button('Stäng', 'close_cover');
  if (domain === 'media_player') controls += button('Spela/pausa', 'media_play_pause') + button('Nästa', 'media_next_track');
  if (domain === 'scene' || domain === 'script') controls += button('Aktivera', 'turn_on');
  if (domain === 'button' || domain === 'input_button') controls += button('Tryck', 'press');
  if (domain === 'climate') {
    controls += `<label>Temperatur <input data-number="temperature" data-command="set_temperature" type="number" min="${esc(attrs.min_temp || 5)}" max="${esc(attrs.max_temp || 35)}" step="${esc(attrs.target_temp_step || 0.5)}" value="${esc(attrs.temperature)}"></label>`;
  }
  if (domain === 'number' || domain === 'input_number') {
    controls += `<label>Värde <input data-number="value" data-command="set_value" type="number" min="${esc(attrs.min)}" max="${esc(attrs.max)}" step="${esc(attrs.step || 1)}" value="${esc(state.state)}"></label>`;
  }
  if (domain === 'select' || domain === 'input_select') {
    controls += `<label>Val <select data-option>${(attrs.options || []).map(option => `<option ${option === state.state ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`;
  }
  if (domain === 'camera') {
    const path = attrs.access_token ? '/api/camera_proxy/' + encodeURIComponent(id) + '?token=' + encodeURIComponent(attrs.access_token) : attrs.entity_picture;
    if (path) controls += `<img class="entity-camera" src="${esc(apiUrl(path))}" alt="${esc(attrs.friendly_name || id)}">`;
  }
  const panel = openDialog(attrs.friendly_name || id, `<p class="entity-id">${esc(id)}</p><p>Status: <strong>${esc(state.state)}</strong></p>
    <div class="entity-controls">${controls}</div><details><summary>Attribut</summary><dl>${Object.keys(attrs).filter(key => !/token/i.test(key)).map(key => `<dt>${esc(key)}</dt><dd>${esc(typeof attrs[key] === 'object' ? JSON.stringify(attrs[key]) : attrs[key])}</dd>`).join('')}</dl></details>`);
  const send = (service, data) => window.Aura.hass.callService(domain, service, { entity_id: id, ...data }).then(() => notify('Kommandot har skickats.'), error => notify(error.message));
  panel.addEventListener('click', event => {
    const target = event.target.closest('[data-service]');
    if (target) send(target.dataset.service, JSON.parse(target.dataset.json));
  });
  panel.addEventListener('change', event => {
    if (event.target.hasAttribute('data-number') && event.target.checkValidity()) {
      send(event.target.dataset.command, { [event.target.dataset.number]: +event.target.value });
    }
    if (event.target.hasAttribute('data-option')) send('select_option', { option: event.target.value });
  });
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
