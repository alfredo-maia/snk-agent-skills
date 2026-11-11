# Logística — Endpoints

Endpoints de gestão logística do SankhyaOm: motoristas, transportadoras, ordens de carga e a associação de pedidos/notas fiscais a essas ordens de carga.

## Motoristas
GET https://api.sankhya.com.br/v1/parceiros/motoristas — Retornar lista de motoristas
Query params: page (obrigatório), modifiedSince
Resposta: objeto `motoristas[]` com codigoMotorista, nome, cpf, rg, cnh, categoriaCnh, dataVencimentoCnh, email, telefone, endereco; + pagination (page, offset, total, hasMore)

POST /v1/parceiros/motoristas — Incluir motorista
Body: nome (obrigatório), cpf (obrigatório), rg, cnh, categoriaCnh, dataVencimentoCnh, email, telefone, endereco

GET /v1/parceiros/motoristas/{codigoMotorista} — Consultar um motorista pelo código
Resposta: dados do motorista (mesmos campos do cadastro). 404 se não encontrado.

PUT /v1/parceiros/motoristas/{codigoMotorista} — Atualizar um motorista existente
Body: nome (obrigatório), cpf (obrigatório), rg, cnh, categoriaCnh, dataVencimentoCnh, email, telefone, endereco
Resposta: motorista atualizado, com endereco detalhado (logradouro, numero, complemento, bairro, cidade, codigoIbge, uf, cep)

## Transportadoras
GET https://api.sankhya.com.br/v1/parceiros/transportadoras — Retornar lista de transportadoras
Query params: page (obrigatório), modifiedSince
Resposta: objeto `transportadoras[]` com ativo, codigoTransportadora, nome, cnpj, ie, email, telefone, endereco; + pagination

POST /v1/parceiros/transportadoras — Incluir transportadora
Body: nome (obrigatório), cnpj (obrigatório), ie, email, telefone, endereco

GET /v1/parceiros/transportadoras/{codigoTransportadora} — Consultar uma transportadora pelo código
Resposta: dados da transportadora. 404 se não encontrada.

PUT /v1/parceiros/transportadoras/{codigoTransportadora} — Atualizar uma transportadora existente
Body: nome (obrigatório), cnpj (obrigatório), ie, email, telefone, endereco

## Ordens de Carga
GET https://api.sankhya.com.br/v1/logistica/ordens-carga — Retornar lista de Ordens de Carga
Query params: page (obrigatório), modifiedSince, codigoEmpresa, codigoRoteirizador

POST /v1/logistica/ordens-carga — Incluir uma nova Ordem de Carga
Body: codigoEmpresa (obrigatório), codigoRoteirizador, dataInicio, dataPrevistaSaida, horaSaida, codigoVeiculo, codigoRegiao, codigoTransportadora, codigoMotorista, roteiro, tipo (obrigatório, enum: 1=Ambos, 2=Entrada, 3=Saída), situacao (obrigatório, enum: 1=Aberta, 2=Fechada), pesoMaximo, metroCubicoMaximo, observacoes
Resposta: objeto `ordemCarga` com os mesmos campos + nomeEmpresa, nomeRegiao, nomeTransportadora, nomeMotorista

GET /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga} — Consultar uma Ordem de Carga específica
Resposta: objeto `ordemCarga` com codigoOrdemCarga, codigoEmpresa, codigoRoteirizador, nomeEmpresa, statusTransporte, dhSaidaViagem, dhChegadaViagem, dataInicio, dataPrevistaSaida, horaSaida, codigoRegiao, nomeRegiao, roteiro, tipo, situacao, pesoMaximo, metroCubicoMaximo, observacoes, motorista (objeto), transportadora (objeto), veiculo (objeto)

PUT /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga} — Atualizar uma Ordem de Carga existente
Body: mesmos campos do POST (codigoEmpresa, codigoRoteirizador, dataInicio, dataPrevistaSaida, horaSaida, codigoVeiculo, codigoRegiao, codigoTransportadora, codigoMotorista, roteiro, tipo, situacao, pesoMaximo, metroCubicoMaximo, observacoes)

## Pedidos e Notas Fiscais vinculados a uma Ordem de Carga
GET /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga}/pedidos/{codigoPedido} — Consultar Pedidos da Ordem de Carga
Resposta: objeto `pedidos[]` com codigoPedido (TGFCAB.NUNOTA), numeroPedido (TGFCAB.NUMNOTA), serie, cnpjEmpresa

PUT /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga}/pedidos/{codigoPedido} — Adicionar Pedidos à Ordem de Carga
Regras: a Ordem de Carga deve estar Aberta; o pedido não pode estar totalmente faturado.
Resposta: 201 quando adicionado com sucesso.

PUT /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga}/pedidos/{codigoPedido}/delete — Remover Pedido Específico da Ordem de Carga
Regras: a Ordem de Carga deve estar Aberta; o pedido deve estar confirmado e não totalmente faturado.
Resposta: 204 quando removido com sucesso.

GET /v1/logistica/empresas/{codigoEmpresa}/ordens-carga/{codigoOrdemCarga}/notas — Consultar as Notas Fiscais de uma Ordem de Carga
Resposta paginada: paginacao (paginaAtual, alvoNotasPorPagina, alvoItensPorPagina, totalNotasNestaPagina, totalItensNestaPagina, totalPaginas, totalNotasGeral, motivoQuebraPagina), notasFiscais[] (nunota, serie, dataNegocia, valor, peso, volumes, m3, tipoOperacao, observacao, tipoMovimento, parceiro, itens[] com sequencia, codigoProduto, descricaoProduto, quantidade, valorUnitario, valorTotal, unidade)

## Códigos de resposta (comum, quando não indicado de outra forma)
400 requisição inválida · 401 não autorizado · 403 acesso proibido · 404 não encontrado · 500 erro interno do servidor