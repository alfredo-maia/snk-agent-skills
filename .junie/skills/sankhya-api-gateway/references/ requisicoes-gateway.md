# Requisições via Gateway

## Formato padrão de URL

https://api.sankhya.com.br/gateway/v1/[modulo]/service.sbr?serviceName=[nomeDoServico]&outputType=json

Esse padrão é o mesmo independente do serviço chamado — muda apenas o `[modulo]` e o `serviceName`.

## Sobre o método HTTP
Não existe PUT na API. O método POST cobre tanto inclusão quanto atualização: se a PK (chave primária) enviada já existir na tabela, é feito UPDATE; se não existir, é feito INSERT.

## Módulos principais

### MGE — cadastros gerais
Usado para consultar e gravar dados de cadastro em geral.

Exemplos de serviços:
- `DatasetSP.loadRecords`
- `CRUDServiceProvider.saveRecord`
- `CRUDServiceProvider.loadRecords`
- `DbExplorerSP.executeQuery`

URL padrão:

https://api.sankhya.com.br/gateway/v1/mge/service.sbr?serviceName=[nomeDoServico]&outputType=json

### MGECOM — módulo comercial
Usado para movimentações comerciais (pedidos, notas fiscais, faturamento).

Exemplos de serviços:
- `CACSP.IncluirNota`
- `CACSP.incluirAlterarItemNota`
- `CACSP.excluirItemNota`
- `CACSP.cancelarNota`
- `SelecaoDocumentoSP.faturar`

Exemplo de URL:

https://api.sankhya.com.br/gateway/v1/mgecom/service.sbr?serviceName=CACSP.IncluirNota&outputType=json

## Importante
Os serviços de um módulo são exclusivos dele — um serviço do MGECOM não funciona se a URL apontar para o módulo MGE, e vice-versa.

## Passo a passo típico de uma chamada
1. Autenticar (ver `autenticacao.md`) e obter o `access_token`.
2. Preencher o header `Authorization: Bearer <access_token>`.
3. Montar o body da requisição com os critérios/parâmetros exigidos pelo serviço específico (cada serviço tem sua própria documentação de campos).
4. Enviar a requisição para a URL do módulo correspondente.

## Ambientes
Os exemplos acima valem tanto para o ambiente de homologação (Playground) quanto produção — a única mudança entre eles é a URL base utilizada.