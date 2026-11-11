# Vendas NF-e — Endpoints

Serviços de consulta de Notas Fiscais Eletrônicas modelo 55 (cabeçalho paginado e consulta detalhada por código).

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/vendas/nfe`
- Objeto de nota compartilha campos entre os dois endpoints: dados de cabeçalho, cliente/parceiro, transporte, fiscais e reforma tributária.

## Consultar Cabeçalho de Notas Fiscais (Modelo 55)

`GET /v1/vendas/nfe`

Retorna lista paginada apenas com os dados principais (cabeçalho) das Notas Fiscais modelo 55, no formato padrão com descrições e objeto cliente.

**Query params:** `page` (int64, obrigatório, ≥1); `modifiedSince` (string, opcional, formato `AAAA-MM-DDTHH:MM:SS`, condicionado ao Log de Alterações); `codigoEmpresa` (integer, **obrigatório** — escopo obrigatório); `codigoNota` (int64, opcional — `NUNOTA`); `numeroNota` (int64, opcional — `NUMNOTA`); `serieNota` (string, opcional); `dataNegociacaoInicio`/`dataNegociacaoFinal` (string, opcional, `dd/mm/aaaa`); `codigoCliente` (integer, opcional); `confirmada`/`pendente` (boolean, opcional); `statusNFe` (integer enum, opcional, 11 valores possíveis); `statusWMS` (integer enum, opcional, 1–6); `situacaoWMS` (integer enum, opcional, 1–22); `statusConferencia` (integer enum, opcional, 1–11); `codigoNatureza`, `codigoCentroResultado`, `codigoProjeto`, `codigoContrato`, `codigoOrdemCarga` (integer, opcional).

**Resposta 200:** `metadados` (`paginaAtual`, `totalPaginas`, `totalRegistros`, `possuiMaisPaginas`), `registros[]` — cada um com: dados gerais do pedido/nota (`codigoEmpresa`, `nomeEmpresa`, `cliente`, `confirmada`, `pendente`, `statusWMS`, `situacaoWMS`, `statusConferencia`, `dataNegociacao`, `dataHoraAlteracao`, `numeroNota`, `codigoNota`, `serieNota`, `codigoTipoNegociacao`/`nomeTipoNegociacao`, `codigoTipoOperacao`/`nomeTipoOperacao`, `codigoNatureza`/`nomeNatureza`, `codigoCentroResultado`/`nomeCentroResultado`, `codigoProjeto`/`nomeProjeto`, `codigoContrato`, `codigoVendedor`/`nomeVendedor`, `codigoContato`/`nomeContato`, `codigoMoeda`/`nomeMoeda`, `valorMoeda`, `valorNota`, `descontoTotal`, `valorSeguro`, `valorDestaque`, `valorVendor`, `valorJuro`, `valorOutros`, `valorEmbalagem`, `valorFrete`, `vencimentoFrete`), dados de transporte (`codigoOrdemCarga`, `codigoVeiculo`, `placaVeiculo`, `codigoMotorista`/`nomeMotorista`, `codigoTransportadora`/`nomeTransportadora`, `codigoRemetente`/`nomeRemetente`, `codigoDestinatario`/`nomeDestinatario`, `quantidadeVolumes`, `numeracaoVolumes`, `lacres`, `pesoBruto`, `cifFob` enum 1–6, `tipoFrete` enum 1–2, `baseICMSFrete`, `icmsFrete`), dados fiscais da NF-e (`chaveNFe`, `statusNFe`, `numeroProtocoloNFe`, `dataProtocoloNFe`, `numeroAleatorioNFe`, `loteNFe`, `numeroRegistroDPEC`, `dataRegEPEC`, `xmlNFe`, `codigoPedidoOrigem`), `reformaTributaria` (objeto).

Erros deste endpoint: 400 (erro na requisição), 401 (não autorizado), 500 (erro interno).

## Consulta Específica de Nota Fiscal Eletrônica (Detalhada)

`GET /v1/vendas/nfe/{codigoNota}`

Retorna a estrutura completa da nota: descrições, cliente, itens e financeiro.

**Path params:** `codigoNota` (int64, obrigatório — código interno da nota).

**Resposta 200:** todos os campos do cabeçalho descritos acima, mais: `cliente` detalhado (`atualizar`, `tipo`, `cnpjCpf`, `ieRg`, `nome`, `razao`, `email`, `telefoneDdd`, `telefoneNumero`, `endereco`), `reformaTributaria` detalhado (`valorCreditoPresumido`, `valorCreditoPresumidoSuspensivaCBS`, `valorCreditoPresumidoSuspensivaIBS`, `valorTotalImposto`, `valorDevolucaoCBS`, `valorDevolucaoTributosIBSUF`, `valorDevolucaoTributosMunicipio`, `valorDiferimento`, `valorDiferimentoIBSUF`, `valorDiferimentoMunicipioIBS`, `valorIBSUF`, `valorIBSMunicipio`, `valorImpostoSeletivo`, `valorBaseCalculo`, `valorTotalDocumento`), `itens[]` (`sequencia`, `codigoProduto`, `descricaoProduto`, `quantidade`, `unidade`, `valorUnitario`, `valorTotal`, `cfop`, `ncm`, `cst`, `valorDesconto`, `valorICMS`, `valorIPI`, `impostos[]` — detalhamento IBS/CBS/legado com `tipo` enum (`icms`, `icms-st`, `ipi`, `ibs`, `cbs`, `is`), `cst`, `tributacaoMunicipio`, `classificacaoTributaria`, `aliquota`, `aliquotaEfetivaRegular`, `aliquotaUnidadeMedida`, `aliquotaEfetivaBaseCalculo`, `reducaoAliquota`, `percentualFCP`, `percentualReducaoAliquotaGovernamental`, `percentualDiferimento`, `valorBase`, `valorBaseReduzida`, `valorImposto`, `valorFCP`, `valorRegular`, `valorDiferimento`, `valorTributoDevolvido`), `financeiros[]` (`sequencia`, `tipoPagamento`, `cheque`, `cartao`, `dataVencimento`, `dataBaixa`, `valorParcela`, `idTransacao`).

Erros deste endpoint: 400 (erro), 401 (não autorizado), 404 (não encontrada), 500 (erro interno).

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Sucesso |
| 400 | Erro na requisição |
| 401 | Não autorizado |
| 404 | Não encontrada (apenas consulta específica) |
| 500 | Erro interno |