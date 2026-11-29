// Small Home Assistant WebSocket client. No frontend SDK or Lovelace runtime.
export function normalizeUrl(value) {
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Ange en http- eller https-adress utan användaruppgifter, frågetecken eller #.');
  }
  return url.href.replace(/\/+$/, '');
}

export class HAClient {
  constructor(url, token, { onStatus = () => {}, onChange = () => {}, WebSocketImpl = globalThis.WebSocket,
    timeout = 15000, retryDelay = 1000, heartbeat = 25000 } = {}) {
    this.url = normalizeUrl(url);
    this.token = token;
    this.onStatus = onStatus;
    this.onChange = onChange;
    this.WebSocketImpl = WebSocketImpl;
    this.timeout = timeout;
    this.retryDelay = retryDelay;
    this.heartbeat = heartbeat;
    this.pending = new Map();
    this.events = new Map();
    this.subscriptions = new Set();
    this.sequence = 0;
    this.attempt = 0;
    this.stopped = true;
    this.hass = {
      states: {}, areas: {}, devices: {}, entities: {}, services: {}, config: {}, user: {},
      callWS: message => this.callWS(message),
      callService: (domain, service, serviceData = {}, target, _notify, returnResponse = false) => {
        if (!this.ready) return Promise.reject(new Error('Ingen anslutning till Home Assistant. Kommandot skickades inte.'));
        const message = { type: 'call_service', domain, service, service_data: serviceData };
        if (target) message.target = target;
        if (returnResponse) message.return_response = true;
        return this.callWS(message);
      },
      connection: { subscribeMessage: (callback, message) => this.subscribeMessage(callback, message) }
    };
  }

  connect() {
    if (!this.stopped) return;
    this.stopped = false;
    this.open();
  }

  open() {
    if (this.stopped) return;
    this.onStatus('connecting', 'Ansluter till Home Assistant …');
    let socket;
    try { socket = new this.WebSocketImpl(this.url.replace(/^http/, 'ws') + '/api/websocket'); }
    catch (error) { this.onStatus('offline', error.message); this.retry(); return; }
    this.socket = socket;
    this.authenticated = false;
    this.ready = false;
    const handshake = setTimeout(() => socket.close(), this.timeout);
    socket.onmessage = event => {
      if (this.socket !== socket || this.stopped) return;
      let message;
      try { message = JSON.parse(event.data); } catch (_) { return; }
      if (message.type === 'auth_required') {
        socket.send(JSON.stringify({ type: 'auth', access_token: this.token }));
      } else if (message.type === 'auth_invalid') {
        this.close();
        this.onStatus('auth-invalid', 'Token nekades. Skapa en ny åtkomsttoken och försök igen.');
      } else if (message.type === 'auth_ok') {
        clearTimeout(handshake);
        this.authenticated = true;
        this.initialize(socket).catch(error => {
          if (this.socket !== socket || this.stopped) return;
          this.onStatus('offline', 'Kunde inte läsa Home Assistant: ' + error.message);
          socket.close();
        });
      } else if (message.type === 'event') {
        const callback = this.events.get(message.id);
        if (callback) callback(message.event);
      } else if (message.type === 'result' || message.type === 'pong') {
        const item = this.pending.get(message.id);
        if (!item) return;
        clearTimeout(item.timer);
        this.pending.delete(message.id);
        if (message.success === false) {
          const error = new Error(message.error?.message || 'Home Assistant nekade anropet.');
          error.code = message.error?.code;
          item.reject(error);
        } else item.resolve(message.result);
      }
    };
    socket.onerror = () => {}; // onclose owns retries, including TLS/network failures.
    socket.onclose = () => {
      clearTimeout(handshake);
      if (this.socket !== socket) return;
      clearInterval(this.pingTimer);
      this.ready = this.authenticated = false;
      this.rejectPending();
      this.events.clear();
      if (!this.stopped) {
        this.onStatus('offline', 'Anslutningen bröts. Visar senast lästa värden och försöker igen …');
        this.retry();
      }
    };
  }

  async initialize(socket) {
    // Subscribe before requesting the snapshot, then replay intervening changes.
    const buffered = [];
    let live = false;
    const apply = event => {
      const data = event.data || {};
      if (!data.entity_id) return;
      if (data.new_state) this.hass.states[data.entity_id] = data.new_state;
      else delete this.hass.states[data.entity_id];
    };
    await this.send({ type: 'subscribe_events', event_type: 'state_changed' }, event => {
      if (!live) buffered.push(event);
      else { apply(event); this.onChange(this.hass); }
    });
    const [states, config, user] = await Promise.all([
      this.callWS({ type: 'get_states' }), this.callWS({ type: 'get_config' }),
      this.callWS({ type: 'auth/current_user' })
    ]);
    const optional = async type => {
      try { return await this.callWS({ type }); }
      catch (_) { return null; } // Registries may require administrator permissions.
    };
    const [areas, devices, entities, services] = await Promise.all([
      optional('config/area_registry/list'), optional('config/device_registry/list'),
      optional('config/entity_registry/list'), optional('get_services')
    ]);
    if (this.socket !== socket || !this.authenticated || this.stopped) return;
    const index = (items, key) => (items || []).reduce((all, item) => { all[item[key]] = item; return all; }, {});
    this.hass.states = index(states, 'entity_id');
    this.hass.config = config;
    this.hass.user = user;
    this.hass.areas = index(areas, 'area_id');
    this.hass.devices = index(devices, 'id');
    this.hass.entities = index(entities, 'entity_id');
    // The engine uses the frontend's normalized "hidden" field.
    Object.values(this.hass.entities).forEach(entity => { entity.hidden = !!entity.hidden_by; });
    this.hass.services = services || {};
    buffered.forEach(apply);
    live = true;
    this.ready = true;
    this.attempt = 0;
    for (const subscription of this.subscriptions) {
      this.startSubscription(subscription).catch(error => {
        if (this.ready) this.onStatus('warning', 'En prenumeration kunde inte återanslutas: ' + error.message);
      });
    }
    this.onChange(this.hass);
    this.onStatus('ready', '');
    this.pingTimer = setInterval(() => {
      this.callWS({ type: 'ping' }).catch(() => socket.close());
    }, this.heartbeat);
  }

  send(message, callback) {
    if (!this.authenticated || this.socket?.readyState !== 1) {
      return Promise.reject(new Error('Ingen anslutning till Home Assistant. Kommandot skickades inte.'));
    }
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.events.delete(id);
        reject(new Error('Home Assistant svarade inte i tid.'));
      }, this.timeout);
      this.pending.set(id, { resolve, reject, timer });
      if (callback) this.events.set(id, callback);
      try { this.socket.send(JSON.stringify({ ...message, id })); }
      catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        this.events.delete(id);
        reject(error);
      }
    });
  }

  callWS(message) { return this.send(message); }

  async startSubscription(subscription) {
    subscription.id = this.sequence + 1;
    try { await this.send(subscription.message, subscription.callback); }
    catch (error) { this.events.delete(subscription.id); throw error; }
  }

  async subscribeMessage(callback, message) {
    const subscription = { callback, message };
    this.subscriptions.add(subscription);
    try { await this.startSubscription(subscription); }
    catch (error) { this.subscriptions.delete(subscription); throw error; }
    return async () => {
      this.subscriptions.delete(subscription);
      this.events.delete(subscription.id);
      if (this.ready) {
        await this.callWS({ type: 'unsubscribe_events', subscription: subscription.id });
      }
    };
  }

  retry() {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.open(), Math.min(30000, this.retryDelay * Math.pow(2, this.attempt++)));
  }

  rejectPending() {
    this.pending.forEach(item => {
      clearTimeout(item.timer);
      item.reject(new Error('Anslutningen bröts. Kommandot skickas inte igen automatiskt.'));
    });
    this.pending.clear();
  }

  close() {
    this.stopped = true;
    this.ready = this.authenticated = false;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    this.rejectPending();
    this.events.clear();
    this.subscriptions.clear();
    if (this.socket) this.socket.close();
  }
}
