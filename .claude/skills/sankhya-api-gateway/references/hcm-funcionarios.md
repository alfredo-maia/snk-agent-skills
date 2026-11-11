# HCM Funcionários — Endpoints

Endpoints do módulo de Pessoal (HCM/RH) do SankhyaOm relacionados diretamente ao funcionário: admissão (v1 deprecated), listagem/consulta de funcionários e os registros vinculados a um funcionário+empresa específicos (faltas, atrasos, tomadores, carga horária histórica, ocorrências, férias, movimentos, recibos eSocial).

## Padrão comum
- Base: https://api.sankhya.com.br/v1/pessoal/funcionarios/{codigoFuncionario}/empresa(s)/{codigoEmpresa}/[recurso]
- Paginação via `page` (padrão 0) nos endpoints de lista
- Os endpoints "por funcionário/empresa" abaixo são a versão filtrada dos registros globais equivalentes documentados em `hcm-cadastros.md` (faltas, atrasos, tomadores, carga horária histórica, ocorrências, férias, movimentos)

## Admissão de Funcionário (v1 — DEPRECATED, ver v2 em hcm-cadastros.md)
POST https://api.sankhya.com.br/v1/funcionarios/admissao — **Deprecated**. Criar uma nova requisição de admissão
Body: mesma estrutura da v2 (nome, cpf, estadoCivil, identidadeGenero, nivelEscolaridade, orientacaoSexual, sexo, racaEtnia, nascimento, contato, endereco, contrato, documentos, trabalhadorEstrangeiro, informacoesBancarias, convenios, deficiencias, dependentes), porém com anexoCpf/anexoAdmissao como objetos únicos (não arrays)
Resposta: codigoRequisicao (integer)

GET https://api.sankhya.com.br/v1/funcionarios/admissao/{codigoRequisicaoAdmissao} — **Deprecated**. Buscar detalhes de uma requisição de admissão
Resposta: mesma estrutura do body do POST, acrescida de statusRequisicao (-2=Cancelada, -1=Formulário pendente revisão DP, 0=Pendente aprovação líder, 1=Pendente aprovação DP, 2=Aprovada)

## Lista de Funcionários
GET /v1/pessoal/funcionarios — Lista os funcionários modificados
Query params: page (≥0), modifiedSince, situacao (0=Demitido, 1=Atividade normal, 2=Afastado sem remuneração, 3=Afastado por acidente de trabalho, 4=Afastado para serviço militar, 5=Afastado por licença maternidade, 6=Afastado por doença acima de 15 dias, 7=Outros, 8=Transferido, 9=Aposentadoria por invalidez), codigoEmpresa
Resposta: array de objetos com `codigos[]` (codigoEmpresa, codigoFuncionario, nome, nomeMae, email, situacao) + pagination

## Dados completos do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresa/{codigoEmpresa} — Retorna os dados completos de um funcionário em uma empresa
Resposta principal: codigo, cpf, nome, matricula, dadosPessoais (nascimento, sexo, celular, email, nomeMae, endereco), dadosContratuais (empresa, dataAdmissao, codigoCategoriaEsocial — Tabela eSocial de vínculo trabalhista com dezenas de valores como 101=Empregado Geral CLT, 103=Aprendiz, 104=Doméstico, 111=Contrato Intermitente, 301=Servidor Público Efetivo, 701=Contribuinte Individual Autônomo, 901=Estagiário, entre outros; situacao 0-9 igual à lista acima; salarioBase, bolsaEstagioOuProLabore, departamento, cargo, funcao, localTrabalho, cidadeTrabalho, sindicato, cargaHoraria, afastamento, tipoRescisao, transferencia)

## Faltas do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/faltas
Query params: page
Resposta: array com numero, dataFalta, horas, perdeDsr, empresa, funcionario, tipoRegistro (-1=Falta, 1=Restituição), dataAlteracao

## Atrasos do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/atrasos
Query params: page
Resposta: array com dataAtraso, minutos, perdeDsr, empresa, funcionario, dataAlteracao

## Tomadores do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/tomadores
Query params: page
Resposta: objeto `tomadores[]` com empresa, funcionario, parceiro, dataInicio, dataFim, observacao, dataAlteracao

## Carga Horária Histórica do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/carga-horaria-historica
Query params: page
Resposta: objeto `cargasHorariasHistoricas[]` com empresa, funcionario, codigoCargaHoraria, descricao, dataFolga, dataAlteracao (data de início da vigência)

## Ocorrências do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/ocorrencias
Resposta: array com numeroOcorrencia, descricao, dataInicio, dataFinal, recorrencia, numeroRecorrencia, dataPrevistaRetorno, dataInterrupcaoFerias, cid, empresa, funcionario, historicoOcorrencia, dtAlteracao

## Férias do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/ferias
Query params: page
Resposta: array com empresa, funcionario, dataInicioAquisitivo, dataFimAquisitivo, dataPrevista, sequencia, dataGozo, referencia, abonoPecuniario, faltasPeriodo, numeroDias, adianta13, dataInterrupcao, dataLimiteGozo, dataAlteracao

## Movimentos do Funcionário
GET /v1/pessoal/funcionarios/{codigoFuncionario}/empresas/{codigoEmpresa}/movimentos
Query params: page
Resposta: array com empresa, funcionario, referencia, evento, tipo (A=Adiantamento, C=Rescisão Complementar, D=13° Salário, E=Férias, F=Fixo, M=Mensal, O=Dissídio, P=Produção, R=Rescisão, T=Verbas Meses Anteriores, U=Participação nos Lucros, V=Folha Avulsa), sequencia, valor, indice, unidade (D=Dias, H=Horas, Q=Quantidade, V=Valor), observacao, dataAlteracao

## Recibos eSocial SST do Funcionário
PUT /v1/pessoal/funcionarios/{codigoFuncionario}/empresa/{codigoEmpresa}/recibos-esocial — Atualiza recibos eSocial SST do Funcionário
Recebe, valida e persiste recibos e datas dos eventos SST do eSocial (S-2210, S-2220, S-2221, S-2240). Cada evento enviado deve conter recibo, dataEvento e dataEnvio; apenas os eventos presentes no corpo são processados.
Body: evento2210, evento2220, evento2221, evento2240 (todos opcionais, objetos)
Resposta: status (string)

## Códigos de resposta (comum a todos)
400 requisição inválida · 401 não autorizado · 403 acesso proibido · 404 não encontrado · 500/501/502/503/504 erros de servidor/gateway (ver `references/codigos-erro.md` para detalhes)