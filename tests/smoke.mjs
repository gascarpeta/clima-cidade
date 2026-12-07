import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { startProvider } from './provider-fixture.mjs';

test('API usa cache e trata localidades, entradas inválidas, 429 e resposta incompleta', async () => {
  const provider = await startProvider();
  const web = resolve('src/ClimaCidade.Web');
  const dll = process.env.APP_DLL ?? resolve(web, 'bin/Release/net10.0/ClimaCidade.Web.dll');
  const app = spawn('dotnet', [dll, '--urls', 'http://127.0.0.1:0'], {
    cwd: web, env: { ...process.env, OpenMeteo__GeocodingBaseUrl: provider.url, OpenMeteo__ForecastBaseUrl: provider.url },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  app.stdout.on('data', (chunk) => { output += chunk; });
  app.stderr.on('data', (chunk) => { output += chunk; });
  try {
    let address;
    for (let i = 0; i < 80 && !address; i++) {
      address = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
      if (!address && app.exitCode === null) await delay(125);
      else if (!address) break;
    }
    assert.ok(address, output);
    const get = (path) => fetch(address + path);
    const json = async (path, status = 200) => {
      const response = await get(path);
      assert.equal(response.status, status, path);
      return response.json();
    };
    const coordinate = (lat) => '/api/forecast?latitude=' + lat + '&longitude=-51';
    assert.match(await (await get('/')).text(), /Próximos 7 dias/);
    assert.equal((await json('/api/forecast', 400)).error, 'Informe latitude e longitude válidas.');
    assert.equal((await json('/api/forecast?latitude=foo&longitude=0', 400)).error, 'Informe latitude e longitude válidas.');
    await json(coordinate(91), 400);
    await json('/api/cities?name=x', 400);
    assert.deepEqual(await json('/api/cities?name=SemResultados'), []);
    const cities = await json('/api/cities?name=Londrina');
    assert.equal(cities.length, 8);
    await json('/api/cities?name=LONDRINA');
    assert.equal(provider.counts.get('/v1/search:Londrina'), 1);
    assert.equal(provider.counts.get('/v1/search:LONDRINA'), undefined);

    const forecast = await json(coordinate(-10));
    assert.equal(forecast.temperature, 24);
    assert.equal(forecast.time.slice(11, 16), '01:00');
    assert.equal(forecast.days.length, 7);
    assert.equal(forecast.condition.label, 'Predomínio de céu limpo');
    assert.equal(forecast.days[1].condition.label, 'Parcialmente nublado');
    assert.equal(forecast.days[0].rainChance, 35);
    await json(coordinate('-10.00000'));
    assert.equal(provider.counts.get('/v1/forecast:-10.00000'), 1);

    const limited = await get(coordinate(-11));
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '90');
    assert.match((await limited.json()).error, /limite de consultas/);
    assert.equal((await json(coordinate(-11))).days.length, 7);
    const invalid = await json(coordinate(-12), 502);
    assert.match(invalid.error, /indisponível/);
    assert.match(output, /Operação|operação forecast/);
  } finally {
    if (app.exitCode === null) {
      const exited = once(app, 'exit');
      app.kill();
      await exited;
    }
    provider.server.closeAllConnections();
    provider.server.close();
  }
});
