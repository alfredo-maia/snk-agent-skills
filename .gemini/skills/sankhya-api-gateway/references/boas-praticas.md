# Boas Práticas e Limites de Uso

## Limites da API Gateway
- Até 1.000 requisições por minuto (produção e sandbox)
- Tamanho máximo de requisição: 10MB
- Processamento na infraestrutura do cliente: até 2 minutos (acima disso, erro 504)

## Cuidados de performance
- Em consultas com `loadRecords`, lentidão costuma vir de campos "calculados" mal otimizados no Dicionário de Dados — revisar essas expressões customizadas.
- Em inclusões/atualizações (`saveRecord`), enviar muitos registros em uma única requisição pode causar lentidão, geralmente por objetos de banco de dados customizados na tabela da entidade. Recomenda-se reduzir o volume por chamada.
- Toda a requisição é processada na infraestrutura do cliente — se essa infraestrutura não suportar a carga, ocorrem timeouts independente do Gateway.
- `CACSP.IncluirNota` com muitos itens pode gerar timeout. Nesses casos, considerar dividir: incluir a nota com poucos itens e usar `CACSP.incluirAlterarItemNota` para adicionar o restante.
- Evitar serviços sem paginação (como `loadView`) para grandes volumes — sempre aplicar critérios de filtro/paginação.

## Compliance
Desde 01/02/2023, integrações via banco de dados direto ou via API antiga fora do Gateway estão fora do padrão suportado pela Sankhya. Toda integração deve usar exclusivamente a API Gateway.

## Boa prática geral
Respeitar os limites de taxa evita bloqueios temporários de acesso e mantém a estabilidade da integração — tanto para o desenvolvedor quanto para os servidores da API e do cliente.