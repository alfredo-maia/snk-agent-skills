# Preços — Endpoints

Serviços para consulta de preços de produtos no SankhyaOm. Os preços podem variar por local de estoque, controle (cor, sabor, tamanho etc.) e unidade de medida, portanto um mesmo produto pode ter múltiplos registros de preço retornados.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/precos`
- Paginação: os serviços de listagem retornam até 50 registros por página via o parâmetro `pagina` (obrigatório). A resposta inclui `temMaisRegistros` (boolean) — se `true`, incremente `pagina` para buscar os próximos registros.
- Objeto de preço retornado (`precos[]`) normalmente contém: `codigoProduto` (int, obrigatório), `codigoLocalEstoque` (int, opcional — filtra por local de estoque, entidade `Estoque`/`CODLOCAL`), `controle` (string, opcional — característica como cor/sabor/tamanho, entidade `Produto`/`Estoque`), `unidade` (string, opcional — unidade de medida, entidade `Produto`/`UnidadeAlternativa`/`CODVOL`), `codigoTabela` (number — código da tabela de preços, entidade `TabelaPreco`/`CODTAB`), `valor` (number, obrigatório).
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 404 (dados não encontrados), 500/501/502/503/504 (erros de servidor).

## Obter preços vinculados a um produto e uma tabela de preço

`GET /v1/precos/produto/{codigoProduto}/tabela/{codigoTabela}`

Retorna os preços do produto informado que estão associados à tabela de preços informada.

**Path params:** `codigoProduto` (int64, obrigatório, entidade `Produto`/`CODPROD`); `codigoTabela` (int64, obrigatório, entidade `TabelaPreco`/`CODTAB`).

**Query params:** `pagina` (int64, obrigatório).

**Resposta 200:** `codigo`, `tipo`, `mensagem`, `page`, `numeroRegistros`, `temMaisRegistros`, `precos[]` (ver padrão comum).

## Obter preços vinculados a um produto independente da tabela de preço

`GET /v1/precos/produto/{codigoProduto}`

Retorna os preços do produto informado em todas as tabelas de preços às quais ele está vinculado.

**Path params:** `codigoProduto` (int64, obrigatório).

**Query params:** `pagina` (int64, obrigatório).

**Resposta 200:** igual ao endpoint anterior.

## Obter preços vinculados a uma tabela de preço

`GET /v1/precos/tabela/{codigoTabela}`

Retorna os preços de todos os produtos vinculados à tabela de preços informada.

**Path params:** `codigoTabela` (int64, obrigatório).

**Query params:** `pagina` (int64, obrigatório).

**Resposta 200:** igual aos anteriores.

## Obter preços de produtos de forma contextualizada

`POST /v1/precos/contextualizado`

Retorna preços de produtos levando em conta condições específicas de uma negociação (forma de pagamento, localização do cliente, vendedor, entre outros). Permite consultar até 50 produtos por solicitação.

**Body params:** `codigoEmpresa` (int, obrigatório, entidade `Empresa`/`CODEMP`); `codigoCliente` (int, obrigatório, entidade `Parceiro`/`CODPARC`); `codigoVendedor` (int, obrigatório, entidade `Vendedor`/`CODVEND`); `codigoTipoOperacao` (int, obrigatório, entidade `TipoOperacao`/`CODTIPOPER`); `codigoTipoNegociacao` (int, obrigatório, entidade `TipoNegociacao`/`CODTIPVENDA`); `dataNegociacao` (string, opcional); `simularInclusao` (boolean, opcional — quando `true`, simula a inclusão da negociação item a item; baixa performance, usar apenas quando o cliente possui preços personalizados diferentes do padrão); `produtos` (array de objetos, itens a precificar).

**Resposta 200:** `codigo`, `tipo`, `mensagem`, `precos[]` (com `codigoProduto`, `codigoLocalEstoque`, `controle`, `unidade`, `valor` — sem `codigoTabela` neste caso).

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Operação bem sucedida |
| 400 | Informações inválidas |
| 401 | Não autenticado |
| 403 | Autenticação inválida |
| 404 | Dados não encontrados |
| 500 | Erro interno no servidor |
| 501 | Não implementado |
| 502 | Retorno inválido do servidor |
| 503 | Serviço indisponível no momento |
| 504 | Tempo de execução excedido |