// Local, deterministic demo: never opens a connection or controls real devices.
export function createDemo(onChange) {
  const states = {};
  const add = (entity_id, state, attributes) => {
    states[entity_id] = { entity_id, state, attributes, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() };
  };
  add('light.vardagsrum', 'on', { friendly_name: 'Sofflampan', brightness: 170, supported_color_modes: ['color_temp', 'hs'], rgb_color: [255, 190, 110], color_temp_kelvin: 3000 });
  add('light.kok', 'off', { friendly_name: 'Kökslampan', supported_color_modes: ['brightness'], brightness: 200 });
  add('sensor.temperatur', '21.5', { friendly_name: 'Temperatur', device_class: 'temperature', unit_of_measurement: '°C' });
  add('sensor.fukt', '45', { friendly_name: 'Luftfuktighet', device_class: 'humidity', unit_of_measurement: '%' });
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  add('sensor.elpris', '0.84', { friendly_name: 'Elpris', unit_of_measurement: 'SEK/kWh',
    raw_today: Array.from({ length: 24 }, (_, i) => ({ start: new Date(+midnight + i * 3600000).toISOString(), value: 0.5 + i / 30 })) });
  add('weather.hem', 'partlycloudy', { friendly_name: 'Vädret', temperature: 12, humidity: 65, wind_speed: 8, wind_speed_unit: 'km/h', temperature_unit: '°C' });
  add('climate.huset', 'heat', { friendly_name: 'Värmepump', temperature: 22, current_temperature: 21.5, hvac_modes: ['off', 'heat', 'auto'], min_temp: 16, max_temp: 28, target_temp_step: 0.5 });
  add('cover.gardin', 'open', { friendly_name: 'Gardinen', device_class: 'curtain', current_position: 70, supported_features: 15 });
  add('alarm_control_panel.hem', 'disarmed', { friendly_name: 'Larm', supported_features: 3, code_arm_required: false });
  add('binary_sensor.dorr', 'off', { friendly_name: 'Ytterdörren', device_class: 'door' });
  add('media_player.hogtalare', 'paused', { friendly_name: 'Högtalaren', media_title: 'Demomusik', media_artist: 'Aura', volume_level: 0.35, supported_features: 152461 });
  add('todo.inkop', '1', { friendly_name: 'Inköp' });
  add('person.demo', 'home', { friendly_name: 'Hemma' });
  add('sun.sun', 'above_horizon', { elevation: 25, next_rising: new Date(Date.now() + 86400000).toISOString(), next_setting: new Date(Date.now() + 14400000).toISOString() });
  let items = [{ uid: '1', summary: 'Mjölk', status: 'needs_action' }];
  const subscribers = [];
  const hass = {
    states, areas: {}, entities: {}, devices: {}, services: {},
    config: { version: 'Demo', latitude: 57.7, longitude: 11.9, unit_system: { temperature: '°C' } },
    user: { name: 'Demo', id: 'demo', is_admin: false },
    callWS: async message => {
      if (message.type === 'todo/item/list') return { items };
      if (message.type === 'repairs/list_issues') return { issues: [] };
      if (message.type === 'logbook/get_events') return [];
      if (message.type === 'history/history_during_period') return {};
      if (message.type === 'media_player/browse_media') return { children: [] };
      return {};
    },
    callService: async (domain, service, data = {}, target) => {
      const ids = [].concat(data.entity_id || target?.entity_id || []);
      ids.forEach(id => {
        const state = states[id];
        if (!state) return;
        if (service === 'toggle') state.state = state.state === 'on' ? 'off' : 'on';
        if (service === 'turn_on' || service === 'turn_off') state.state = service === 'turn_on' ? 'on' : 'off';
        if (data.brightness_pct != null) state.attributes.brightness = data.brightness_pct * 2.55;
        ['temperature', 'color_temp_kelvin', 'rgb_color', 'hs_color', 'volume_level'].forEach(key => {
          if (data[key] != null) state.attributes[key] = data[key];
        });
        if (data.hvac_mode) state.state = data.hvac_mode;
        if (service === 'media_play_pause') state.state = state.state === 'playing' ? 'paused' : 'playing';
        if (domain === 'cover') {
          if (service === 'open_cover') state.attributes.current_position = 100;
          if (service === 'close_cover') state.attributes.current_position = 0;
          if (data.position != null) state.attributes.current_position = data.position;
          state.state = state.attributes.current_position ? 'open' : 'closed';
        }
        if (domain === 'alarm_control_panel') state.state = ({ alarm_arm_home: 'armed_home', alarm_arm_away: 'armed_away', alarm_disarm: 'disarmed' })[service] || state.state;
        state.last_updated = new Date().toISOString();
      });
      if (domain === 'todo') {
        if (service === 'add_item') items.push({ uid: String(Date.now()), summary: data.item, status: 'needs_action' });
        if (service === 'update_item') items.forEach(item => { if (item.uid === data.item) item.status = data.status; });
        if (service === 'remove_completed_items') items = items.filter(item => item.status !== 'completed');
        states['todo.inkop'].state = String(items.filter(item => item.status !== 'completed').length);
        subscribers.forEach(callback => callback({ items }));
      }
      onChange(hass);
      return { response: {} };
    },
    connection: {
      subscribeMessage: async (callback, message) => {
        if (message.type === 'todo/item/subscribe') { subscribers.push(callback); callback({ items }); }
        if (message.type === 'weather/subscribe_forecast') callback({ forecast: Array.from({ length: 24 }, (_, i) => ({
          datetime: new Date(Date.now() + i * 3600000).toISOString(), condition: 'partlycloudy', temperature: 12 + Math.sin(i / 4) * 4, templow: 8, precipitation: 0
        })) });
        return () => Promise.resolve();
      }
    }
  };
  return {
    hass,
    settings: {
      _hem_namn: 'Aura · Demo', _plats: 'Göteborg', _tema: 'ljus', _bakgrundsbild: 'oversikt.webp',
      _rum: [
        { namn: 'Vardagsrum', bild: 'vardagsrum.webp', temp: 'sensor.temperatur', fukt: 'sensor.fukt', lampor: [{ entity: 'light.vardagsrum', typ: 'golv' }] },
        { namn: 'Kök', bild: 'kok.webp', lampor: [{ entity: 'light.kok', typ: 'pendel' }] }
      ],
      _vader: 'weather.hem', _elpris: 'sensor.elpris', _temp_inne: 'sensor.temperatur', _fukt_inne: 'sensor.fukt',
      _larm: 'alarm_control_panel.hem', _dorrar: ['binary_sensor.dorr'], _att_gora: 'todo.inkop',
      _norrsken: false, _radar: false, _vilo: false, _valkomst: false, _handelser: false
    }
  };
}
