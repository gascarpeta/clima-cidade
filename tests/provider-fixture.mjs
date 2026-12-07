import { createServer } from 'node:http';
import { once } from 'node:events';

export async function startProvider() {
  const counts = new Map();
  const dates = Array.from({ length: 7 }, (_, i) => '2026-12-' + String(i + 7).padStart(2, '0'));
  const forecast = {
    timezone: 'America/Sao_Paulo',
    current: { time: dates[0] + 'T01:00', temperature_2m: 24, apparent_temperature: 25,
      relative_humidity_2m: 68, weather_code: 1, wind_speed_10m: 12 },
    daily: { time: dates, weather_code: [1, 2, 3, 61, 0, 2, 95],
      temperature_2m_min: [14, 13, 10, 15, 17, 16, 12],
      temperature_2m_max: [26, 25, 21, 26, 30, 28, 23],
      precipitation_probability_max: [35, 20, 15, 80, 0, 40, 90] }
  };
  const cities = Array.from({ length: 8 }, (_, i) => ({
    id: i + 1, name: 'Londrina', admin1: i === 0 ? 'Paraná' : 'Região ' + (i + 1),
    country: 'Brasil', latitude: -10 - i, longitude: -51
  }));
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const value = url.searchParams.get(url.pathname === '/v1/search' ? 'name' : 'latitude');
    const key = url.pathname + ':' + value;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    response.setHeader('content-type', 'application/json');
    if (url.pathname === '/v1/search') {
      response.end(JSON.stringify(value?.toLowerCase() === 'londrina' ? { results: cities } : {}));
      return;
    }
    if (value === '-11.00000' && counts.get(key) === 1) {
      response.writeHead(429, { 'retry-after': '90' }).end('{}');
      return;
    }
    if (value === '-12.00000') {
      response.end('{}');
      return;
    }
    if (url.pathname === '/v1/forecast') {
      response.end(JSON.stringify(forecast));
      return;
    }
    response.writeHead(404).end('{}');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, counts, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
