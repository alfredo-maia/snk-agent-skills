# Clientes — Endpoints

Endpoints para consultar, incluir e atualizar clientes (entidade "Parceiro") e seus contatos no SankhyaOm.

## Listar clientes
`GET https://api.sankhya.com.br/v1/parceiros/clientes`
Query params: `page` (obrigatório), `dataHoraAlteracao` (formato `dd/mm/aaaa hh:mm`, retorna apenas registros alterados a partir dessa data)
Resposta: objeto com `codigo`, `tipo`, `mensagem`, `page`, `numeroRegistros`, `temMaisRegistros` e array `clientes`, cada um com `tipo` (PF/PJ), `cnpjCpf`, `ieRg`, `nome`, `razao`, `email`, `telefoneDdd`, `telefoneNumero`, `limiteCredito`, `grupoAutorizacao`, `endereco`, `camposAdicionais`, `codigoCliente`

## Incluir cliente
`POST https://api.sankhya.com.br/v1/parceiros/clientes`
Body: `tipo` (PF/PJ, obrigatório), `cnpjCpf` (obrigatório), `ieRg`, `nome` (obrigatório), `razao`, `email`, `telefoneDdd`, `telefoneNumero`, `limiteCredito`, `grupoAutorizacao`, `endereco` (obrigatório), `camposAdicionais`
Resposta: `codigoCliente` gerado
Erros específicos: `409` conflito (cadastro já existe)

## Incluir contato do cliente
`POST https://api.sankhya.com.br/v1/parceiros/clientes/{codigoCliente}/contatos`
Path param: `codigoCliente` (obrigatório)
Body: `nome` (obrigatório), `email`, `telefoneDdd`, `telefoneNumero`, `logradouro` (obrigatório), `numero` (obrigatório), `complemento`, `bairro` (obrigatório), `cidade` (obrigatório), `codigoIbge` (obrigatório), `uf` (obrigatório), `cep` (obrigatório)
Resposta: `codigoContato`, `codigoCliente`

## Atualizar cliente
`PUT https://api.sankhya.com.br/v1/parceiros/clientes/{codigoCliente}`
Path param: `codigoCliente` (obrigatório)
Body: mesmos campos do "Incluir cliente" (apenas `nome` é obrigatório no body; os demais são opcionais para atualização parcial)
Resposta: `codigoCliente`

## Atualizar contato do cliente
`PUT https://api.sankhya.com.br/v1/parceiros/clientes/{codigoCliente}/contatos/{codigoContato}`
Path params: `codigoCliente` (obrigatório), `codigoContato` (obrigatório)
Body: mesmos campos do "Incluir contato" (`nome`, `logradouro`, `numero`, `bairro`, `cidade`, `codigoIbge`, `uf`, `cep` obrigatórios)
Resposta: `codigoContato`, `codigoCliente`

## Observações gerais
- Não existe DELETE documentado para clientes/contatos — apenas GET/POST/PUT.
- O campo `codigoCliente` retornado em "Listar clientes" é o identificador usado nos demais endpoints (paths).
- É possível enviar atributos adicionais da entidade "Parceiro" além dos documentados aqui (ex: `CGCCPF`), conforme o dicionário de dados do SankhyaOm.

## Códigos de resposta (comum a todos)
`400` informações inválidas · `401` não autenticado · `403` autenticação inválida · `404` não encontrado · `409` conflito (cadastro já existe) · `500/501/502/503/504` erros de servidor/gateway