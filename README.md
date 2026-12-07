# Clima por Cidade

Painel web com temperatura, condições atuais e previsão de sete dias por cidade. C# e ASP.NET Core fazem as chamadas HTTP. HTML, CSS e JavaScript apresentam os dados.

## Executar

Com o SDK do .NET 10, rode na raiz:

```bash
dotnet run --project src/ClimaCidade.Web -- --urls http://localhost:8092
```

Abra [localhost:8092](http://localhost:8092). A demonstração começa com Londrina e permite buscar outra cidade. Precisa de conexão com a internet; a API pública não exige chave para uso não comercial.

## Do nome à previsão

O servidor consulta o serviço de geocodificação da Open-Meteo usando o nome digitado. A interface mostra município, região e país quando há cidades homônimas. Após a seleção, o servidor usa as coordenadas para obter temperatura, sensação térmica, umidade, vento, mínimas, máximas e probabilidade de chuva no fuso local da cidade.

## Estrutura da solução

- `src/ClimaCidade.Application` define os contratos e traduz os códigos meteorológicos.
- `src/ClimaCidade.Infrastructure` consulta as APIs externas e converte as respostas.
- `src/ClimaCidade.Web` reúne composição, endpoints, tratamento de erros e interface web.

As chamadas externas partem do servidor. O cache em memória guarda até 512 resultados válidos, com 30 minutos para busca de cidades e 10 minutos para previsão. Erros não são armazenados. O limite da Open-Meteo retorna HTTP 429 e preserva o cabeçalho `Retry-After` quando disponível.

[Documentação da previsão](https://open-meteo.com/en/docs) · [Documentação da geocodificação](https://open-meteo.com/en/docs/geocoding-api)

## Verificação

Com .NET 10 e Node.js 22+, rode na raiz:

```bash
dotnet build ClimaCidade.slnx -c Release
node --check src/ClimaCidade.Web/wwwroot/app.js
node --test tests/smoke.mjs
```

O teste inicia a aplicação e um simulador HTTP local da Open-Meteo. Ele exercita a API real do projeto sem acessar o provedor público e roda no GitHub Actions. Para verificar a integração externa separadamente, abra o app na porta 8092 e rode `node --test tests/live.mjs`.

O código usa a Open-Meteo por padrão. O teste aponta os serviços para o simulador com `OpenMeteo__GeocodingBaseUrl` e `OpenMeteo__ForecastBaseUrl`.
