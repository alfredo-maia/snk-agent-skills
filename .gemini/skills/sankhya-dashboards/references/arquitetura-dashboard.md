# Arquitetura de dados e regra de negócio do Dashboard

Verificado em: `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/`.

## 1. Entidades dinâmicas

Nomes lógicos centralizados em `util/DynamicEntityNames.java`:
- `DASHBOARD_GADGET = "DashboardGadget"` — entidade do widget individual.
- `DASHBOARD_FLOW = "DashBoardFlow"` — usada pelo workflow/BPM, **não** é o dashboard analítico (não confundir).

Não há tabela física com nome "DSH"/"DASH" visível no dbscript deste checkout — a persistência cai em armazenamento genérico/dinâmico do Jape/DWF, resolvido em runtime via `EntityFacadeFactory.getCoreFacade()`/`getDWFFacade()`.

## 2. Listeners de regra de negócio

- `dwfdata/listeners/tsi/DashboardListener.java` — `beforeInsert`: valida licença via `DashboardUtil.getInstance().validarLicencaDashboardJiva()`, seta `CODUSUINC`, aplica regras de personalização/instância multiempresa via `PersonalizationManagementHelper`.
- `dwfdata/listeners/tsi/GadgetListener.java` — listener irmão para os widgets/gadgets individuais.

Ou seja: qualquer criação/edição de dashboard passa primeiro pela validação de licença do produto "Dashboard Jiva" — um erro de "sem licença" nesse fluxo começa a investigação em `DashboardUtil`.

## 3. Motor de resolução: GadgetResolver

`facades/GadgetResolver.java` é o "motor" que serve dados para os widgets:
1. Lê a definição XML do gadget (via JDOM `Document`/`Element`).
2. Executa SQL dinâmico contra o banco (`NativeSql`/`EasySQL`).
3. Aplica formatação condicional usando as classes do pacote `br.com.sankhya.modelcore.dashboard`: `ConditionalFormatterRule`, `RangeRule`, `RelationalRule`, `CustomRule`, `EmptyRule`.
4. Gera a saída — inclusive exportação para Excel via `GridXLSUtils`/`GridXLSStructureFromDashImp`.

Se o problema reportado é "o gadget mostra dado errado" ou "a formatação condicional não aplica", o ponto de investigação é este arquivo.

## 4. Dashboards pré-construídos por módulo (não genéricos)

No mesmo pacote `br.com.sankhya.modelcore.dashboard` existem helpers de dashboards fixos, específicos de módulo:
- `DREHelper`, `FluxoDeCaixaHelper`, `ImpostosRetidosHelper`, `RazaoParceiroHelper`, `ConferenciaLivroFiscalHelper` — dashboards contábeis/financeiros embutidos no core.
- Módulo de Produção tem dashboard próprio de OEE: `DashboardOEEHelper.java`, `DashboardOEEUtils.java`, `IndicadoresGeraisOEEHelper.java` (`sankhyaw/MGE-Producao-Model`).

Esses não passam pelo `GadgetResolver` genérico — são telas/relatórios de indicadores específicos, codificados diretamente para o domínio do módulo.

## 5. Distribuição entre tenants

`snkstore/SSDashboardExporter.java` exporta/empacota dashboards para a "Sankhya Store", permitindo distribuir templates de dashboard entre tenants/clientes.
