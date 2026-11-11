---
name: sankhya-dashboards
description: Guia do mecanismo nativo de Dashboards/Gadgets do core SankhyaW (produto "Dashboard Jiva") — entidades dinâmicas DashboardGadget, listeners de licenciamento/multiempresa, motor de resolução de widget (GadgetResolver), evolução de UI Flex → GWT, e a camada de API BIA v4. Use esta skill sempre que o usuário perguntar sobre dashboards, gadgets, indicadores, widgets analíticos, "Dashboard Jiva", ou pedir ajuda para criar/depurar um widget de dashboard no SankhyaW core — não confundir com dashboards do Add-on Studio (produto diferente, sem código neste checkout).
---

# Sankhya - Dashboards (core SankhyaW / Dashboard Jiva)

Esta skill documenta o mecanismo nativo de Dashboards do core do SankhyaW, verificado no código-fonte real. É anterior e tecnicamente distinto do Add-on Studio moderno — se o usuário estiver desenvolvendo um add-on novo com dashboard embutido via `metadados.xml`, use `sankhya-add-on` em vez desta.

## Quando usar

Acione esta skill quando o pedido envolver: entender como um dashboard/gadget é armazenado e licenciado no SankhyaW, depurar o `GadgetResolver` (motor que executa SQL dinâmico e aplica formatação condicional), questões de permissão de usuário para visualizar dashboards, ou a evolução da UI de dashboard (Flex legado vs. GWT atual).

## Fora de escopo

Não cobre dashboards embutidos em add-ons via `metadados.xml` do Add-on Studio (use `sankhya-add-on`), nem Relatórios Formatados/iReport (use `sankhya-relatorios-ireport`), ainda que um gadget possa referenciar um componente de relatório (`IReportComponentControlManager`).

## Referências disponíveis

- `references/arquitetura-dashboard.md` — entidades dinâmicas (`DashboardGadget`), listeners (`DashboardListener`/`GadgetListener`), o motor `GadgetResolver` (parsing de definição XML, SQL dinâmico via NativeSql/EasySQL, formatação condicional) e os helpers de dashboards pré-construídos por módulo (DRE, Fluxo de Caixa, OEE de Produção).
- `references/evolucao-de-ui.md` — como a interface de edição/apresentação evoluiu de Flex (`MGE-Core-VC-Flex/.../dashboard`) para GWT (`SankhyaGwt/.../dashboard`, `DashboardPlayer`), e os "Control Managers" por tipo de widget (gráfico, grid, pivot table, mapa, HTML5 embutido).
- `references/licenciamento-e-bia.md` — validação de licença do produto "Dashboard Jiva" (`DashboardUtil`), permissões de acesso por usuário (`UserDashboardAccessDto`), e a camada mais nova "BIA v4" (`DashboardDto`, `BiaDashboardEngine`) usada por clientes externos (ex. mobile).
- `references/formato-xml-do-gadget.md` — schema XML real do arquivo de definição do gadget (verificado em dashboards reais de clientes): `<prompt-parameters>`, `<level>`/drill-down (`on-click` vs. `on-click-launcher`), layout por `<container>`, query SQL embutida por componente (`<expression type="sql">`), metadados de coluna/máscara, e os dois mecanismos reais de formatação condicional (fórmula+template HTML vs. cor calculada no SQL).

## Como usar

1. Identifique a camada envolvida: dado/persistência e regra de negócio (`arquitetura-dashboard.md`), interface visual (`evolucao-de-ui.md`), ou licenciamento/API (`licenciamento-e-bia.md`).
2. Lembre o usuário que não existe tabela física óbvia nomeada "DSH"/"DASH" no dbscript — a persistência passa por entidade dinâmica Jape, então qualquer SQL direto contra o banco deve primeiro confirmar o nome físico real da tabela no ambiente do cliente (pode variar).
3. Se a dúvida envolver erro de licenciamento ("Dashboard Jiva"), aponte para `DashboardUtil.validarLicencaDashboardJiva()` como ponto de partida da investigação.
