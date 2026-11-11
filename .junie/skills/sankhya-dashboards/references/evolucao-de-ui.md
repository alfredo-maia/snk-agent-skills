# Evolução da UI de Dashboard: Flex → GWT

## 1. UI legada Flex (Flash) — editor visual clássico

Pasta: `sankhyaw/MGE-Core-VC-Flex/src/br/com/sankhya/core/dashboard/` (~30+ arquivos `.mxml`/`.as`).

Destaques:
- `DashboardEditor.mxml` — editor WYSIWYG principal do dashboard.
- `GadgetEditor.mxml` / `GadgetEditorAntigo.mxml`, `GadgetControl.mxml`, `GadgetControlEditor*.mxml` — editor de widget individual.
- **Control Managers por tipo de widget** (cada um implementa a lógica de um tipo de gráfico/componente):
  - `ChartControlManager.as` — gráficos genéricos.
  - `GridControlManager.as` — grids/tabelas.
  - `PivotTableControlManager.as` — tabela dinâmica.
  - `GeochartControlManager.as` / `GeomapControlManager.as` — mapas geográficos.
  - `SimpleValueControlManager.as` — indicador numérico simples (KPI).
  - `Html5ComponentControlManager.as` — componente HTML5 embutido dentro do gadget.
  - `IReportComponentControlManager.as` — embute um componente de Relatório Formatado dentro do dashboard (ponte com `sankhya-relatorios-ireport`).
- `DBDashboardEditor.as` / `DBGadgetEditor.as` / `DBGadgetEditorAntigo.as` — camada de acesso a dados do editor (grava/lê a definição do dashboard).
- Recursos de drill-down e formatação: `CalculatedFieldsEditor.mxml`, `FormatAggregates.mxml`, `FormatEditor.mxml`, `LegendConfigPanel.mxml`, `LevelArgContent.mxml`/`LevelDescriptionContent.mxml`.
- `AbaDashboardPlayer.mxml` (em cadastro de usuário) — aba de permissão de usuário para "tocar" dashboards.

## 2. UI moderna GWT/HTML5 (substituiu o Flex)

Pasta: `sankhyaw/SankhyaGwt/src/br/com/sankhyagwt/user/client/ui/dashboard/`:
- `DashboardView.java`, `DynaGadget.java`, `GadgetLoader.java`, `IGadget.java`, `PromptParam.java`.
- Subpasta `component/`: `GadgetChartBase.java`, `GadgetAgGrid.java`, `GadgetBubbleChart.java`, `GadgetFunnelChart.java`, `GadgetGaugeChart.java`, `GadgetGeochart.java`, `GadgetGeomap.java`, `CicloOperacionalChart.java`, `DashWindow.java`, `DataGridFooter.java`, `ActionButtonMenuBuilder.java`, `CustomCellRenderer.java` — sucessores diretos dos Control Managers Flex, agora em GWT.

E o "player" que efetivamente roda o dashboard no navegador:
- `sankhyaw/MGE-Core-VC/src/br/com/sankhya/mge/core/gwt/client/DashboardPlayerEntryPoint.java`
- `sankhyaw/MGE-Core-VC/src/br/com/sankhya/mge/core/gwt/DashboardPlayer.gwt.xml`
- `sankhyaw/MGE-Core-VC/src/br/com/sankhya/mge/core/utils/ScriptEmbeddedDashboardJivaV2*.java` — scripts de embed do "Dashboard Jiva" (white-label de BI incorporado ao core via licença).

## 3. Implicação prática

Se o cliente relatar um bug visual em dashboard, primeiro identifique se o ambiente ainda usa o player Flex (legado, dependente de plugin Flash — já descontinuado pela Adobe) ou o player GWT (atual). O código-fonte de ambos ainda coexiste no repo, mas o caminho de desenvolvimento ativo é GWT.

Não há componente de dashboard em `sankhya-js/` (AngularJS) — esse diretório é outro contexto (voltado a telas HTML5/SankhyaJS modernas, não ao player de dashboard legado).
