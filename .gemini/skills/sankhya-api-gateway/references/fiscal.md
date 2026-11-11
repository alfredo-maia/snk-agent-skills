# Fiscal — Endpoints

## Importar Nota Fiscal de Serviço (NFSe tomada)
`POST https://api.sankhya.com.br/v1/fiscal/servicos-tomados/nfse`
Disponível a partir da versão 4.32 do SankhyaOm. Importa notas fiscais de serviço emitidas por fornecedores (serviços tomados), evitando digitação manual.

Deduplicação: o serviço usa uma chave única (CNPJ do prestador + número da nota + número do RPS + série + data de emissão) para evitar registrar o mesmo documento duas vezes.

Body obrigatório: `notaModelo` (define empresa, tipo de operação e tipo de negociação — a TOP do modelo deve estar configurada como "não calcula e digita" para ICMS/IPI/ISS), `prestador` (objeto), `numeroNota`, `numeroRPS`, `serieRPS`, `dataEmissao`, `horaEmissao`, `valorTotalNota`, `issRetido` (boolean), `valorIss`, `ir`, `inss`, `pis`, `cofins`, `csll` (objetos), `servico` (objeto)
Opcionais: `valorDescontoCondicionado`, `valorDescontoIncondicionado`, `valorDeducoes`, `aliquotaiss`, `observacao`, `codigoVerificacao`
Resposta: `status`, `mensagem`

## Calcular Impostos em Vendas
`POST https://api.sankhya.com.br/v1/fiscal/impostos/calculo`
Disponível a partir da versão 4.31 do SankhyaOm. Calcula os impostos de uma operação de venda com base na parametrização tributária já configurada no SankhyaOm (o endpoint não configura regras, só aplica as existentes).

Body obrigatório: `notaModelo`, `codigoCliente`, `produtos[]` (lista de produtos a calcular)
Opcionais: `codigoEmpresa` (padrão: o da nota modelo), `codigoTipoOperacao` (padrão: o da nota modelo), `finalidadeOperacao`, `despesasAcessorias` (frete, seguro etc — tratadas genericamente como "outros/destaque")

Resposta: array `produtos`, cada um com `codigoProduto`, `origemProduto` (enum 0-8, conforme manual da NFe anexo I), `unidade`, `quantidade`, `valorUnitario`, `valorDesconto`, `valorTotal`, `despesasAcessorias`, e array `impostos` com `tipo` (icms, st, ipi, irpj, cpp, iss, inss, pis, cofins, irf, cssl, ibsuf, ibsmun, cbs, is, ibsmono, cbsmono, outros), `cst`, `modalidadeBaseCalculo`, `valorOperacao`, `aliquota`, `valorBase`, `valorImposto`, `percentualFCP`, `valorFCP`, `valorDesoneracao`, `motivoDesoneracao` (enum), `indicadorRepasseDesoneracao` (0 ou 1)

## Códigos de resposta (comum aos dois)
`400` informações inválidas · `401` não autenticado · `403` autenticação inválida · `404` não encontrado · `500/501/502/503/504` erros de servidor/gateway