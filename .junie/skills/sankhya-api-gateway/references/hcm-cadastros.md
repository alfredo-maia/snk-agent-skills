# HCM Cadastros — Endpoints

Endpoints do módulo de Pessoal (HCM/RH) do SankhyaOm: cadastros auxiliares (cargos, sindicatos, funções, departamentos, locais de trabalho, carga horária), registros globais (faltas, atrasos, férias, ocorrências, movimentos) e o fluxo de admissão de funcionários (v2). Todos seguem o padrão de autenticação e formato descrito no SKILL.md principal desta skill.

## Padrão comum
- Método: GET para consultas, POST apenas para os endpoints de admissão e requisição de férias
- Base: https://api.sankhya.com.br/v1/pessoal/[recurso] (admissão usa /v2/funcionarios/admissao ou /v1/funcionarios/admissao)
- Paginação via query param `page` (padrão 0)
- Muitos recursos aceitam `modifiedSince` para retornar apenas registros alterados (depende do Log de Alterações estar habilitado no ambiente do cliente)
- Recursos de cadastro têm uma variante "específica" por código, retornando um único registro

## Cargos
GET /v1/pessoal/cargos — Lista de Cargos
Query params: page, modifiedSince
Campos: codigoCargo, nome, cbo (código + descrição CBO), descricao, ativo, origemAtividade (0=Tarefas, 1=Procedimentos), responsabilidades, dataAlteracao

Específico — GET /v1/pessoal/cargos/{codigoCargo}: mesmos campos do registro único.

## Sindicatos
GET /v1/pessoal/sindicatos — Lista de Sindicatos
Query params: page, modifiedSince
Campos: codigoSindicato, nome, cnpj, codigoSindical (MTE), regraCalculo (código + nome), dataAlteracao

Específico — GET /v1/pessoal/sindicatos/{codigoSindicato}: mesmos campos do registro único.

## Funções
GET /v1/pessoal/funcoes — Lista de Funções
Query params: page, modifiedSince
Campos: codigoFuncao, descricao, cbo (código + descrição), dataAlteracao

Específica — GET /v1/pessoal/funcoes/{codigoFuncao}: mesmos campos do registro único.

## Departamentos
GET /v1/pessoal/departamentos — Lista de Departamentos
Query params: page, modifiedSince
Campos: codigoDepartamento, nome, ativo, endereco (código, descrição, número, complemento), centroResultado (código, descrição), registroFiscal (código, descrição), parceiro (código, nome — usado em tomadores de serviço), lotacao (tipo conforme Tabela 10 eSocial S-1.3, descrição), dataAlteracao

Específico — GET /v1/pessoal/departamentos/{codigoDepartamento}: mesmos campos do registro único.

## Locais de Trabalho
GET /v1/pessoal/locais-ponto — Lista de Locais de Trabalho
Query params: page, modifiedSince
Campos: codigoLocalTrabalho, nome, controlePonto (boolean), empresa (código, descrição), departamento (código, descrição), endereco (cep, código, descrição, bairro, cidade, país, uf, complemento, número), dataAlteracao

Específico — GET /v1/pessoal/locais-ponto/{codigoLocalPonto}: mesmos campos do registro único.

## Identificação Carga Horária
GET /v1/pessoal/identificacao-carga-horaria — Lista todas as cargas horárias (cadastro de modelos de jornada/escala)
Query params: page, modifiedSince
Resposta: objeto `identificacoesCargasHorarias[]` com codigoCargaHoraria, descricao, tipo (J=Jornada de Trabalho, C=Carga Horária), tipoJornada (2=12x36, 3=horário fixo/folga variável, 4=horário fixo/folga fixa domingo, 5=horário fixo/folga fixa exceto domingo, 6=horário fixo/folga fixa outro dia + folga periódica domingo, 7=turno ininterrupto revezamento, 9=demais tipos), ativo, escalonar (boolean), diasTrabalho, diasFolga, quantidadeTurno, dataAlteracao

Específica — GET /v1/pessoal/identificacao-carga-horaria/{codigoCargaHoraria}: mesmos campos do registro único.

## Carga Horária (registro global)
GET /v1/pessoal/carga-horaria — Registro de todas as cargas horárias (horários efetivos por dia/turno, diferente do cadastro de "Identificação Carga Horária" acima)
Query params: page, modifiedSince
Resposta: objeto `cargasHorarias[]` com codigoCargaHoraria, descricao, diaSemana (1=Domingo...7=Sábado, ou sequência quando por escala), turno (até 4 por dia), entrada, saida, descansoSemanal (boolean), dataAlteracao
Não possui variante "específica".

## Carga Horária Histórica (registro global)
GET /v1/pessoal/carga-horaria-historica — Registro de todas as cargas horárias históricas (histórico de qual carga horária vigorou para cada funcionário)
Query params: page, modifiedSince, dataInicio, dataFim
Resposta: objeto `cargasHorariasHistoricas[]` com empresa, funcionario, codigoCargaHoraria, descricao, dataFolga (primeira folga em escalas), dataAlteracao (data de início da vigência)
Não possui variante "específica" própria — existe também uma versão por funcionário em `hcm-funcionarios.md` (endpoint aninhado ao funcionário/empresa).

## Faltas (registro global)
GET /v1/pessoal/faltas — Lista de Faltas
Query params: page, modifiedSince, dataInicio, dataFim
Resposta: array com numero, dataFalta, horas, perdeDsr (boolean), empresa, funcionario, tipoRegistro (-1=Falta, 1=Restituição), dataAlteracao
Não possui variante "específica".

## Atrasos (registro global)
GET /v1/pessoal/atrasos — Lista de Atrasos
Query params: page, modifiedSince, dataInicio, dataFim
Resposta: array com dataAtraso, minutos, perdeDsr (boolean), empresa, funcionario, dataAlteracao
Não possui variante "específica".

## Férias (registro global) e requisições
GET /v1/pessoal/ferias — Registro de todas as férias
Query params: page, dataInicio, dataFim, modifiedSince
Resposta: array com empresa, funcionario, dataInicioAquisitivo, dataFimAquisitivo, dataPrevista, sequencia, dataGozo, referencia, abonoPecuniario, faltasPeriodo, numeroDias, adianta13 (boolean), dataInterrupcao, dataLimiteGozo, dataAlteracao

POST /v1/pessoal/funcionarios/requisicoes-ferias — Criar uma nova requisição de férias
Body: codFunc (obrigatório), codEmp (obrigatório), periodoAquisitivo (objeto obrigatório), ferias (objeto obrigatório, dados do gozo)
Resposta: codigoSolicitacao (integer)

GET /v1/pessoal/funcionarios/requisicoes-ferias/{codigoSolicitacao} — Buscar detalhes de uma requisição de férias
Resposta: codigoSolicitacao, codigoEmpresa, codigoFuncionario, numeroDaSolicitacao, periodoAquisitivo (dataInicioAquisitivo), ferias (dataInicioGozo, numeroDias, adianta13, abonoPecuniario, diasAbonoPecuniario), status, sequencia, dataSolicitacao, observacao

GET /v1/pessoal/periodos-aquisitivos-ferias — Consultar períodos aquisitivos de férias não gozados
Query params: codigoEmpresa (obrigatório se codigoFuncionario informado), codigoFuncionario, updatedSince, saldoZerado (padrão false — só retorna períodos com saldo > 0), page
Resposta: objeto `periodosAquisitivos[]` com empresa, funcionario, periodoAquisitivo, abonoPecuniario, faltasNoPeriodo, diasPerdidoFaltas, diasFeriasGozados, licencaRemunerada, adianta13, saldoDias (= MAIOR(30 - diasPerdidoFaltas - abonoPecuniario - diasFeriasGozados, 0)), dataAlteracao

## Ocorrências (registro global) e Histórico de Ocorrências
GET /v1/pessoal/ocorrencias — Registro de todas as ocorrências (afastamentos)
Query params: page, modifiedSince, dataInicio, dataFim
Resposta: array com numeroOcorrencia, descricao, dataInicio, dataFinal, recorrencia (boolean, afastamento recorrente em 60 dias), numeroRecorrencia, dataPrevistaRetorno, dataInterrupcaoFerias, cid (código CID/OMS), empresa, funcionario, historicoOcorrencia, dtAlteracao
Não possui variante "específica" própria (mas ver Histórico de Ocorrências abaixo, que é o cadastro relacionado).

GET /v1/pessoal/historicos-ocorrencia — Lista de Histórico de ocorrências (cadastro dos TIPOS de ocorrência/afastamento)
Query params: page, modifiedSince
Resposta: array com codigoHistoricoOcorrencia, descricao, tipoAfastamento (enum extenso, ex: A=Acidente de trabalho, F=Férias, G=Licença Gestante, L=Faltas, M=Serviço militar, S=Sem remuneração, entre outros), codigoMotivoAfastamento (Tabela 18 eSocial S-1.3), descricaoMotivoAfastamento, absenteismo (boolean), abateAviso (boolean), indenizaEstabilidade (boolean), qtdMesesEstabilidade, dataAlteracao

Específico — GET /v1/pessoal/historicos-ocorrencia/{codigoHistoricoOcorrencia}: mesmos campos do registro único.

## Movimentos (registro global)
GET /v1/pessoal/movimentos — Registro de todos os movimentos (lançamentos de folha)
Query params: page, dataInicio, dataFim, modifiedSince
Resposta: array com empresa, funcionario, referencia, evento, tipo (A=Adiantamento, C=Rescisão Complementar, D=13° Salário, E=Férias, F=Fixo, M=Mensal, O=Dissídio, P=Produção, R=Rescisão, T=Verbas Meses Anteriores, U=Participação nos Lucros, V=Folha Avulsa), sequencia, valor, indice, unidade (D=Dias, H=Horas, Q=Quantidade, V=Valor), observacao, dataAlteracao
Não possui variante "específica".

## Empresas (pessoal)
GET /v1/pessoal/empresas — Lista de Empresas (cadastro de empresa no módulo pessoal, com dados de eSocial)
Query params: page, modifiedSince
Resposta: objeto `empresas[]` com codigoEmpresa, nome, cnpj, razaoSocial, endereco, empresaMatriz, registroFiscal, regraCalculo, lotacao (Tabela 10 eSocial), desoneracaoFolha (0/1), indicadorSimples (0-3), contrataPcd (0,1,2,9), contrataAprendiz (0,1,2), regimeIrrf (N=Competência, S=Caixa), situacaoPj (0=Normal...4=Incorporação), cpfResponsavelCnpj, porte (1-4), cnpjSindicatoPatronal, ativa, dataAlteracao

Específica — GET /v1/pessoal/empresas/{codigoEmpresa}: mesmos campos do registro único, com endereco/empresaMatriz/registroFiscal/regraCalculo/lotacao detalhados como subobjetos.

## Tomadores (registro global)
GET /v1/pessoal/tomadores — Lista de Tomadores (vínculos de prestação de serviço a tomadores/parceiros)
Query params: page, modifiedSince, dataInicio, dataFim
Resposta: array com empresa, funcionario, parceiro, dataInicio, dataFim, observacao, dataAlteracao
Não possui variante "específica" própria (ver também endpoint por funcionário em `hcm-funcionarios.md`).

## Admissão de Funcionário (v2)
POST /v2/funcionarios/admissao — Criar uma nova requisição de admissão
Versão mínima do módulo pessoal: 5.26.0. Schema v2 usa apenas arrays de anexos (sem campos de anexo individuais da v1).
Body (principais blocos, todos objetos aninhados): dados pessoais (nome, cpf, estadoCivil, possuiFilhos, identidadeGenero, nivelEscolaridade, nomeSocial, orientacaoSexual, sexo, racaEtnia, observacaoDeficiencia, urlFotoPerfil), anexos (anexosCpf, anexosAdmissao — arrays), nascimento (obrigatório), contato (obrigatório), endereco (obrigatório), contrato (obrigatório — empresa, departamento, cargo/função, carga horária, categoria, vínculo, regime de trabalho/previdência/jornada, horas semanais etc), documentos, trabalhadorEstrangeiro, informacoesBancarias, convenios, observacao, deficiencias (array), dependentes (array)
Resposta: codigoRequisicao (integer)

GET /v2/funcionarios/admissao/{codigoRequisicaoAdmissao} — Buscar detalhes de uma requisição de admissão
Resposta: mesmos blocos do body do POST, acrescido de statusRequisicao (-2=Cancelada, -1=Formulário pendente revisão DP, 0=Pendente aprovação líder, 1=Pendente aprovação DP, 2=Aprovada)
Nota: existem também os endpoints v1 (`post_v1-funcionarios-admissao` e `get_v1-funcionarios-admissao-codigorequisicaoadmissao`), marcados como **deprecated** — documentados em `hcm-funcionarios.md` junto com os demais endpoints de funcionário.

## Códigos de resposta (comum a todos)
400 requisição inválida · 401 não autorizado · 403 acesso proibido · 404 não encontrado · 500/501/502/503/504 erros de servidor/gateway (ver `references/codigos-erro.md` para detalhes)