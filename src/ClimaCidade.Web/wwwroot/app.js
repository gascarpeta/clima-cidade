const $ = (selector) => document.querySelector(selector);
function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}
async function api(path, body, signal) {
  const options = body === undefined ? { signal } : {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  };
  const response = await fetch('/api/' + path, options);
  if (response.status === 204) return;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
  return data;
}


const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const display = (value, unit) => value == null ? '—' : number.format(value) + unit;
const cityLabel = (city) => [city.name, city.admin1, city.country].filter(Boolean).join(', ');
const notice = $('#notice');
let request;

async function run(message, work) {
  request?.abort();
  const current = new AbortController();
  request = current;
  notice.textContent = message;
  try { await work(current.signal); }
  catch (error) { if (!current.signal.aborted) notice.textContent = error.message; }
}
async function showForecast(city) {
  $('#results').hidden = true;
  const params = new URLSearchParams({ latitude: city.latitude, longitude: city.longitude });
  await run('Consultando a previsão…', async (signal) => {
    const data = await api('forecast?' + params, undefined, signal);
    if (signal.aborted) return;
    $('#place').textContent = cityLabel(city);

    $('#temperature').textContent = display(data.temperature, ' °C');
    $('#condition').textContent = data.condition.label;
    $('#local-time').textContent = data.time ? 'Horário local · ' + data.time.split('T')[1] : '';
    $('#feels').textContent = display(data.feelsLike, ' °C');
    $('#humidity').textContent = display(data.humidity, '%');
    $('#wind').textContent = display(data.wind, ' km/h');
    $('#days').replaceChildren(...data.days.map((day) => {
      const row = node('tr');
      const label = node('th', dayFormat.format(new Date(day.date + 'T00:00:00Z')));
      label.scope = 'row';
      row.append(label, node('td', day.condition.label),
        node('td', display(day.min, '°') + ' / ' + display(day.max, '°')),
        node('td', display(day.rainChance, '%')));
      return row;
    }));
    for (const button of $('#matches').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.city === String(city.id)));
    }
    $('#results').hidden = false;
    notice.textContent = '';
  });
}
async function search(name, selectFirst = false) {
  $('#results').hidden = true;
  $('#matches-panel').hidden = true;
  await run('Buscando cidades…', async (signal) => {
    const cities = await api('cities?' + new URLSearchParams({ name }), undefined, signal);
    if (signal.aborted) return;
    const options = $('#matches');
    options.replaceChildren();
    $('#matches-panel').hidden = !cities.length;
    if (!cities.length) {
      notice.textContent = 'Nenhuma cidade encontrada. Confira o nome e tente novamente.';
      return;
    }
    for (const city of cities) {
      const item = node('li');
      const button = node('button', cityLabel(city), 'secondary');
      button.type = 'button';
      button.dataset.city = city.id;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => showForecast(city));
      item.append(button);
      options.append(item);
    }
    notice.textContent = cities.length > 1 ? 'Escolha a cidade para ver a previsão.' : '';
    if (selectFirst || cities.length === 1) await showForecast(cities[0]);
  });
}
$('#search').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('#city').value.trim();
  if (name.length < 2) {
    notice.textContent = 'Digite ao menos dois caracteres.';
    return;
  }
  search(name);
});
search($('#city').value, true);
