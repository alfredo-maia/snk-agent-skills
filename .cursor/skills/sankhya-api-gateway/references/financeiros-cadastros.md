# Financeiros Cadastros — Endpoints

Cadastros auxiliares usados nas movimentações financeiras. Padrão comum: `GET`, paginação via `page` (padrão 1), muitos aceitam `modifiedSince` (`DD/MM/AAAA HH:MM`). Cada recurso também tem uma variante "específica" por código, retornando um único registro.

## Tipos de Pagamento
`GET https://api.sankhya.com.br/v1/financeiros/tipos-pagamento`
Query params: `subTipoPagamento` (enum: 1=À vista, 2=A prazo, 3=Parcelada, 4=Cheque pré-datado, 5=Crediário, 6=Financeira, 7=Cartão de crédito, 8=Cartão de débito, 9=Voucher, 10=PIX, 11=PIX POS), `page`, `modifiedSince`
Campos: `codigoTipoPagamento`, `nome`, `ativo`, `subTipoPagamento`
Endpoint específico: `/v1/financeiros/tipos-pagamento/{codigoTipoPagamento}`

## Moedas
`GET https://api.sankhya.com.br/v1/financeiros/moedas`
Query params: `page`
Campos: `codigoMoeda`, `nome`, `codigoTabelaInternacional`, `codigoTabelaBCB`, `tipoAcumulo` (1=Simples, 2=Composto), `tipoTaxa` (1=Venda, 2=Compra), `tipoMoeda` (1=Valor, 2=Índice)
Endpoint específico: `/v1/financeiros/moedas/{codigoMoeda}`

## Cotações de Moeda
`GET https://api.sankhya.com.br/v1/financeiros/moedas/{codigoMoeda}/cotacoes`
Path param: `codigoMoeda` (obrigatório)
Query params: `dataCotacao`, `page`, `modifiedSince`
Campos: `dataCotacao`, `valor`

## Bandeiras TEF
`GET https://api.sankhya.com.br/v1/financeiros/bandeiras-tef`
Query params: `page`
Campos: `codigoBandeira`, `tipo`, `bandeira`

## Redes (Adquirentes) TEF
`GET https://api.sankhya.com.br/v1/financeiros/redes-tef`
Query params: `page`
Campos: `codigoRede` (string), `nome`

## Contas Bancárias
`GET https://api.sankhya.com.br/v1/financeiros/contas-bancaria`
Query params: `page`, `modifiedSince`
Campos: `codigoContaBancaria`, `descricao`, `ativo`, `tipoConta` (1=Aplicação, 2=Corrente, 3=Adiantamento, 4=Empréstimo, 5=Caixa/PDV, 6=Comissões, 7=Outros, 8=Sócios, 9=Caixa-Tesouraria, 10=Garantida), `codigoBanco`, `nomeBanco`, `codigoAgencia`, `nomeAgencia`, `contaBancaria`, `codigoContaContabil`, `codigoEmpresa`, `nomeEmpresa`, `codigoMoeda`, `nomeMoeda`
Endpoint específico: "Conta Bancária Específica" (mesma base + `{codigoContaBancaria}`)

## Códigos de resposta (comum a todos)
`400` requisição inválida · `401` não autorizado · `403` acesso proibido · `404` não encontrado · `500/501/502/503/504` erros de servidor/gateway