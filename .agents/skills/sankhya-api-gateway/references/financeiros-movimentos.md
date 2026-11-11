# Financeiros Movimentos — Endpoints

Endpoints para consultar, incluir, atualizar e baixar títulos financeiros (receitas e despesas). Receitas e Despesas têm estrutura idêntica — a diferença é apenas o path (`/receitas` vs `/despesas`) e o significado de negócio.

## Obter Receitas / Despesas
`GET https://api.sankhya.com.br/v1/financeiros/receitas`
`GET https://api.sankhya.com.br/v1/financeiros/despesas`
Query params: `page`, `sort` (formato `campo,direcao`, ex: `dataBaixa,desc` — campos aceitos: `dataVencimento`, `dataBaixa`, `valorParcela`, `nomeParceiro`, `nomeEmpresa`, `codigoNota`), `codigoEmpresa`, `codigoParceiro`, `statusFinanceiro` (1=Aberto, 2=Baixado, 3=Todos), `nomeNatureza` (busca parcial), `tipoFinanceiro` (1=Real, 2=Provisão, 3=Todos), `dataNegociacaoInicio`/`dataNegociacaoFinal`, `dataVencimentoInicio`/`dataVencimentoFinal` (formato `dd/MM/yyyy`)
Resposta: objeto `pagination` (page, pageSize, total, totalPages, hasMore) + array `financeiros`, cada um com: `codigoFinanceiro` (NUFIN), `origemFinanceiro`, `codigoEmpresa`, `codigoTipoOperacao`, `codigoNatureza`, `codigoProjeto`, `codigoCentroResultado`, `codigoParceiro`, `codigoContaBancaria`, `codigoMoeda`, `codigoTipoPagamento`, `numeroNota`, `dataNegociacao`, `dataVencimento`, `numeroParcela`, `maiorNumeroParcela`, `valorParcela`, `valorBaixa`, `dataBaixa`, `observacao`, além dos nomes descritivos (`nomeEmpresa`, `nomeTipoOperacao`, `nomeNatureza`, `nomeProjeto`, `nomeCentroResultado`, `nomeParceiro`) e objetos aninhados `beneficiario`, `recebimento` (PIX, só receitas), `pagamento`/`boleto` (só despesas), `rateios[]`, `cheque`, `cartao`

## Registrar Receita / Despesa
`POST https://api.sankhya.com.br/v1/financeiros/receitas`
`POST https://api.sankhya.com.br/v1/financeiros/despesas`
Body obrigatório: `codigoEmpresa`, `codigoTipoOperacao` (consultar `/v1/tipos-operacao` com `TIPMOV='I'`), `codigoNatureza`, `codigoCentroResultado`, `codigoParceiro`, `codigoBanco`, `codigoContaBancaria`, `codigoTipoPagamento`, `numeroNota`, `dataNegociacao`, `dataVencimento`, `numeroParcela`, `valorParcela`
Opcionais: `codigoProjeto`, `codigoMoeda`, `maiorNumeroParcela`, nomes descritivos, e os objetos condicionais: `cheque` (obrigatório apenas se `codigoTipoPagamento` = subtipo 4-Cheque), `cartao` (se subtipo 7-Crédito ou 8-Débito), `boleto` (se subtipo 2-A prazo), `rateios[]`
Resposta: `codigo`, `tipo`, `mensagem`, `retorno.codigoFinanceiro`

## Atualizar Receita / Despesa
`PUT https://api.sankhya.com.br/v1/financeiros/receitas/{codigoFinanceiro}`
`PUT https://api.sankhya.com.br/v1/financeiros/despesas/{codigoFinanceiro}`
Path param: `codigoFinanceiro` (obrigatório)
Body: mesmos campos do "Registrar" (obrigatórios idênticos)
Resposta: `codigo`, `tipo`, `mensagem`, `retorno.codigoFinanceiro`

## Baixar Receita / Despesa
`POST https://api.sankhya.com.br/v1/financeiros/receitas/{codigoFinanceiro}/baixa`
`POST https://api.sankhya.com.br/v1/financeiros/despesas/{codigoFinanceiro}/baixa`
Path param: `codigoFinanceiro` (obrigatório)
Body: `dataBaixa` (obrigatório, `yyyy-MM-dd`), `codigoTipoOperacao`, `codigoContaBancaria` (se omitido: usa automaticamente se houver só uma conta válida; se houver mais de uma, torna-se obrigatório informar), `valorBaixa`, `valorJuro`, `valorMulta`, `valorDesconto`, `observacao`
Resposta: `tipo`, `mensagem`, `retorno.codigoFinanceiro`

## Gerar PDF do Boleto
`GET https://api.sankhya.com.br/v1/financeiros/{codigoFinanceiro}/boletos`
Path param: `codigoFinanceiro` (obrigatório)
Header: `accept` = `application/json` ou `application/octet-stream`
Retorna o boleto em PDF binário (header `Content-Disposition: attachment`)
Pré-requisitos: título deve ser receita, não pode estar baixado, e precisa ter nosso número, linha digitável e código de barras preenchidos — caso contrário retorna `400` com mensagem específica

## Códigos de resposta (comum a todos)
`400` informações inválidas · `401` não autenticado · `403` autenticação inválida · `404` não encontrado · `500/501/502/503/504` erros de servidor/gateway