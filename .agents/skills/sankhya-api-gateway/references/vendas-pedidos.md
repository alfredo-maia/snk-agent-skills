# Vendas Pedidos — Endpoints

Serviços para inclusão, atualização, cancelamento e consulta de Pedidos de Venda no SankhyaOm. Versão mínima requerida do SankhyaOm: 4.34.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/vendas/pedidos`
- A API não prevê configuração de parceiro, alíquotas de impostos etc. — devem estar previamente configurados no SankhyaOm.
- Totalizadores do cabeçalho do pedido são calculados automaticamente pelo SankhyaOm com base nos impostos informados nos itens; não é necessário enviá-los.
- Campos financeiros enviados não são registrados como baixados, e sim como pendentes.
- É possível enviar campos adicionais do dicionário de dados que não estejam detalhados na documentação (ex.: `CODNAT`).
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 404 (dados não encontrados), 500/501/502/503/504 (erros de servidor).

## Incluir Pedido de Venda

`POST /v1/vendas/pedidos`

Inclui um Pedido de Venda, sempre a confirmar.

**Body params:** `notaModelo` (integer, obrigatório — usado para obter empresa, tipo de operação, natureza etc.; parâmetros enviados sobrescrevem os valores do modelo, ex.: `CODEMP`); `ad_campo_adicional` (string, opcional — campo adicional livre); `data` (string, obrigatório); `hora` (string, obrigatório); `codigoVendedor` (integer, opcional — entidade `Vendedor`/`CODVEND`); `codigoCliente` (integer, opcional — quando informado torna-se obrigatório vincular parceiro ao pedido e dispensa a tag `cliente`; código obtido via `GET /v1/parceiros/clientes`); `cliente` (objeto, opcional — se omitido junto com `codigoCliente`, assume o `CODPARC` da nota modelo; se enviado só com `cnpjCpf`, tenta localizar o cliente por esse número, salvando-o no cabeçalho caso não encontre; se enviado completo, exige todos os campos da entidade `Parceiro`, ex.: `CGCCPF`); `observacao` (string); `valorFrete`, `valorSeguro`, `valorOutros`, `valorIcms`, `valorCofins`, `valorFcp` (number, ICMS Fundo de Combate à Pobreza), `valorJuro` (number); `valorTotal` (number, obrigatório); `itens` (array de objetos, obrigatório); `financeiros` (array de objetos, obrigatório — todas as formas de pagamento, incluindo parcelas de cartão de crédito em sequência, ou pagamento misto).

**Resposta 200:** `codigo`, `tipo`, `mensagem`, `retorno.codigoPedido` (identificador único do pedido).

## Atualizar Pedido de Venda

`PUT /v1/vendas/pedidos/{codigoPedido}`

Só é permitida para pedidos já confirmados se o Tipo de Operação (TOP) do pedido tiver a opção "Permitir Alteração após Confirmar" ativada. Sempre enviar `itens` e `financeiros` na alteração.

**Path params:** `codigoPedido` (int64, obrigatório).

**Body params:** `data` (obrigatório), `hora` (obrigatório), `codigoVendedor` (opcional), `codigoCliente` (opcional — via `GET /v1/parceiros/clientes`), `observacao`, `valorFrete`, `valorSeguro`, `valorOutros`, `valorIcms`, `valorCofins`, `valorFcp`, `valorJuro`, `valorTotal` (obrigatório), `itens` (obrigatório), `financeiros` (obrigatório).

**Resposta 200:** igual ao endpoint de inclusão.

## Cancela Pedido de Venda

`POST /v1/vendas/pedidos/{codigoPedido}/cancela`

Cancela um Pedido de Venda disponível. Pedidos faturados não serão cancelados.

**Path params:** `codigoPedido` (int64, obrigatório).
**Body params:** `motivo` (string, opcional).

**Resposta 200:** `codigo`, `tipo`, `mensagem`, `retorno.codigoPedido`.

## Consultar Pedidos de Venda

`GET /v1/vendas/pedidos`

**Query params:** `page` (int64, obrigatório, ≥1); `modifiedSince` (string, opcional, formato `AAAA-MM-DDTHH:MM:SS`, condicionado ao Log de Alterações); `codigoEmpresa` (integer, **obrigatório** — escopo obrigatório); `codigoNota` (int64, opcional — `NUNOTA`); `numeroNota` (int64, opcional — `NUMNOTA`); `serieNota` (string, opcional); `dataNegociacaoInicio`/`dataNegociacaoFinal` (string, opcional, `dd/mm/aaaa`); `codigoCliente` (integer, opcional); `confirmada` (boolean, opcional); `pendente` (boolean, opcional); `statusWMS` (integer enum, opcional, valores 1–6); `situacaoWMS` (integer enum, opcional, valores 1–22); `statusConferencia` (integer enum, opcional, valores 1–11); `codigoNatureza`, `codigoCentroResultado`, `codigoProjeto`, `codigoContrato`, `codigoOrdemCarga` (integer, opcional).

**Resposta 200:** `metadados` (`paginaAtual`, `totalPaginas`, `totalRegistros`, `possuiMaisPaginas`), `registros[]` — cada um com dados completos do pedido: `codigoEmpresa`, `nomeEmpresa`, `cliente` (objeto parceiro), `confirmada`, `pendente`, `statusWMS`, `situacaoWMS`, `statusConferencia`, `dataNegociacao`, `dataHoraAlteracao`, `numeroNota`, `codigoNota`, `serieNota`, `codigoTipoNegociacao`/`nomeTipoNegociacao`, `codigoTipoOperacao`/`nomeTipoOperacao`, `codigoNatureza`/`nomeNatureza`, `codigoCentroResultado`/`nomeCentroResultado`, `codigoProjeto`/`nomeProjeto`, `codigoContrato`, `codigoVendedor`/`nomeVendedor`, `codigoContato`/`nomeContato`, `codigoMoeda`/`nomeMoeda`, `valorMoeda`, `valorNota`, `descontoTotal`, `valorSeguro`, `valorDestaque`, `valorVendor`, `valorJuro`, `valorOutros`, `valorEmbalagem`, `valorFrete`, `vencimentoFrete`, dados de transporte (`codigoOrdemCarga`, `codigoVeiculo`, `placaVeiculo`, `codigoMotorista`/`nomeMotorista`, `codigoTransportadora`/`nomeTransportadora`, `codigoRemetente`/`nomeRemetente`, `codigoDestinatario`/`nomeDestinatario`, `quantidadeVolumes`, `numeracaoVolumes`, `lacres`, `pesoBruto`, `cifFob` enum 1–6, `tipoFrete` enum 1–2, `baseICMSFrete`, `icmsFrete`), `reformaTributaria` (objeto), `itens[]` (`sequencia`, `codigoProduto`, `descricaoProduto`, `quantidade`, `unidade`, `valorUnitario`, `valorTotal`, `cfop`, `ncm`, `cst`, `valorDesconto`, `valorICMS`, `valorIPI`, `impostos[]` — detalhamento IBS/CBS e legado: `tipo` enum (`icms`, `icms-st`, `ipi`, `ibs`, `cbs`, `is`), `cst`, `tributacaoMunicipio`, `classificacaoTributaria`, `aliquota`, `aliquotaEfetivaRegular`, `aliquotaUnidadeMedida`, `aliquotaEfetivaBaseCalculo`, `reducaoAliquota`, `percentualFCP`, `percentualReducaoAliquotaGovernamental`, `percentualDiferimento`, `valorBase`, `valorBaseReduzida`, `valorImposto`, `valorFCP`, `valorRegular`, `valorDiferimento`, `valorTributoDevolvido`), `financeiros[]` (`sequencia`, `tipoPagamento`, `cheque` objeto, `cartao` objeto, `dataVencimento`, `dataBaixa`, `valorParcela`, `idTransacao`).

Erros deste endpoint: 400 (erro), 401 (não autorizado), 500 (erro interno).

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Operação bem sucedida |
| 400 | Informações Inválidas / Erro |
| 401 | Não autenticado / Não autorizado |
| 403 | Autenticação inválida |
| 404 | Dados não encontrados |
| 500 | Erro interno no servidor |
| 501 | Não implementado |
| 502 | Retorno inválido do servidor |
| 503 | Serviço indisponível no momento |
| 504 | Tempo de execução excedido |