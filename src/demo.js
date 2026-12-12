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
  // Elbil, laddbox och smart laddning (demo: planerad laddning inatt 23:30–05:30)
  add('sensor.bil_batteri', '36', { friendly_name: 'Bilens batteri', unit_of_measurement: '%', device_class: 'battery' });
  add('sensor.bil_rackvidd', '210', { friendly_name: 'Räckvidd', unit_of_measurement: 'km' });
  add('binary_sensor.bil_kabel', 'on', { friendly_name: 'Kabeln i' });
  add('binary_sensor.bil_laddar', 'on', { friendly_name: 'Laddar' });
  add('sensor.bil_laddeffekt', '10.4', { friendly_name: 'Laddeffekt', unit_of_measurement: 'kW' });
  add('sensor.bil_service', '4488', { friendly_name: 'Service om', unit_of_measurement: 'km' });
  add('number.bil_mal', '90', { friendly_name: 'Laddmål', unit_of_measurement: '%', min: 50, max: 100, step: 5 });
  add('switch.laddbox', 'on', { friendly_name: 'Laddbox' });
  add('sensor.laddbox_status', 'CHARGING', { friendly_name: 'Laddboxens status', device_class: 'enum', options: ['NOT_CONNECTED', 'CONNECTED', 'CHARGING', 'CHARGING_FINISHED'] });
  add('sensor.laddbox_charging_power', '10.4', { friendly_name: 'Laddboxens effekt', unit_of_measurement: 'kW' });
  add('sensor.laddbox_charging_current', '15.2', { friendly_name: 'Laddboxens ström', unit_of_measurement: 'A' });
  add('sensor.laddbox_daily_energy', '6.3', { friendly_name: 'Laddat idag', unit_of_measurement: 'kWh' });
  add('sensor.laddbox_session_energy', '2.4', { friendly_name: 'Sessionens energi', unit_of_measurement: 'kWh' });
  add('sensor.laddbox_session_time', '0.23', { friendly_name: 'Sessionens tid', unit_of_measurement: 'h' });
  add('sensor.laddbox_temperature', '12', { friendly_name: 'Laddboxens temp', unit_of_measurement: '°C' });
  add('sensor.laddbox_current_limit', '16', { friendly_name: 'Max ström', unit_of_measurement: 'A' });
  add('input_select.laddlage', 'Scheduled', { friendly_name: 'Laddläge', options: ['On', 'Scheduled', 'Off'] });
  add('input_datetime.laddlage', '01:30:00', { friendly_name: 'Laddning från', has_date: false, has_time: true });
  add('input_datetime.laddlage', '05:45:00', { friendly_name: 'Laddning till', has_date: false, has_time: true });
  const smartT0 = new Date(midnight);
  const planStart = new Date(+smartT0 + 23.5 * 3600000), planStop = new Date(+smartT0 + 29.5 * 3600000);
  const kvart = Array.from({ length: 192 }, (_, i) => {
    const t = new Date(+smartT0 + i * 900000);
    return { start: t.toISOString(), end: new Date(+t + 900000).toISOString(), value: 0.6 + ((i * 37) % 13) / 10 };
  });
  add('sensor.smartladdning_status', 'charging', { friendly_name: 'Smart laddning status', icon: 'mdi:flash' });
  add('sensor.smartladdning_charging', 'on', { friendly_name: 'Smart laddning', icon: 'mdi:flash', current_price: 0.84,
    charging_is_planned: true, charging_number_of_hours: 6, charging_start_time: planStart.toISOString(), charging_stop_time: planStop.toISOString(),
    raw_two_days: kvart, charging_schedule: kvart.map(x => { const t = Date.parse(x.start);
      return { start: x.start, end: x.end, value: t >= +planStart && t < +planStop ? x.value : 0 }; }) });
  add('switch.smartladdning_smart_charging_activated', 'on', { friendly_name: 'Smart laddning på' });
  add('switch.smartladdning_apply_price_limit', 'off', { friendly_name: 'Använd prisgräns' });
  add('switch.smartladdning_continuous_charging_preferred', 'off', { friendly_name: 'Kontinuerlig laddning' });
  add('switch.smartladdning_keep_charger_on', 'off', { friendly_name: 'Håll laddboxen på' });
  add('switch.smartladdning_opportunistic_charging', 'off', { friendly_name: 'Opportunistisk laddning' });
  add('switch.smartladdning_low_price_charging', 'off', { friendly_name: 'Lågt pris' });
  add('switch.smartladdning_low_soc_charging', 'off', { friendly_name: 'Låg SoC' });
  add('switch.smartladdning_ev_connected', 'on', { friendly_name: 'Bil inkopplad' });
  add('number.smartladdning_electricity_price_limit', '0.50', { friendly_name: 'Prisgräns', unit_of_measurement: 'kr/kWh', min: 0, max: 5, step: 0.01 });
  add('number.smartladdning_minimum_ev_soc', '20', { friendly_name: 'Minsta SoC', unit_of_measurement: '%', min: 0, max: 100, step: 1 });
  add('select.smartladdning_charge_completion_time', '07:00', { friendly_name: 'Klart senast', options: ['None', '06:00', '07:00', '08:00'] });
  add('select.smartladdning_charge_start_time', 'None', { friendly_name: 'Tidigast start', options: ['None', '20:00', '22:00'] });
  add('button.smartladdning_manually_start_charging', new Date().toISOString(), { friendly_name: 'Starta laddning nu' });
  add('button.smartladdning_manually_stop_charging', new Date().toISOString(), { friendly_name: 'Stoppa laddning' });
  // Extra enheter på Hem, vitvaror, matsedel och husläge
  add('switch.tv_plug', 'on', { friendly_name: 'TV Plug' });
  add('timer.kup_varmare', 'idle', { friendly_name: 'Kupévärmare', duration: '00:30:00', editable: true });
  add('input_boolean.tv_volymstak', 'on', { friendly_name: 'TV-volymstak' });
  add('input_number.tv_max_volym', '20', { friendly_name: 'TV maxvolym', min: 0, max: 40, step: 1 });
  add('sensor.tvattmaskin', 'run', { friendly_name: 'Tvättmaskin', icon: 'mdi:washing-machine' });
  add('binary_sensor.torktumlare', 'off', { friendly_name: 'Torktumlare', icon: 'mdi:tumble-dryer' });
  add('sensor.diskmaskin', 'finished', { friendly_name: 'Diskmaskin', icon: 'mdi:dishwasher' });
  add('sensor.skola_lunch', '• Grillkorv med bröd (1 korv)', { friendly_name: 'Skola – Lunch', icon: 'mdi:food', courses: ['Grillkorv med bröd (1 korv)'] });
  add('sensor.skola_meny', '**Lunch:**\n• Julgröt\n• Quorngryta med couscous', { friendly_name: 'Skola – Meny idag', icon: 'mdi:food',
    meals: [{ name: 'Lunch', courses: ['Julgröt', 'Quorngryta med couscous'] }], meal_count: 1 });
  add('input_select.huslage', 'Normal', { friendly_name: 'Husets läge', options: ['Normal', 'Super Saver'] });
  add('input_datetime.huslage_slut', '19:00:00', { friendly_name: 'Super sparläge till', has_date: false, has_time: true });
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
        if ((domain === 'select' || domain === 'input_select') && data.option != null) state.state = data.option;
        if ((domain === 'number' || domain === 'input_number') && data.value != null) state.state = String(data.value);
        if (domain === 'input_datetime') { if (data.time != null) state.state = data.time; if (data.date != null) state.state = data.date; }
        if (domain === 'timer') {
          if (service === 'start') { state.state = 'active'; const dur = String(data.duration || state.attributes.duration || '00:30:00'); state.attributes.duration = dur;
            const delar = dur.split(':').map(Number), sek = delar.length === 3 ? delar[0] * 3600 + delar[1] * 60 + delar[2] : isNaN(+dur) ? 1800 : +dur;
            state.attributes.finishes_at = new Date(Date.now() + sek * 1000).toISOString(); }
          if (service === 'pause') state.state = 'paused';
          if (service === 'cancel') { state.state = 'idle'; delete state.attributes.finishes_at; }
        }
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
      _enheter: [
        { entity: 'switch.tv_plug', namn: 'TV Plug', ikon: 'mdi:power-plug-outline' },
        { entity: 'timer.kup_varmare', namn: 'Kupévärmare', ikon: 'mdi:car-defrost-front', varaktighet: '00:30:00' },
        { entity: 'input_boolean.tv_volymstak', namn: 'TV-volymstak', ikon: 'mdi:volume-high', varde: 'input_number.tv_max_volym', enhet: '%' }
      ],
      _vitvaror: [
        { entity: 'sensor.tvattmaskin', namn: 'Tvättmaskin' }, { entity: 'binary_sensor.torktumlare', namn: 'Torktumlare' },
        { entity: 'sensor.diskmaskin', namn: 'Diskmaskin' }
      ],
      _matsedel: [
        { entity: 'sensor.skola_lunch', namn: 'Skogsgläntan' }, { entity: 'sensor.skola_meny', namn: 'Gånghesterskolan' }
      ],
      _huslage: 'input_select.huslage', _huslage_slut: 'input_datetime.huslage_slut',
      _larm: 'alarm_control_panel.hem', _dorrar: ['binary_sensor.dorr'], _att_gora: 'todo.inkop',
      _norrsken: false, _radar: false, _vilo: false, _valkomst: false, _handelser: false
    }
  };
}
