# Cadastro, vínculo com tela e agendamento

Verificado em: `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/util/DynamicEntityNames.java`, `.../facades/VisualizadorRelatoriosSPBean.java`, `.../util/AgendamentoRelatorioHelper.java`, `.../platform/services/RelatorioFormatadoService.java`.

## 1. Entidades dinâmicas do cadastro

O relatório formatado não é uma tabela física óbvia no código — é uma **entidade dinâmica Jape** (acesso via `DynamicEntityNames`/EntityFacade, não SQL direto). As entidades envolvidas:

- `RELATORIO` ("Relatorio") — o cadastro do relatório em si, vinculado por `IDTELA` (tela do Sankhya-W) e `NUINSTANCIA`/`TDDINS` (instância do dicionário de dados).
- `ARQUIVO_RELATORIO` ("ArquivoRelatorio") — os bytes do `.jrxml`, indexados por `NURFE`.
- `AGENDAMENTO_RELATORIO_FORMATADO` — configuração de agendamento (periodicidade de disparo).
- `DESTINATARIO_RELATORIO_FORMATADO` — lista de destinatários de e-mail do agendamento.
- `FORMATADOR_RELATORIO`, `LOG_RELATORIO` — formatação adicional e histórico de execução.

Os nomes físicos de tabela (provavelmente prefixo `TSI*`) não aparecem no código Java pesquisado nem no dbscript deste checkout — o acesso é sempre via Jape/EntityFacade. Se precisar do DDL exato, procure em um checkout que inclua o dbscript completo ou pergunte ao DBA Sankhya.

## 2. Classe central: VisualizadorRelatoriosSPBean

`VisualizadorRelatoriosSPBean` é o EJB/facade que:
- Faz CRUD do cadastro de relatório (`Relatorio`/`ArquivoRelatorio`).
- Localiza o(s) relatório(s) vinculados a uma tela específica (`IDTELA`) quando o usuário clica no botão "Relatório Formatado".
- Monta os parâmetros de execução, incluindo campos de busca/lookup detectados via propriedades do `.jrxml` (`NOMETABELA`/`NOMECAMPO`/`EXPRESSAO`) — esses alimentam o prompt de parâmetros exibido ao usuário antes de gerar o relatório.
- Dispara `Report.fill(...)` (o motor descrito em `motor-jasper.md`) para gerar o `JasperPrint`.

## 3. Como o código cliente real dispara o relatório (confirmado em produção)

**Importante**: o código de um Botão de Ação (`AcaoRotinaJava`) em produção **não chama `Report.java`/`JasperFillManager` diretamente** — ele usa a camada de serviço de plataforma:

```java
PlatformService reportService = PlatformServiceFactory.getInstance().lookupService("@core:report.service");
reportService.set("nurfe", BigDecimal.valueOf(paramImpressao)); // Nro. único do relatório cadastrado
reportService.set("printer.name", "Imprimir");
reportService.set("codemp", BigDecimal.valueOf(1));

Map<String,Object> parameters = new HashMap<>();
parameters.put("PK_CODPROD", linha.getCampo("CODPROD"));
parameters.put("P_QUANT_ETIQ", ctx.getParam("P_QUANT_ETIQ"));
reportService.set("report.params", parameters);
reportService.execute();
```

Argumentos obrigatórios do serviço `@core:report.service`: `codemp` (BigDecimal), `nurfe` (BigDecimal — número único do relatório cadastrado, ver seção 1), `report.params` (`Map<String,Object>`), `printer.name` (String). As chaves do `Map` precisam bater **exatamente** com os nomes dos `$P{...}` declarados no `.jrxml` (ver `criando-jrxml.md`).

Esse padrão aparece replicado quase idêntico entre vários clientes diferentes (`ImpressaoRelatorio`, `ImpressaoRelatorioAGM`, `ImpressaoDocumento2`, `EnviarRelatorio`) — é o caminho canônico para disparar um relatório formatado a partir de um botão de tela. `Report.java`/`JasperFillManager` é implementação interna do serviço de plataforma, não algo que código de cliente deva chamar diretamente.

## 4. Datasources customizados vinculados a módulo de negócio

Alguns relatórios de negócio (kardex, cheque) usam `JRDataSource` customizado em vez de query direta — ver `KardexDataSource`/`ChequeDataSource` citados em `motor-jasper.md`. Ao criar um relatório para um módulo com lógica de montagem de dados já existente em Java, prefira implementar um `JRDataSource` próprio a duplicar a lógica numa query SQL complexa dentro do `.jrxml`.

## 5. Listener de dicionário

`ArquivoRelatorioListener` (`modelcore/dwfdata/listeners/tsi/`) é o listener de dicionário de dados sobre a entidade `ArquivoRelatorio` — relevante se for necessário interceptar o momento de upload/alteração do arquivo `.jrxml` cadastrado.

## 6. UI de execução (legada)

`VisualizadorRelatoriosBase.mxml` (`MGE-Core-VC-Flex/.../visualizadorrelatorios/`) é a tela cliente Flex do "Visualizador de Relatórios" — contexto útil se o problema reportado for na interface de seleção/parâmetros, não no motor de geração.
