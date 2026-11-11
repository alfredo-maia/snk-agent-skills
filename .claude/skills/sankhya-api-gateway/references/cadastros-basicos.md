# Cadastros Básicos — Endpoints

Endpoints de consulta (somente leitura) para cadastros auxiliares usados em outras transações do SankhyaOm (financeiro, vendas, estoque etc). Todos seguem o padrão de autenticação e formato descrito no SKILL.md principal desta skill.

## Padrão comum
- Método: GET
- Base: https://api.sankhya.com.br/v1/[recurso]
- Paginação via query param `page` (atenção: a maioria começa em 1, mas Vendedores, Usuários, Regiões, Cidades, Logradouros, Bairros, Veículos e Empresas começam em 0)
- Vários recursos aceitam `modifiedSince` (formato DD/MM/AAAA HH:MM) para retornar apenas registros alterados — depende do Log de Alterações estar habilitado no ambiente do cliente
- Cada recurso tem também uma variante "específica" por código, retornando um único registro

## Naturezas
GET https://api.sankhya.com.br/v1/naturezas
Query params: page (padrão 1), modifiedSince
Campos principais: codigoNatureza, nome, analitica, grau, ativo, codigoCentroResultado, codigoNaturezaPai, tipoNatureza (1=Receita, 2=Despesa)

Específico — GET /v1/naturezas/{codigoNatureza}: mesmos campos do registro único.

## Centros de Resultado
GET https://api.sankhya.com.br/v1/centros-resultado
Query params: page (padrão 1)
Campos principais: codigoCentroResultado, nome, analitico, grau, ativo, codigoCentroResultadoPai, codigoTabelaPreco, nomeTabelaPreco

Específico — GET /v1/centros-resultado/{codigoCentroResultado}: mesmos campos do registro único.

## Tipos de Operação
GET https://api.sankhya.com.br/v1/tipos-operacao
Query params: tipoMovimento (enum de 23 valores — ex: 7=Compra, 19=Pedido de Venda, 23=Venda), page (padrão 1), modifiedSince
Campos principais: codigoTipoOperacao, nome, tipoMovimento, ativo

Específico — GET /v1/tipos-operacao/{codigoTipoOperacao}: mesmos campos do registro único.

## Projetos
GET https://api.sankhya.com.br/v1/projetos
Query params: page (padrão 1)
Campos principais: codigoProjeto, abreviacao, descricao, analitico, grau, ativo, codigoProjetoPai

Específico — GET /v1/projetos/{codigoProjeto}: mesmos campos do registro único.

## Vendedores
GET https://api.sankhya.com.br/v1/vendedores
Query params: page (padrão 0, diferente dos demais), modifiedSince
Resposta vem dentro de um objeto `vendedores` (array). Campos principais: codigoVendedor, nome, ativo, tipo (1=Comprador, 2=Executante, 3=Gerente, 4=Vendedor, 5=Supervisor, 6=Técnico, 7=Representante), comissaoGerencia, comissaoVenda, email, codigoEmpresa, nomeEmpresa, codigoParceiro, nomeParceiro, codigoFuncionario, nomeFuncionario, codigoGerente, nomeGerente, codigoCentroResultado, nomeCentroResultado, codigoRegiao, nomeRegiao

Específico — GET /v1/vendedores/{codigoVendedor}
Path param: codigoVendedor (integer, obrigatório, default 0)
Resposta (objeto único): mesmos campos listados acima (codigoVendedor, nome, ativo, tipo, comissaoGerencia, comissaoVenda, email, codigoEmpresa, nomeEmpresa, codigoParceiro, nomeParceiro, codigoFuncionario, nomeFuncionario, codigoGerente, nomeGerente, codigoCentroResultado, nomeCentroResultado, codigoRegiao, nomeRegiao)

## Usuários
GET https://api.sankhya.com.br/v1/usuarios
Query params: page (padrão 0), modifiedSince
Resposta vem dentro de um objeto `usuarios` (array). Campos principais: codigoUsuario, nome, caixa, codigoEmpresa, nomeEmpresa, codigoVendedor, nomeVendedor, email, cpf, rg, dataLimiteAcesso

Específico — GET /v1/usuarios/{codigoUsuario}
Path param: codigoUsuario (integer, obrigatório, default 0)
Resposta (objeto único): codigoUsuario, nome, caixa (boolean), codigoEmpresa, nomeEmpresa, codigoVendedor, nomeVendedor, email, cpf, rg, dataLimiteAcesso (date)

## Regiões
GET https://api.sankhya.com.br/v1/regioes
Query params: page (padrão 0)
Resposta: objeto `regioes[]` com codigoRegiao, codigoRegiaoPai, nome, grau, analitica, ativa

Específico — GET /v1/regioes/{codigoRegiao}
Path param: codigoRegiao (integer, obrigatório, default 0)
Resposta (objeto único): codigoRegiao, codigoRegiaoPai, nome, grau, analitica (boolean), ativa (boolean)

## Cidades
GET https://api.sankhya.com.br/v1/cidades
Query params: page (padrão 0), modifiedSince
Resposta: objeto `cidades[]` com codigoCidade, nome, codigoUf, uf, capital

Específico — GET /v1/cidades/{codigoCidade}
Path param: codigoCidade (integer, obrigatório, default 0)
Resposta (objeto único): codigoCidade, nome, codigoUf, uf, capital (boolean)

## Logradouros
GET https://api.sankhya.com.br/v1/logradouros
Query params: page (padrão 0), modifiedSince
Resposta: array com codigoLogradouro, nome, tipo, descricaoCorreio

Específico — GET /v1/logradouros/{codigoLogradouro}
Path param: codigoLogradouro (integer, obrigatório, default 0)
Resposta (objeto único): codigoLogradouro, nome, tipo, descricaoCorreio

## Bairros
GET https://api.sankhya.com.br/v1/bairros
Query params: page (padrão 0), modifiedSince
Resposta: objeto `bairros[]` com codigoBairro, nome, nomeRegiao, nomeCorreio

Específico — GET /v1/bairros/{codigoBairro}
Path param: codigoBairro (integer, obrigatório, default 0)
Resposta (objeto único): codigoBairro, nome, nomeRegiao, nomeCorreio

## Veículos
GET https://api.sankhya.com.br/v1/veiculos
Query params: page (padrão 0)
Resposta: objeto `veiculos[]` com codigoVeiculo, placa, marcaModelo, numeroMotor, renavam, chassis, categoria, pesoMaximo, veiculoProprio, combustivel (enum 1-18: 1=Álcool, 2=Gasolina/Elétrico, 4=Diesel, 7=Gasolina, 14=Gás Natural Veicular, entre outros), cor, anoFabricacao, anoModelo, codigoCidade, nomeCidade, codigoFuncionario, nomeFuncionario, codigoMotorista, nomeMotorista, codigoParceiro, nomeParceiro, ativo

Específico — GET /v1/veiculos/{codigoVeiculo}
Path param: codigoVeiculo (integer, obrigatório, default 0)
Resposta (objeto único): mesmos campos listados acima (codigoVeiculo, placa, marcaModelo, numeroMotor, renavam, chassis, categoria, pesoMaximo, veiculoProprio, combustivel, cor, anoFabricacao, anoModelo, codigoCidade, nomeCidade, codigoFuncionario, nomeFuncionario, codigoMotorista, nomeMotorista, codigoParceiro, nomeParceiro, ativo)

## Empresas
GET https://api.sankhya.com.br/v1/empresas
Query params: page (padrão 0)
Resposta: objeto `empresas[]` com codigoEmpresa, nomeFantasia, razaoSocial, razaoAbreviada, cnpjCpf, inscricaoEstadual, inscricaoMunicipal, telefone, email, homepage, codigoLogradouro, nomeLogradouro, numero, complemento, codigoBairro, nomeBairro, codigoCidade, nomeCidade, cep, codigoEmpresaMatriz

Específico — GET /v1/empresas/{codigoEmpresa}
Path param: codigoEmpresa (integer, obrigatório, default 0)
Resposta (objeto único): mesmos campos listados acima (codigoEmpresa, nomeFantasia, razaoSocial, razaoAbreviada, cnpjCpf, inscricaoEstadual, inscricaoMunicipal, telefone, email, homepage, codigoLogradouro, nomeLogradouro, numero, complemento, codigoBairro, nomeBairro, codigoCidade, nomeCidade, cep, codigoEmpresaMatriz)

## Códigos de resposta (comum a todos)
400 requisição inválida · 401 não autorizado · 403 acesso proibido · 404 não encontrado · 500/501/502/503/504 erros de servidor/gateway (ver `references/codigos-erro.md` para detalhes)