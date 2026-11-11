# Vendas CF-e/SAT — Endpoints

Serviços para inclusão, cancelamento e inutilização de numeração de Cupom Fiscal eletrônico (CF-e), modelo 59, emitido em um PDV externo.

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1/vendas/cfe-sat`
- É possível utilizar campos do dicionário de dados que não estejam detalhados na documentação (ex.: `CODNAT`).
- Erros comuns: 400 (informações inválidas), 401 (não autenticado), 403 (autenticação inválida), 404 (dados não encontrados), 500/501/502/503/504 (erros de servidor).

## Incluir Cupom Fiscal eletrônico

`POST /v1/vendas/cfe-sat`

**Body params:** `notaModelo` (integer, obrigatório — obtém empresa, tipo de operação, natureza etc.; parâmetros enviados sobrescrevem os do modelo, ex.: `CODEMP`); `ambiente` (integer, obrigatório, enum: 1-Produção, 2-Homologação); `tipoEmissao` (integer, obrigatório, enum: 1-Emissão normal, 2-Contingência, 3-Contingência SCAN, 4-Contingência EPEC, 5-Contingência FS-DA, 6-Contingência SVC-AN, 7-Contingência SVC-RS, 9-Contingência off-line da NFC-e); `finalidade` (integer, obrigatório, enum: 1-NF-e normal, 2-NF-e complementar, 3-NF-e de ajuste, 4-Devolução de mercadoria); `protocolo` (string, obrigatório); `dataProtocolo` (string, obrigatório); `horaProtocolo` (string, obrigatório); `numeroAleatorio` (integer, obrigatório — gerado pelo emitente para evitar acessos indevidos); `numeroDocumento` (string, obrigatório); `serie` (string, obrigatório); `data` (string, obrigatório); `hora` (string, obrigatório); `codigoPedidoOrigem` (integer, opcional — para faturar pedidos lançados no SankhyaOm, entidade `CabecalhoNota`/`NUNOTA`); `codigoVendedor` (integer, opcional — entidade `Vendedor`/`CODVEND`); `codigoCaixa` (integer, opcional — identificador do Caixa/PDV aberto, retornado ao abrir caixa ou consultável via `GET caixa/{codigoPdv}/{cpfOperador}`); `consumidor` (objeto, opcional — mesmo padrão de resolução do `cliente` em Vendas Pedidos: sem tag usa `CODPARC` da nota modelo; só com `cnpjCpf` tenta localizar; completa exige todos os campos da entidade `Parceiro`); `observacao` (string); `valorFrete`, `valorIcms`, `valorPis`, `valorCofins`, `valorFcp` (number, ICMS Fundo de Combate à Pobreza), `valorJuro` (number); `valorTotal` (number, obrigatório); `numeroSerieSat` (string, opcional — apenas para documentos modelo 59); `chaveNfe` (string, obrigatório); `xml` (string, obrigatório — XML do movimento em base64); `itens` (array de objetos, obrigatório); `financeiros` (array de objetos, obrigatório — formas de pagamento, incluindo parcelas de cartão em sequência ou pagamento misto).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Cancela Cupom Fiscal eletrônico

`POST /v1/vendas/cfe-sat/cancelar`

**Body params:** `chaveNfe` (string, opcional — chave NFe do documento a cancelar); `motivo` (string, opcional); `protocolo` (string, opcional — protocolo de cancelamento); `data`/`hora` (string, opcional — data/hora do protocolo de cancelamento); `xml` (string, opcional — XML do cancelamento em base64).

**Resposta 200:** `codigo`, `tipo`, `mensagem`.

## Inutiliza Numeração de Cupom Fiscal eletrônico

`POST /v1/vendas/cfe-sat/inutilizar`

**Body params:** `codigoEmpresa` (integer, opcional — entidade `Empresa`/`CODEMP`); `protocolo` (string, opcional); `serie` (string, opcional); `data`/`hora` (string, opcional); `motivo` (string, opcional); `numeroInicial`/`numeroFinal` (number, opcional — faixa de numeração a inutilizar); `xml` (string, opcional — XML da inutilização em base64).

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