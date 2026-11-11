---
name: sankhya-relatorios-ireport
description: Guia para criar, cadastrar, depurar e executar Relatórios Formatados (iReport/JasperReports) no SankhyaW — motor de compilação/preenchimento (Report.java), datasources (JDBC direto, JRDataSource customizado, XML), subrelatórios, agendamento e envio por e-mail. Use esta skill sempre que o usuário pedir ajuda com arquivos .jrxml, "relatório formatado", iReport, JasperReports, impressão de nota/romaneio/boleto, ou perguntar por que um relatório não compila, não encontra dados ou não aparece vinculado a uma tela — mesmo sem usar o termo "iReport" explicitamente.
---

# Sankhya - Relatórios Formatados (iReport / JasperReports)

Esta skill reúne o que foi verificado no código-fonte real do SankhyaW sobre o mecanismo de Relatórios Formatados: um motor baseado em JasperReports (fork próprio da Sankhya, `br.com.sankhya:jasperreports-1.1.0`, não a lib oficial do Maven Central), com arquivos `.jrxml` originalmente desenhados no iReport.

## Quando usar

Acione esta skill quando o pedido envolver: criar/editar um `.jrxml`, entender por que um relatório não compila ou não encontra o datasource, vincular um relatório formatado a uma tela, configurar subrelatórios, agendar envio de relatório por e-mail, ou exportar relatório em PDF/XLS/DOCX.

## Fora de escopo

Não cobre Dashboards/Gadgets (widgets analíticos — use `sankhya-dashboards`) nem grids dinâmicos simples exportados em PDF sem `.jrxml` próprio (esses usam `GridPDFBuilder`, mencionado apenas como contexto em `references/motor-jasper.md`).

## Referências disponíveis

- `references/motor-jasper.md` — como o `.jrxml` é carregado, compilado (`JRJdtCompiler`) e preenchido (`JasperFillManager`); os três tipos de datasource (JDBC direto, `JRDataSource` customizado em Java, datasource XML); exportação (PDF/XLS/XLSX/DOCX) e marca d'água condicional por ambiente.
- `references/cadastro-e-execucao.md` — como o relatório é cadastrado como entidade dinâmica Jape (`Relatorio`, `ArquivoRelatorio`), vinculado a uma tela (`IDTELA`) via `VisualizadorRelatoriosSPBean`, e como funciona o agendamento/envio por e-mail (`AgendamentoRelatorioFormatado`, `DestinatarioRelatorioFormatado`).
- `references/criando-jrxml.md` — estrutura mínima de um `.jrxml` (bandas, `<field>`, `<parameter>`, `<queryString>`), macros Sankhya (`$P{...}`), como ligar subrelatórios e como declarar parâmetros de busca/lookup usados no prompt de execução.

## Como usar

1. Identifique se a dúvida é sobre o **motor** (compilação, datasource, exportação — `motor-jasper.md`), sobre **cadastro/vínculo com tela** (`cadastro-e-execucao.md`), ou sobre **como escrever o `.jrxml`** (`criando-jrxml.md`).
2. Ao propor um novo relatório, sempre pergunte (ou verifique no projeto) qual datasource é mais adequado: query SQL direta no próprio `.jrxml` (mais simples, roda contra o banco) vs. `JRDataSource` customizado em Java (quando os dados já existem como VOs em memória, como em `KardexDataSource`/`ChequeDataSource`).
3. Lembre o usuário que a watermark "gerado por Sankhya.com.br" é automática a menos que o relatório declare o parâmetro `NO_WATERMARK`.
