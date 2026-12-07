import assert from 'node:assert/strict';
import { test } from 'node:test';
const url = process.env.APP_URL ?? 'http://localhost:8092';
async function call(path, status = 200, body) {
  const r = await fetch(url + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const value = status === 204 ? null : await r.text();
  assert.equal(r.status, status, value ?? '');
  return value;
}

test('busca Londrina e consulta sete dias na API pública', async () => {
  assert.match(await call('/'), /Próximos 7 dias/);
  await call('/api/cities?name=a', 400);
  await call('/api/forecast?latitude=91&longitude=0', 400);
  const cities = JSON.parse(await call('/api/cities?name=Londrina'));
  const city = cities.find((entry) => entry.name === 'Londrina');
  assert.ok(city);
  const forecast = JSON.parse(await call('/api/forecast?' + new URLSearchParams({
    latitude: city.latitude, longitude: city.longitude
  })));
  assert.equal(typeof forecast.temperature, 'number');
  assert.ok(forecast.condition.label);
  assert.equal(forecast.days.length, 7);
  assert.equal(typeof forecast.days[0].max, 'number');
});
