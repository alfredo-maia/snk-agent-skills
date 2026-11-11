# Motor JasperReports no SankhyaW

Verificado em: `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/util/Report.java`, `sankhyaw/SankhyaUtil/src/com/sankhya/util/JasperReportsUtils.java`.

## 1. Carregamento e compilação

1. `Report` carrega os bytes do `.jrxml` via `JRXmlLoader.load(...)`.
2. Monta uma árvore de `ReportNode` (relatório raiz + subrelatórios), resolvendo subreports por `key` (ver seção Subrelatórios) e injetando parâmetros do tipo `SUB_REPORT_<nome>`.
3. Resolve parâmetros de sistema `SYSPARAM_...` (lidos de `TSIPAR`/ParametroSistema) antes de compilar.
4. `com.sankhya.util.JasperReportsUtils.compileReport(design, profile)` compila o `JasperDesign` em `JasperReport` usando **`JRJdtCompiler`** (compilador Eclipse JDT embutido — não depende de JDK externo para compilar expressões Java do relatório).
5. Injeta watermark condicional ("gerado por Sankhya.com.br" ou "gerado por Jiva.com.br", dependendo do ambiente) **a menos que** o relatório declare o parâmetro `NO_WATERMARK`.

A lib usada é `br.com.sankhya:jasperreports-1.1.0` (fork próprio Sankhya, visto em `dependencies.gradle` de ~20 módulos como MGE-Core-VC, MGE-Servico, MGECom-Model, MGEFin-Model, MGEWms-Model, SankhyaUtil, DWF) — não a lib oficial `net.sf.jasperreports`. Isso explica o DTD antigo (`jasperreport.dtd`) nos `.jrxml` do repo.

## 2. Datasources — três formas de alimentar o relatório

`Report.buildJasperPrint(...)` decide entre:

1. **Conexão JDBC direta** — `JasperFillManager.fillReport(report, params, Connection)`. A query do próprio `.jrxml` (tag `<queryString>`) roda diretamente contra o banco. É o caminho mais simples e o mais comum para relatórios novos.
2. **`JRDataSource` customizado em Java** — usado quando os dados já estão processados em memória (listas de VOs), evitando reconsultar o banco. Exemplos reais: `KardexDataSource` (`MGE-Modelcore/.../kardex/`), `ChequeDataSource` (`MGEFin-Model/.../utils/`). Implementam a interface `net.sf.jasperreports.engine.JRDataSource`.
3. **Datasource XML** — via propriedades customizadas no `.jrxml` (`br.com.sankhya.datasource.xml.query` ou `br.com.sankhya.datasource.xml.file`): executa uma query que retorna um CLOB XML e usa `JRXmlDataSource` para iterar sobre ele.

Escolha 1 quando a query é simples e direta; escolha 2 quando a lógica de montagem dos dados já existe em Java (reuso) ou é complexa demais para uma query só; escolha 3 é um caso raro, hoje em dia preferir 1 ou 2.

## 3. Exportação

`Report.exportReport(...)` usa `JasperExportManager` e exporters específicos:
- PDF — `JasperExportManager`
- XLS — `JExcelApiExporter`
- XLSX — `JRXlsxExporter`
- DOCX — `JRDocxExporter`
- `.jrprint` (JasperPrint serializado) — usado para impressão direta / virtualização de relatórios grandes via `JRSwapFileVirtualizer` (evita estourar memória com relatórios de muitas páginas).

## 4. Grids dinâmicos sem `.jrxml` próprio

Para exportação simples de um grid de tela (sem design de relatório dedicado), existe `sankhyaw/NewTableEngine/src/.../pdf/GridPDFBuilder.java`, que usa um `.jrxml` genérico (`dyn-grid-pdf.jrxml`) — útil como referência, mas não é o caminho para relatórios de negócio customizados.
