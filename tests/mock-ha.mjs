import { WebSocketServer } from 'ws';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { staticServer } from '../scripts/serve.mjs';

export async function mockHA(options = {}) {
  const server = staticServer();
  // Never use the developer's real home settings in ordinary test sessions.
  const config = options.config || JSON.parse(await readFile('www/aura/config.example.json', 'utf8'));
  const serve = server.listeners('request')[0];
  server.removeAllListeners('request');
  server.on('request', (request, response) => {
    if (new URL(request.url, 'http://localhost').pathname.endsWith('/config.json')) {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(config));
    } else serve(request, response);
  });
  const ws = new WebSocketServer({ server });
  const commands = [], connections = [], states = options.states || {
    'light.test': { entity_id: 'light.test', state: 'off', attributes: { friendly_name: 'Testlampan', brightness: 128, supported_color_modes: ['brightness'] }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() }
  };
  const emitState = (id, value) => {
    const old = states[id];
    if (value) states[id] = value; else delete states[id];
    ws.clients.forEach(socket => {
      if (socket.readyState !== 1) return;
      socket.subscriptions.forEach((message, subscription) => {
        if (message.event_type === 'state_changed') {
          socket.send(JSON.stringify({ id: subscription, type: 'event', event: { event_type: 'state_changed', data: { entity_id: id, old_state: old, new_state: value } } }));
        }
      });
    });
  };
  ws.on('connection', socket => {
    connections.push(socket);
    socket.subscriptions = new Map();
    socket.send(JSON.stringify({ type: 'auth_required', ha_version: '2026.11' }));
    socket.on('message', raw => {
      const message = JSON.parse(raw);
      commands.push(message);
      const reply = result => socket.send(JSON.stringify({ type: 'result', id: message.id, success: true, result }));
      if (message.type === 'auth') {
        socket.send(JSON.stringify(message.access_token === 'test-token' ? { type: 'auth_ok' } : { type: 'auth_invalid', message: 'Invalid token' }));
      } else if (message.type === 'subscribe_events' || message.type === 'weather/subscribe_forecast' || message.type === 'todo/item/subscribe') {
        socket.subscriptions.set(message.id, message);
        reply(null);
      } else if (message.type === 'unsubscribe_events') {
        socket.subscriptions.delete(message.subscription); reply(null);
      } else if (message.type === 'get_states') {
        const snapshot = Object.values(states).map(state => JSON.parse(JSON.stringify(state)));
        if (options.stateDuringSnapshot) emitState('light.test', { ...states['light.test'], state: 'on' });
        reply(snapshot);
      } else if (message.type === 'get_config') {
        reply({ version: '2026.11', latitude: 57, longitude: 12, unit_system: { temperature: '°C' } });
      } else if (message.type === 'auth/current_user') {
        reply({ id: 'test', name: 'Test', is_admin: !options.registryDenied });
      } else if (message.type.startsWith('config/')) {
        if (options.registryDenied) socket.send(JSON.stringify({ id: message.id, type: 'result', success: false, error: { code: 'unauthorized', message: 'Admin required' } }));
        else if (message.type === 'config/area_registry/list') reply([{ area_id: 'room', name: 'Testrum' }]);
        else if (message.type === 'config/entity_registry/list') reply([{ entity_id: 'light.test', area_id: 'room', hidden_by: null }]);
        else reply([]);
      } else if (message.type === 'get_services') {
        reply({ light: { turn_on: {}, turn_off: {} } });
      } else if (message.type === 'call_service') {
        if (message.service === 'fail') return socket.send(JSON.stringify({ type: 'result', id: message.id, success: false, error: { code: 'test_error', message: 'Service failed' } }));
        if (message.service === 'never_reply') return;
        const id = message.service_data.entity_id || message.target?.entity_id;
        if (states[id] && ['turn_on', 'turn_off', 'toggle'].includes(message.service)) {
          const value = message.service === 'toggle' ? (states[id].state === 'on' ? 'off' : 'on') : message.service === 'turn_on' ? 'on' : 'off';
          emitState(id, { ...states[id], state: value });
        }
        reply(message.return_response ? { response: { test: 'response' }, context: { id: 'context' } } : { context: { id: 'context' } });
      } else if (message.type === 'ping') {
        socket.send(JSON.stringify({ type: 'pong', id: message.id }));
      } else if (message.type === 'repairs/list_issues') reply({ issues: [] });
      else if (message.type === 'history/history_during_period') reply(options.history || {});
      else reply([]);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port, commands, connections, states, emitState,
    emit(type, event) {
      ws.clients.forEach(socket => socket.subscriptions.forEach((message, id) => {
        if (message.type === type) socket.send(JSON.stringify({ id, type: 'event', event }));
      }));
    },
    disconnect() { ws.clients.forEach(socket => socket.terminate()); },
    async close() {
      ws.clients.forEach(socket => socket.terminate());
      await new Promise(resolve => ws.close(resolve));
      await new Promise(resolve => server.close(resolve));
    }
  };
}
