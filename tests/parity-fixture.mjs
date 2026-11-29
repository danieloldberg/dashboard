import { createDemo } from '../src/demo.js';

// Synthetic data only. A config can come from a private local export, while all
// values and service responses remain fake and no real devices are contacted.
export function parityFixture(settings) {
  const { hass } = createDemo(() => {});
  const add = (id, state, attributes) => {
    hass.states[id] = { entity_id: id, state, attributes: { friendly_name: id, ...attributes },
      last_changed: new Date().toISOString(), last_updated: new Date().toISOString() };
  };
  const defaults = {
    light: ['on', { brightness: 160, supported_color_modes: ['brightness'] }],
    switch: ['off', {}], binary_sensor: ['off', {}], sensor: ['12', { unit_of_measurement: 'kWh' }],
    climate: ['heat', { temperature: 22, current_temperature: 21, min_temp: 5, max_temp: 40, target_temp_step: 0.5, hvac_modes: ['off', 'heat', 'auto'] }],
    cover: ['open', { current_position: 60, supported_features: 15, device_class: 'curtain' }],
    media_player: ['paused', { media_title: 'Testlåt', volume_level: 0.3, supported_features: 152461 }],
    weather: ['partlycloudy', { temperature: 12, temperature_unit: '°C', humidity: 65, wind_speed: 8, wind_speed_unit: 'km/h' }],
    scene: ['scening', {}], calendar: ['off', {}], todo: ['1', {}],
    vacuum: ['docked', { battery_level: 80, fan_speed: 'normal', fan_speed_list: ['normal', 'turbo'], supported_features: 15484 }],
    camera: ['idle', { access_token: 'camera-test', entity_picture: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' }],
    image: ['2026-11-29', { entity_picture: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' }],
    select: ['standard', { options: ['standard', 'borta'] }], number: ['80', { min: 0, max: 100, step: 1 }],
    input_number: ['35', { min: 20, max: 40, step: 0.5 }], alarm_control_panel: ['disarmed', { supported_features: 7 }],
    lock: ['locked', {}], input_datetime: ['2026-11-29 18:00:00', { has_date: true, has_time: true }]
  };
  const walk = value => {
    if (typeof value === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(value)) {
      const domain = value.split('.')[0];
      if (defaults[domain] && !hass.states[value]) add(value, ...JSON.parse(JSON.stringify(defaults[domain])));
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(settings);
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const prices = day => Array.from({ length: 24 }, (_, hour) => ({
    start: new Date(+midnight + (day * 24 + hour) * 3600000).toISOString(), value: 0.5 + hour / 30 + day * 0.1
  }));
  if (settings._elpris) add(settings._elpris, '0.84', { unit_of_measurement: 'SEK/kWh', raw_today: prices(0), raw_tomorrow: prices(1) });
  return { settings, hass, states: hass.states };
}

export function fullFixture() {
  return parityFixture({
    _hem_namn: 'Testhem', _plats: 'Testort', _tema: 'ljus', _bakgrundsbild: 'oversikt.webp',
    _rum: [{ namn: 'Vardagsrum', temp: 'sensor.temperatur', fukt: 'sensor.fukt', lampor: ['light.vardagsrum'] }],
    _elpris: 'sensor.elpris', _el_effekt: 'sensor.power', _el_forbrukning_idag: 'sensor.energy',
    _el_kostnad_idag: 'sensor.cost', _el_prefix: 'home', _el_apparater: [{ namn: 'Diskmaskin', kwh: 1.1, timmar: 2 }],
    _elbil: { namn: 'Elbil', batteri: 'sensor.car_battery', rackvidd: 'sensor.car_range', mal: 'number.car_limit' },
    _sol_effekt: 'sensor.solar', _sol_idag: 'sensor.solar_today', _batteri_niva: 'sensor.battery',
    _vader: 'weather.hem', _temp_inne: 'sensor.temperatur', _fukt_inne: 'sensor.fukt',
    _markiser: ['cover.awning'], _gardiner: ['cover.curtain'], _rullgardiner: ['cover.blind'], _garage: ['cover.garage'],
    _varme: ['climate.huset'], _mediaspelare: ['media_player.hogtalare'],
    _larm: 'alarm_control_panel.hem', _dorrar: ['binary_sensor.dorr'], _kameror: ['camera.front'],
    _las: ['lock.front'], _rorelse: ['binary_sensor.motion'], _larmgivare: ['binary_sensor.leak'],
    _handla: 'todo.shopping', _att_gora: 'todo.tasks', _kalendrar: ['calendar.home'],
    _dammsugare: [{ entity: 'vacuum.robot', karta: 'image.robot_map', batteri: 'sensor.vacuum_battery' }],
    _spa: { prefix: 'spa', termostat: 'climate.spa', lampa: 'light.spa', pump: 'switch.spa_pump', lage: 'select.spa_watercare' },
    _vaxter: [{ sensor: 'sensor.plant', namn: 'Växt', min: 30, max: 60 }],
    _buss: 'sensor.bus', _server: { cpu: 'sensor.cpu', ram: 'sensor.ram' },
    _kaffe: 'coffee', _scener: ['scene.cozy'], _ljuseffekter: [{ effekt: 'norrsken', namn: 'Norrsken' }],
    _party_script: 'script.party', _norrsken: false, _radar: false, _valkomst_rost: false, _vilo: false
  });
}
