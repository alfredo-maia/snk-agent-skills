# Vendas NFC-e — Endpoints

Serviços para inclusão, autorização (em contingência), cancelamento e inutilização de numeração de Nota Fiscal de Consumidor eletrônico (NFC-e), modelo 65, emitida em um PDV externo.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/vendas/nfce`
- É possível utilizar campos do dicionário de dados que não estejam detalhados na documentação (ex.: `CODNAT`).
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 404 (dados não encontrados), 500/501/502/503/504 (erros de servidor).

## Incluir Nota Fiscal de Consumidor eletrônico

`POST /v1/vendas/nfce`

**Body params:** `notaModelo` (integer, obrigatório); `ambiente` (integer, obrigatório, enum: 1-Produção, 2-Homologação); `tipoEmissao` (integer, obrigatório, enum: 1-Emissão normal, 2-Contingência, 3-Contingência SCAN, 4-Contingência EPEC, 5-Contingência FS-DA, 6-Contingência SVC-AN, 7-Contingência SVC-RS, 9-Contingência off-line da NFC-e); `finalidade` (integer, obrigatório, enum: 1-NF-e normal, 2-NF-e complementar, 3-NF-e de ajuste, 4-Devolução de mercadoria); `protocolo` (string, obrigatório); `dataProtocolo`/`horaProtocolo` (string, obrigatório); `numeroAleatorio` (integer, obrigatório); `numeroDocumento` (string, obrigatório); `serie` (string, obrigatório); `data`/`hora` (string, obrigatório); `codigoPedidoOrigem` (integer, opcional — entidade `CabecalhoNota`/`NUNOTA`); `codigoVendedor` (integer, opcional — entidade `Vendedor`/`CODVEND`); `codigoCaixa` (integer, opcional — identificador do Caixa/PDV aberto, consultável via `GET caixa/{codigoPdv}/{cpfOperador}`); `consumidor` (objeto, opcional — mesmo padrão do `cliente`/`consumidor` já descrito em Vendas Pedidos e CF-e/SAT); `observacao` (string); `valorFrete`, `valorIcms`, `valorPis`, `valorCofins`, `valorFcp`, `valorJuro` (number); `valorTotal` (number, obrigatório); `numeroSerieSat` (string, opcional — apenas para modelo 59); `chaveNfe` (string, obrigatório); `xml` (string, obrigatório, base64); `itens` (array, obrigatório); `financeiros` (array, obrigatório).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Autoriza NFC-e em contingência

`POST /v1/vendas/nfce/autorizar`

Autoriza uma NFC-e armazenada no SankhyaOm que foi previamente emitida em modo contingência (`tipoEmissao = 9`). Apenas movimentos existentes no SankhyaOm com `tipoEmissao` diferente de "Emissão normal" (1) podem ser autorizados.

**Body params:** `chaveNfe` (string, obrigatório); `protocolo` (string, obrigatório); `data`/`hora` (string, obrigatório — do protocolo de autorização); `desvincularCnpjCpf` (boolean, opcional — remove o CPF/CNPJ enviado anteriormente no movimento fiscal, útil quando há irregularidade que impede aprovação na Receita Federal, mantendo os dados do SankhyaOm em conformidade com o documento aprovado); `xml` (string, obrigatório, base64).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Cancela Nota Fiscal de Consumidor eletrônico

`POST /v1/vendas/nfce/cancelar`

**Body params:** `chaveNfe` (string, opcional); `motivo` (string, opcional); `protocolo` (string, opcional); `data`/`hora` (string, opcional); `xml` (string, opcional, base64).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Inutiliza Numeração de Nota Fiscal de Consumidor eletrônico

`POST /v1/vendas/nfce/inutilizar`

**Body params:** `codigoEmpresa` (integer, opcional — entidade `Empresa`/`CODEMP`); `protocolo` (string, opcional); `serie` (string, opcional); `data`/`hora` (string, opcional); `motivo` (string, opcional); `numeroInicial`/`numeroFinal` (number, opcional); `xml` (string, opcional, base64).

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

Nota: o slug autorizacfesat corresponde de fato ao endpoint "Autoriza NFC-e" (path /v1/vendas/nfce/autorizar) — o nome do slug parece ser um resquício de nomenclatura antiga, mas o conteúdo real pertence a NFC-e, como confirmado no menu e na página.