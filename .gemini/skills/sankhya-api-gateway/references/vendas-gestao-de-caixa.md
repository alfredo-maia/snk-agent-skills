# Vendas Gestão de Caixa — Endpoints

Serviços para controle de abertura, fechamento, sangria, suprimento e recebimentos de Caixa/PDV no SankhyaOm.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/caixa`
- O operador deve estar previamente vinculado ao cadastro do PDV no SankhyaOm (entidade `CadastroPDV`).
- O SankhyaOm não permite mais de um "Caixa Aberto" simultaneamente para o mesmo PDV.
- O `codigoCaixa` retornado na abertura deve ser usado para vincular todos os movimentos (fechamento, sangria, suprimento, recebimentos) ao respectivo caixa aberto.
- É possível utilizar campos do dicionário de dados não detalhados na documentação (ex.: `DTVENC` em vez de `dataVencimento`).
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 404 (dados não encontrados), 500/501/502/503/504 (erros de servidor).

## Registra a abertura do Caixa/PDV

`POST /v1/caixa/abertura`

**Body params:** `codigoPdv` (integer, obrigatório — entidade `CadastroPDV`/`codigoPdv`); `cpfOperador` (string, obrigatório — identifica o operador vinculado ao PDV); `data`/`hora` (string, obrigatório); `observacao` (string, opcional).

**Resposta 200:** `codigoCaixa` (integer, identificador do caixa aberto), `data`, `hora`.

## Busca o codigoCaixa aberto para o Caixa/PDV e Operador

`GET /v1/caixa/aberto`

**Query params:** `codigoPdv` (int64, obrigatório); `cpfOperador` (int64, obrigatório).

**Resposta 200:** `codigoCaixa`, `data`, `hora`.

## Registra o fechamento do Caixa/PDV

`POST /v1/caixa/fechamento`

Permite enviar os valores transacionados no Caixa/PDV por Tipo de Pagamento, apoiando a Gestão de Caixa.

**Body params:** `codigoCaixa` (integer, obrigatório); `data`/`hora` (string, obrigatório — do fechamento); `observacao` (string, opcional); `conferencia` (array de objetos, opcional).

**Resposta 200:** `codigoCaixa`, `data`, `hora`.

## Registra sangria para um Caixa/PDV

`POST /v1/caixa/sangria`

**Body params:** `codigoCaixa` (integer, opcional); `data`/`hora` (string, opcional — do movimento); `valor` (number, opcional); `observacao` (string, opcional).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Registra suprimento para um Caixa/PDV

`POST /v1/caixa/suprimento`

**Body params:** `codigoCaixa` (integer, opcional); `data`/`hora` (string, opcional); `valor` (number, opcional); `observacao` (string, opcional).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Registra recebimento para um Caixa/PDV (inclusão)

`POST /v1/caixa/recebimento`

Inclui um recebimento no Caixa/PDV. Não é permitida a inclusão de financeiro repetido — o serviço considera únicos os atributos: `codigoParceiro`, `dataVencimento`, `codigoTipoOperacao`, `codigoNatureza`, `identificador`, `tipoPagamento` e `valorParcela`.

**Body params:** `codigoTipoOperacao` (integer, obrigatório — entidade `TipoOperacao`/`CODTIPOPER`, critério `TIPMOV = 'I'`); `codigoNatureza` (integer, obrigatório — entidade `Natureza`/`CODNAT`); `codigoProjeto` (integer, opcional — entidade `Projeto`/`CODPROJ`); `codigoCentroResultado` (integer, opcional — entidade `CentroResultado`/`CODCENCUS`); `codigoParceiro` (integer, obrigatório — entidade `Parceiro`/`CODPARC`); `tipoPagamento` (integer, obrigatório — entidade `TipoTitulo`/`CODTIPTIT`); `cheque` (objeto, opcional — enviar apenas quando `tipoPagamento` for "Cheque" ("02")); `cartao` (objeto, opcional); `dataVencimento` (string, obrigatório); `dataBaixa` (string, obrigatório); `valorParcela` (number, obrigatório); `idTransacao` (string, opcional — ex.: protocolo PIX); `codigoCaixa` (integer, obrigatório); `valorBaixa` (number, obrigatório); `valorJuro`/`valorMulta`/`valorDesconto` (number, opcional); `identificador` (string, opcional — código de barras, nosso número, ou outro identificador do financeiro); `observacao` (string, opcional).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Registra recebimento para um Caixa/PDV (baixa)

`POST /v1/caixa/recebimento/baixa`

Contrato para baixa de recebíveis já existentes no SankhyaOm que ocorreram no Caixa/PDV.

**Body params:** `codigoFinanceiro` (integer, obrigatório — entidade `Financeiro`/`NUFIN`); `codigoCaixa` (integer, obrigatório); `dataBaixa` (string, obrigatório); `valorBaixa` (number, obrigatório); `valorJuro`/`valorMulta`/`valorDesconto` (number, opcional); `identificador` (string, opcional); `observacao` (string, opcional).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Operação bem sucedida |
| 400 | Informações Inválidas |
| 401 | Não autenticado |
| 403 | Autenticação inválida |
| 404 | Dados não encontrados |
| 500 | Erro interno no servidor |
| 501 | Não implementado |
| 502 | Retorno inválido do servidor |
| 503 | Serviço indisponível no momento |
| 504 | Tempo de execução excedido |