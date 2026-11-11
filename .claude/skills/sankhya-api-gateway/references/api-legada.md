# API Sankhya — Legada (Endpoints)

Conjunto de serviços genéricos e especialistas do SankhyaOm, anteriores à API Gateway moderna baseada em recursos REST. Usam o padrão de chamada via `service.sbr` informando o `serviceName` desejado, e trabalham diretamente sobre entidades do dicionário de dados (que mapeiam tabelas do ERP, ex.: entidade `Produto` → tabela `TGFPRO`).

## Padrão comum

- URL Gateway Produção: `https://api.sankhya.com.br/`
- URL Gateway Sandbox: `https://api.sandbox.sankhya.com.br/`
- Padrão de chamada (serviços `mge`): `https://[URL_GATEWAY]/gateway/v1/mge/service.sbr?serviceName=NOME_DO_SERVICO&outputType=json`
- Serviços de módulos auxiliares (ex.: `mgecom`, usado por Serviços Especialistas) exigem o parâmetro adicional `mgeSession` na URL, com o ID obtido no serviço de autenticação/login.
- Respostas usam `201` para sucesso (não `200`), `400` para requisição inválida e `500` para erro interno do servidor.

## Como consultar dados?

### Consultas com loadRecords (para vários registros)

`GET https://api.sankhya.com.br/loadRecords` — via `serviceName=CRUDServiceProvider.loadRecords`

Serviço genérico para consultar múltiplos registros de qualquer entidade do ERP. Principais propriedades do corpo da requisição (`requestBody.dataSet`): `rootEntity` (nome da entidade a consultar); `ignoreCalculatedFields` (boolean, quando `true` ignora campos calculados, retornando só campos persistidos, melhorando performance; padrão `false`); `useFileBasedPagination` (boolean, habilita paginação em disco, indicado para consultas com mais de 1000 páginas; padrão `false`); `modifiedSince` (string, data/hora — retorna apenas registros logados a partir dessa data via recurso de Log de Alterações; opcional); `offsetPage` (página, começando em 0; incrementar enquanto `hasMoreResult` for `true`); `criteria.expression` (condição SQL-like com `?` para parâmetros); `criteria.parameter` (valores dos parâmetros, cada um com `$` e `type`); `entity` (lista de campos a retornar por caminho/`path`, permitindo joins com entidades relacionadas).

**Respostas:** 201 (consulta efetuada com sucesso), 400 (requisição inválida), 500 (erro interno do servidor).

### Consultas com loadRecord (para registro único)

`GET https://api.sankhya.com.br/loadRecord` — via `serviceName=CRUDServiceProvider.loadRecord`

Similar ao `loadRecords`, mas retorna um único registro. O critério de busca é informado via a tag `rows.row`, com os valores das chaves do registro desejado (ex.: `{"CODPROD": {"$": "4"}}`), em vez de `criteria`.

**Respostas:** 201, 400, 500.

### Critérios em Consultas loadRecords

`GET https://api.sankhya.com.br/CriteriosLoadRecords`

Documenta a sintaxe de parâmetros usados em `criteria` do `loadRecords`: cada `?` na expressão corresponde a um elemento `parameter`, com atributo `type`: `D` (data sem horário), `H` (data com horário, formato `DD/MM/AAAA HH:MM:SS`), `F` (decimal, separador `.`), `I` (inteiro), `S` (texto). Recomenda-se sempre usar parâmetros para datas (não embutir diretamente na expressão) devido a diferenças de charset/formato entre bancos. Suporta operadores como `IN`, `BETWEEN` e `LIKE`.

**Respostas:** 201 (cadastro efetuado com sucesso), 400, 500.

### Consultas com loadView (não tem paginação)

`GET https://api.sankhya.com.br/loadView` — via `serviceName=CRUDServiceProvider.loadView`

Executa consultas em VIEWs do banco de dados. Não possui paginação nativa — deve ser implementada pelo integrador, por exemplo usando um indicador de linha (`ROWNUM` no Oracle, `ROW_NUMBER() OVER(...)` no SQL Server) e filtrando por faixa via `where`. Corpo da requisição (`requestBody.query`): `viewName`, `where.$` (condição, ex.: filtro de faixa de linhas), `fields.field.$` (lista de campos separados por vírgula).

**Respostas:** 201, 400, 500.

## Como incluir/alterar dados?

### Incluir e Alterar Dados

`POST https://api.sankhya.com.br/Salve` — via `serviceName=DatasetSP.save`

Serviço único para inclusão e atualização de registros em qualquer entidade. Enviar a chave primária (`pk`) indica atualização; omiti-la indica inclusão. Estrutura do corpo: `entityName` (nome da entidade); `standAlone` (boolean); `fields` (array com nomes dos campos, indexados a partir de 0); `records` (array de objetos, cada um com `pk` opcional — obrigatório apenas para atualização —, `foreignKey` opcional — para vincular registros de detalhe a um registro pai, como um contato a um parceiro — e `values`, mapa índice→valor correspondente à posição em `fields`). Não é necessário enviar valores para todos os campos declarados em `fields`. O retorno traz `status`, `transactionId` e `responseBody.result` (array de arrays com os valores gravados, na ordem de `fields`); na inclusão, o primeiro valor da linha normalmente é a chave gerada para o registro.

**Respostas:** 201 (cadastro efetuado com sucesso), 400, 500.

## Log de Alterações

### Histórico de Alterações (LOG de Tabelas)

`GET https://api.sankhya.com.br/logAlteracoesTabelas` — via `serviceName=GatewayServiceProviderSP.logAlteracoesTabelas`

Consulta o histórico de alterações (inclusão/edição/exclusão) de entidades específicas em um período. Requer que o Log de Alterações esteja habilitado no SankhyaOm: a partir da versão 4.35, via tela Configurações › Rotinas › Log de Alterações para API; em versões 4.34 ou anteriores, via parâmetro `LOGTABOPER` nas Preferências (cria triggers no banco — recomenda-se ativar fora do horário de operação por poder causar bloqueio temporário de tabelas). O parâmetro `LOGTABMAXAGE` define por quantos dias o log fica disponível (padrão 3 dias, máximo 7). Requisitos mínimos: SankhyaOm 4.25b188, 4.26b109 ou 4.27–4.34 (ou rotina equivalente na 4.35+); Oracle 11G+ ou SQL Server 2017+.

**Body params:** `dhAlter` (string, opcional, formato RFC3339 `YYYY-MM-DDTHH:MM:SS` — retorna logs com data de alteração maior ou igual a esse valor; se omitido, retorna todos os logs das entidades informadas); `size` (integer, tamanho de página); `page` (integer, página); `entidades` (array de objetos, obrigatório, ao menos um `{"nome": "NomeDaEntidade"}`).

**Resposta:** `registros[]`, cada um com `entidade`, `dtAlter`, `evento` (ex.: `CHANGE`), `pk[]` (`nomeColumnPk`, `valorPk`).

Alternativa: usar o parâmetro `modifiedSince` diretamente em uma requisição `loadRecords` para trazer apenas registros alterados a partir de uma data/hora, sem precisar do serviço de log dedicado.

**Respostas:** 201 (consulta efetuada com sucesso), 400, 500.

## Serviços Especialistas

Serviços de alto nível para o fluxo comercial (pedidos/notas), disponíveis no módulo `mgecom` (exigem parâmetro `mgeSession` na URL, com o ID obtido no login).

### Incluir Movimentos (pedidos, notas, etc)

`POST https://api.sankhya.com.br/IncluiMovimentos` — via `serviceName=CACSP.incluirNota` (URL: `.../gateway/v1/mgecom/service.sbr?serviceName=CACSP.incluirNota&outputType=json`)

Inclui um pedido/nota usando as entidades `CabecalhoNota` e `ItemNota`. Apenas um pedido/nota por requisição. Pré-requisitos: login realizado; produtos/serviços e empresas previamente cadastrados e ativos; TOP configurada como "Pedido de venda"; tipo de negociação cadastrado; parceiro cadastrado e ativo.

**Campos obrigatórios do cabeçalho:** `NUNOTA` (número único da nota — vazio para gerar automaticamente), `CODPARC`, `DTNEG`, `CODTIPOPER`, `CODTIPVENDA`, `CODVEND`, `CODEMP`, `TIPMOV`.
**Campos obrigatórios dos itens:** `CODPROD`, `QTDNEG`, `CODLOCALORIG`, `CODVOL`, `IGNOREDESCPROMOQTD` (boolean — quando `true`, mantém os valores enviados na API sem alteração por desconto promocional vigente). Se `INFORMARPRECO = true`, também são obrigatórios `VLRUNIT` e `PERCDESC` (preço/desconto já negociados); se `N`, o ERP usa a tabela de preços vigente.

**Retorno:** `responseBody.pk.NUNOTA` (chave da nota criada).

**Respostas:** 201 (inclusão realizada com sucesso), 400, 500.

### Incluir e Alterar Itens de Movimentos

`POST https://api.sankhya.com.br/IncAltItemMovimento` — via `serviceName=CACSP.incluirAlterarItemNota`

Permite incluir ou alterar itens de um pedido já existente (útil para pedidos parcialmente faturados). Requer que a TOP do pedido tenha as opções "Permitir Alteração após confirmar", "Permite alterar itens após faturar parcialmente" e "Gravar histórico de alterações do pedido" habilitadas. Apenas um item por requisição.

**Campos obrigatórios:** `CODPROD`, `QTDNEG`, `CODLOCALORIG`, `CODVOL`, `SEQUENCIA` (sequência do item — vazia para incluir, informada para alterar um item existente), `VLRUNIT`, `VLRTOT`, `VLRDESC`, `PERCDESC`.

**Retorno:** `responseBody.pk` com `NUNOTA` e `SEQUENCIA`.

**Respostas:** 201 (inclusão/alteração realizada com sucesso), 400, 500.

### Excluir Itens de Movimentos

`POST https://api.sankhya.com.br/ExcluiItemMovimento` — via `serviceName=CACSP.excluirItemNota`

Exclui um item de um pedido/nota (mesmos pré-requisitos de TOP do endpoint anterior). Apenas um item por requisição.

**Campos obrigatórios:** `NUNOTA`, `SEQUENCIA` (do item a excluir).

**Respostas:** 201 (exclusão realizada com sucesso), 400, 500.

### Cancelamento de Movimentos

`POST https://api.sankhya.com.br/CancelaMovimento` — via `serviceName=CACSP.cancelarNota`

Cancela uma nota/pedido confirmado. Uma vez cancelada, a nota não pode ser revertida (é necessário lançar novamente). O pedido deve estar confirmado; é obrigatório informar o número único da nota e a justificativa.

**Body params:** `nunota` (array, obrigatório — números únicos das notas); `justificativa` (string, obrigatório); `validarProcessosWmsEmAndamento` (boolean, opcional).

**Retorno:** `responseBody.resultadoCancelamento.totalNotasCanceladas`. A nota cancelada é registrada na tabela `TGFCAN` (entidade `NotaCancelada`).

**Respostas:** 201 (cancelamento realizado com sucesso), 400, 500.

### Faturamento de Movimentos

`POST https://api.sankhya.com.br/FaturaMovimento` — via `serviceName=SelecaoDocumentoSP.faturar`

Transforma um pedido de venda confirmado em nota fiscal (ou Ordem de Entrega). Requer pedido confirmado, TOP configurada para faturamento vindo de JSON e TOP de faturamento definida para a nota fiscal.

**Campo obrigatório:** `NUNOTA` (do pedido a faturar). O retorno traz o `NUNOTA` da nota fiscal gerada (chave interna, não o número da nota) — para obter os dados completos da nota gerada, consultar o serviço de pedidos/notas com esse `NUNOTA` (a ligação nota × pedido fica na tabela `TGFVAR`).

**Opções de `tipoFaturamento`:** `FaturamentoNormal` (fatura a nota com a quantidade total dos itens); faturamento por item e quantidade (informando `QTDFAT` por item e `faturarTodosItens: false`); `FaturamentoEstoque` (requer parâmetro `FATEST-RESERV` desligado no ERP); `FaturamentoEstoqueDeixandoPendente` (fatura apenas itens com estoque disponível, deixando os demais pendentes); `FaturamentoDireto`.

**Respostas:** 201 (faturamento realizado com sucesso), 400, 500.

### Consulta de Preços

`GET https://api.sankhya.com.br/PrecoProduto` — via `serviceName=ConsultaProdutosSP.consultaProdutos`

Consulta preços de produtos de forma paginada (carregamento incremental). Não é possível informar `codtab` ou `nutab` — o serviço retorna exclusivamente os preços já configurados na consulta de produtos, ignorando qualquer código de tabela enviado.

**Body params:** `filtros.criterio` (objeto com `resourceID` fixo, `PERCDESC`, `CODPROD`); `filtros.isPromocao`/`filtros.isLiquidacao` (boolean).

**Retorno:** `responseBody.produtos.produto` com dados do produto e preço (`Cadastro_CODPROD`, `Cadastro_DESCRPROD`, `Preço_1`, `PRECOBASE`, `CODVOL`, `DECQTD`, `DECVLR`, entre outros).

**Respostas:** 201 (cadastro efetuado com sucesso), 400, 500.

### Anexar Arquivos

`GET https://api.sankhya.com.br/AnexaArquivos`

Permite anexar documentos a registros de entidades que utilizam o componente padrão de anexos ("clipe") na interface do SankhyaOm. Não é compatível com entidades que não exibem esse ícone (ex.: Cabeçalho de Nota, Ordem de Serviço). Processo em duas etapas:

1. **Envio do arquivo:** `POST https://[URL_GATEWAY]/gateway/v1/mge/sessionUpload.mge` com query params `sessionkey` (formato `ANEXO_SISTEMA_{nomeEntidade}_{pkRegistro}`, ex.: `ANEXO_SISTEMA_ItemNota_2097_1` para a entidade `ItemNota` com PK composta `NUNOTA=2097`, `SEQUENCIA=1`), `fitem=S`, `salvar=S`, `useCache=N`; corpo `multipart/form-data` com o campo `arquivo` contendo o arquivo a enviar.
2. **Vincular o anexo ao registro:** via `serviceName=AnexoSistemaSP.salvar`, com `params`: `pkEntity` (chave primária da entidade, partes separadas por `_` se composta); `keySession` (mesma `sessionkey` da etapa 1); `nameEntity`; `description` (até 20 caracteres); `nameAttach` (nome do anexo, sugerido igual ao do arquivo enviado); demais parâmetros (`keyAttach`, `typeAcess`, `typeApres`, `nuAttach`, `fileSelect`, `oldFile`) mantidos conforme padrão.

**Respostas:** 201 (consulta efetuada com sucesso), 400, 500.

## Códigos de resposta

| Código | Significado |
|---|---|
| 201 | Operação efetuada com sucesso |
| 400 | Requisição inválida |
| 500 | Erro interno do servidor |