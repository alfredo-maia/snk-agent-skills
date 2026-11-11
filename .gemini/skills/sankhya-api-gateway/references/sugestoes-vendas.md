# Sugestões de Vendas — Endpoints

Serviços de recomendação de produtos baseados em regras de mercado (market basket) e em perfil de compra do parceiro. Requerem SankhyaOm versão mínima 4.36.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/vendas/recomendacoes`
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 500 (erro interno no servidor).

## Consulta por Itens da cesta

`GET /v1/vendas/recomendacoes/market-basket`

Recebe a cesta de produtos do cliente via query params e retorna recomendações de produtos complementares, ordenadas por `score` DESC e `codigoProduto` ASC. Produtos já presentes na cesta e produtos inativos são excluídos automaticamente.

**Query params:** `codigoProduto` (array de int64, obrigatório, 1 a 200 itens, repetir o parâmetro para múltiplos produtos — `TGFPRO.CODPROD`); `controle` (array de strings, opcional, alinhado por posição com `codigoProduto` — controle de grade/lote, `TGFPRO.CONTROLE`; omitir para produtos sem controle); `maxSuggestions` (integer, 1–50, padrão 5 — limite global aplicado antes da paginação); `pageSize` (integer, 1–100, padrão 20); `pageNumber` (integer, ≥1, padrão 1); `codigoTipoOperacao` (int64, opcional — `TGFTOP.CODTOP`, despriorizada produtos sem estoque compatível); `codigoNota` (int64, opcional — `TGFCAB.NUNOTA`, exclui itens já presentes na nota).

**Resposta 200:** `requestId` (uuid), `identificadorExecucao` (int64), `itensRecomendados[]` (cada um com `codigoProduto`, `controle`, `descricaoProduto`, `tituloControle`, `textoSugestao`, `score` (double), `rank` (integer, posição global 1-indexed), `produtosBase[]` — produtos da cesta que originaram a recomendação, cada um com `codigoProdutoBase`, `controleBase`, `descricaoProdutoBase`, `score` individual), `pagination` (objeto com `pageNumber`, `pageSize`, `totalItems`, `totalPages`).

## Consulta por Perfil do cliente

`GET /v1/vendas/recomendacoes/perfil-cliente`

Recebe o código do parceiro e retorna recomendações baseadas no perfil de compra do agrupador ao qual o parceiro pertence. Se não houver agrupador vigente ou ranking calculado, retorna `temRecomendacao: false` com o motivo.

**Query params:** `codigoParceiro` (int64, obrigatório — `TGFPAR.CODPARC`).

**Resposta 200:** `codigoParceiro`, `nivelAgrupador` (string|null, ex: "CNAE", "SEGMENTO"), `valorAgrupador` (string|null), `identificadorExecucao` (int64|null), `temRecomendacao` (boolean), `motivoAusencia` (string|null, presente só quando `temRecomendacao=false`; valores: `PARCEIRO_SEM_AGRUPADOR`, `SEM_RANKING_VIGENTE`), `itensRecomendados[]` ordenados por `rank` ASC (cada um com `codigoProduto`, `controle`, `descricaoProduto`, `rank`, `frequencia` (double 0–1), `cobertura` (double 0–1), `volume` (double)).

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Operação bem sucedida |
| 400 | Informações Inválidas |
| 401 | Não autenticado |
| 403 | Autenticação inválida |
| 500 | Erro interno no servidor |