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

As chamadas externas partem do servidor.

[Documentação da previsão](https://open-meteo.com/en/docs) · [Documentação da geocodificação](https://open-meteo.com/en/docs/geocoding-api)

## Verificação

Com o app em execução, rode `node --test tests/smoke.mjs` (Node.js 22+). O teste consulta a API pública e confirma que a previsão traz sete dias.
