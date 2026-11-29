import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { HAClient, normalizeUrl } from '../src/ha-client.js';
import { mockHA } from './mock-ha.mjs';

const eventually = async predicate => {
  const deadline = Date.now() + 4000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for test condition');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
};

test('snapshot race, live changes, services, response data and removals', async t => {
  const server = await mockHA({ stateDuringSnapshot: true });
  const client = new HAClient(server.url, 'test-token', { WebSocketImpl: WebSocket, timeout: 300, heartbeat: 60000 });
  t.after(async () => { client.close(); await server.close(); });
  client.connect();
  await eventually(() => client.ready);
  assert.equal(client.hass.states['light.test'].state, 'on');
  assert.equal(client.hass.entities['light.test'].area_id, 'room');
  await client.hass.callService('light', 'turn_off', { entity_id: 'light.test' });
  assert.equal(client.hass.states['light.test'].state, 'off');
  const response = await client.hass.callService('calendar', 'get_events', {}, { entity_id: 'calendar.test' }, false, true);
  assert.deepEqual(response.response, { test: 'response' });
  const command = server.commands.find(item => item.service === 'get_events');
  assert.deepEqual(command.target, { entity_id: 'calendar.test' });
  assert.equal(command.return_response, true);
  await assert.rejects(client.hass.callService('test', 'fail'), /Service failed/);
  await assert.rejects(client.hass.callService('test', 'never_reply'), /inte i tid/);
  server.emitState('light.test', null);
  await eventually(() => !client.hass.states['light.test']);
});

test('reconnect refreshes state and restores exactly one subscription; offline commands are rejected', async t => {
  const server = await mockHA();
  const statuses = [];
  const client = new HAClient(server.url, 'test-token', {
    WebSocketImpl: WebSocket, retryDelay: 25, timeout: 500, heartbeat: 60000,
    onStatus: state => statuses.push(state)
  });
  t.after(async () => { client.close(); await server.close(); });
  client.connect();
  await eventually(() => client.ready);
  const events = [];
  const unsubscribe = await client.hass.connection.subscribeMessage(event => events.push(event), { type: 'todo/item/subscribe', entity_id: 'todo.test' });
  server.emit('todo/item/subscribe', { items: ['before'] });
  await eventually(() => events.length === 1);
  server.disconnect();
  await eventually(() => statuses.includes('offline'));
  await assert.rejects(client.hass.callService('light', 'turn_on', { entity_id: 'light.test' }), /Ingen anslutning/);
  server.states['light.test'].state = 'on';
  await eventually(() => statuses.filter(status => status === 'ready').length === 2);
  assert.equal(client.hass.states['light.test'].state, 'on');
  assert.equal(server.commands.filter(command => command.type === 'call_service').length, 0);
  server.emit('todo/item/subscribe', { items: ['after'] });
  await eventually(() => events.length === 2);
  assert.deepEqual(events[1], { items: ['after'] });
  await unsubscribe();
  assert.equal(server.connections[1].subscriptions.size, 1); // state_changed only
});

test('non-admin registry access still permits startup', async t => {
  const server = await mockHA({ registryDenied: true });
  const client = new HAClient(server.url, 'test-token', { WebSocketImpl: WebSocket });
  t.after(async () => { client.close(); await server.close(); });
  client.connect();
  await eventually(() => client.ready);
  assert.deepEqual(client.hass.entities, {});
  assert.ok(client.hass.states['light.test']);
});

test('invalid auth stops retries, and close cancels an in-flight request', async t => {
  const server = await mockHA();
  const statuses = [];
  const client = new HAClient(server.url, 'bad-token', { WebSocketImpl: WebSocket, onStatus: state => statuses.push(state) });
  t.after(async () => { client.close(); await server.close(); });
  client.connect();
  await eventually(() => statuses.includes('auth-invalid'));
  assert.equal(client.stopped, true);
  client.token = 'test-token';
  client.connect();
  await eventually(() => client.ready);
  const pending = client.hass.callService('test', 'never_reply');
  client.close();
  await assert.rejects(pending, /Anslutningen bröts/);
});

test('normalizes endpoint paths and rejects credentials or query strings', () => {
  assert.equal(normalizeUrl('http://ha.local:8123/'), 'http://ha.local:8123');
  assert.equal(normalizeUrl('https://example.com/ha/'), 'https://example.com/ha');
  for (const url of ['javascript:alert(1)', 'file:///a', 'https://user:password@ha.local', 'https://ha.local/?token=secret']) {
    assert.throws(() => normalizeUrl(url));
  }
});
