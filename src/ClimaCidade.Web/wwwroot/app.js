const $ = (selector) => document.querySelector(selector);
const input = $('#city');
const form = $('#search');
const matches = $('#matches');
const notice = $('#notice');
const results = $('#results');
const retryButton = $('#retry');
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const placeLabel = (city) => [city.name, city.admin1, city.country].filter(Boolean).join(', ');
const display = (value, unit) => value == null ? '—' : number.format(value) + unit;
const supportedIcons = new Set(['sun', 'partly', 'cloud', 'fog', 'rain', 'snow', 'storm']);
let request;
let typingTimer;
let cities = [];
let active = -1;
let shown;
let retry;
let allowSuggestions = false;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function api(path, signal) {
  let response;
  try { response = await fetch('/api/' + path, { signal }); }
  catch (error) {
    if (signal.aborted) throw error;
    throw new Error('Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.error || 'Não foi possível concluir a consulta.');
  return data;
}

function setNotice(text, nextAttempt) {
  notice.textContent = text;
  retry = nextAttempt;
  retryButton.hidden = !retry;
}

function previous(value) {
  $('#previous').hidden = !shown || !value;
}

function closeMatches() {
  matches.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  active = -1;
}

function activate(index) {
  active = (index + cities.length) % cities.length;
  for (const [i, option] of [...matches.children].entries()) option.setAttribute('aria-selected', String(i === active));
  const option = matches.children[active];
  input.setAttribute('aria-activedescendant', option.id);
  option.scrollIntoView({ block: 'nearest' });
}

function showMatches() {
  if (!cities.length || !allowSuggestions) return;
  matches.replaceChildren(...cities.map((city, index) => {
    const option = node('li', placeLabel(city));
    option.id = 'city-option-' + index;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.addEventListener('mousedown', (event) => event.preventDefault());
    option.addEventListener('click', () => choose(city));
    return option;
  }));
  active = -1;
  input.removeAttribute('aria-activedescendant');
  matches.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function begin(message) {
  request?.abort();
  request = new AbortController();
  setNotice(message);
  return request;
}

function assignIcon(element, condition) {
  element.dataset.icon = supportedIcons.has(condition.icon) ? condition.icon : 'unknown';
  element.setAttribute('aria-hidden', 'true');
}

function renderWeek(days, measurementDate) {
  const usable = days.filter((day) => Number.isFinite(day.min) && Number.isFinite(day.max) && day.min <= day.max);
  const low = usable.length ? Math.min(...usable.map((day) => day.min)) : 0;
  const high = usable.length ? Math.max(...usable.map((day) => day.max)) : 0;
  $('#scale').textContent = usable.length ? display(low, ' °C') + ' a ' + display(high, ' °C') + ' na semana' : '';
  $('#days').replaceChildren(...days.map((day, index) => {
    const today = measurementDate ? day.date === measurementDate : index === 0;
    const row = node('tr', undefined, today ? 'today' : '');
    const label = node('th', today ? 'Hoje' : dayFormat.format(new Date(day.date + 'T00:00:00Z')));
    label.scope = 'row';
    const condition = node('td', day.condition.label, 'day-condition');
    const range = node('td', undefined, 'range');
    const values = node('div', undefined, 'range-values');
    values.append(node('span', display(day.min, '°'), 'low'), node('span', display(day.max, '°'), 'high'));
    range.append(values);
    if (usable.includes(day)) {
      const track = node('div', undefined, 'range-track');
      track.setAttribute('aria-hidden', 'true');
      const bar = node('span');
      const span = high - low;
      const start = span > 0 ? 100 * (day.min - low) / span : 50;
      const end = span > 0 ? 100 * (day.max - low) / span : 50;
      bar.style.left = start + '%';
      bar.style.width = (end - start) + '%';
      track.append(bar);
      range.append(track);
    }
    const rain = node('td', display(day.rainChance, '%'), 'rain');
    row.append(label, condition, range, rain);
    return row;
  }));
}

function render(city, data) {
  shown = city;
  const measurementDate = data.time?.slice(0, 10);
  const today = data.days.find((day) => day.date === measurementDate) ?? data.days[0];
  $('#place').textContent = placeLabel(city);
  assignIcon($('#current-icon'), data.condition);
  $('#temperature').textContent = display(data.temperature, ' °C');
  $('#condition').textContent = data.condition.label;
  $('#local-time').textContent = data.time ? 'Atualizado às ' + data.time.slice(11, 16) + ' (hora local)' : '';
  $('#rain-today').textContent = display(today?.rainChance, '%');
  $('#feels').textContent = display(data.feelsLike, ' °C');
  $('#humidity').textContent = display(data.humidity, '%');
  $('#wind').textContent = display(data.wind, ' km/h');
  renderWeek(data.days, measurementDate);
  results.hidden = false;
  previous(false);
}

async function forecast(city) {
  const state = begin('Consultando a previsão de ' + placeLabel(city) + '…');
  previous(shown?.id !== city.id);
  try {
    const params = new URLSearchParams({ latitude: city.latitude, longitude: city.longitude });
    const data = await api('forecast?' + params, state.signal);
    if (state !== request || state.signal.aborted) return;
    render(city, data);
    setNotice('');
  } catch (error) {
    if (state !== request || state.signal.aborted) return;
    previous(true);
    setNotice('Previsão de ' + placeLabel(city) + ': ' + error.message, () => forecast(city));
  }
}

function choose(city) {
  clearTimeout(typingTimer);
  allowSuggestions = false;
  cities = [];
  closeMatches();
  input.value = city.name;
  input.focus();
  return forecast(city);
}

async function search(name, mode = 'suggestions') {
  const state = begin('Buscando cidades…');
  closeMatches();
  cities = [];
  previous(true);
  try {
    const data = await api('cities?' + new URLSearchParams({ name }), state.signal);
    if (state !== request || state.signal.aborted) return;
    cities = data;
    if (!cities.length) {
      setNotice('Nenhuma cidade encontrada. Confira o nome e tente novamente.');
      return;
    }
    if (mode === 'initial') { cities = []; return forecast(data[0]); }
    if (mode === 'submit' && cities.length === 1) return choose(cities[0]);
    showMatches();
    setNotice(cities.length === 1 ? 'Uma cidade encontrada.' : cities.length + ' cidades encontradas.');
  } catch (error) {
    if (state !== request || state.signal.aborted) return;
    setNotice(error.message, () => search(name, mode));
  }
}

function validateQuery() {
  const query = input.value.trim();
  if (query.length >= 2) return query;
  previous(true);
  setNotice('Digite ao menos dois caracteres para buscar uma cidade.');
  return null;
}

input.addEventListener('input', () => {
  clearTimeout(typingTimer);
  request?.abort();
  allowSuggestions = true;
  cities = [];
  closeMatches();
  previous(true);
  setNotice('');
  const query = validateQuery();
  if (query) typingTimer = setTimeout(() => search(query), 350);
});
input.addEventListener('focus', () => {
  allowSuggestions = true;
  showMatches();
});
input.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    allowSuggestions = false;
    closeMatches();
    return;
  }
  if (event.key === 'Enter' && !matches.hidden && active >= 0) {
    event.preventDefault();
    choose(cities[active]);
    return;
  }
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && cities.length) {
    event.preventDefault();
    if (matches.hidden) { allowSuggestions = true; showMatches(); }
    if (event.key === 'ArrowDown') activate(active + 1);
    else activate(active < 0 ? cities.length - 1 : active - 1);
  }
});
form.addEventListener('focusout', (event) => {
  if (!form.contains(event.relatedTarget)) {
    allowSuggestions = false;
    closeMatches();
  }
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(typingTimer);
  request?.abort();
  allowSuggestions = true;
  const query = validateQuery();
  if (query) search(query, 'submit');
});
retryButton.addEventListener('click', () => {
  allowSuggestions = true;
  input.focus();
  retry?.();
});
search(input.value, 'initial');
