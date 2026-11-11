---
name: sankhya-add-on
description: Guia para desenvolvimento de add-ons Sankhya usando o Add-on Studio (ambiente moderno baseado em Java/Gradle que substitui o antigo DWF). Use esta skill sempre que o usuário pedir ajuda para criar, configurar, estruturar ou depurar um add-on Sankhya, implementar dicionário de dados, hooks de regra de negócio (ActionButton, BusinessRule, Listener, Callback), jobs agendados, camada de serviços (SDK Sankhya) ou migrar um add-on legado do DWF.
---

# Sankhya Add-on Studio

## O que é

O Add-on Studio é o ambiente atual da Sankhya para desenvolver extensões (add-ons) do ERP em Java, substituindo o antigo modelo DWF. Um add-on roda dentro de um container (WildFly, via Docker) integrado ao ERP e é construído/gerenciado com Gradle. Ele combina duas camadas: metadados declarativos (dicionário de dados, telas, menus) e código Java (hooks de regra de negócio e, opcionalmente, uma camada de serviços mais moderna chamada SDK Sankhya).

## ⚠️ Nota importante sobre este repositório (Agent_Sankhya)

Um levantamento da stack confirmou que **o código presente em `sankhyaw/` neste repositório é o core legado do SankhyaW/SankhyaOm (DWF, JAPE, DAO, MGE-\*) — não um projeto gerado pelo Add-on Studio**. Não existe nenhum arquivo `metadados.xml` (marca do Add-on Studio) neste checkout; o que existe é `sankhyaw/DWF` (framework legado, já com `build.gradle` próprio) e `sankhyaw/JBossAddOns` (empacotamento via ANT puro, sem Gradle).

Isso significa: se a tarefa envolve código **deste repositório** (botões de ação, listeners, regras, callbacks, relatórios, dashboards, objetos de banco), a skill certa quase sempre é uma das legadas — `sankhya-backend`, `sankhya-relatorios-ireport`, `sankhya-dashboards`, `sankhya-objetos-banco` ou `sankhya-data-dictionary` — não esta. Use `sankhya-add-on` apenas quando o usuário estiver de fato criando um **projeto novo de Add-on Studio** (com `metadados.xml`, estrutura Gradle moderna, SDK Sankhya), tipicamente em um repositório separado deste.

## Quando usar cada referência

- **`references/ambiente-e-deploy.md`** — configurar o ambiente local (Docker/WildFly), pré-requisitos, Gradle e como fazer deploy/testar o add-on localmente.
- **`references/estrutura-do-projeto.md`** — como organizar pastas, pacotes e arquivos de um projeto de add-on.
- **`references/dicionario-de-dados-metadados.md`** — como declarar tabelas, campos, telas dinâmicas (DynamicForm), tabela hierárquica, filtros, menus e dashboards embutidos via `metadados.xml` e Auto DDL.
- **`references/hooks-de-regras-de-negocio.md`** — quando e como usar `@ActionButton`, `@BusinessRule`, `@Listener` e `@Callback` para customizar comportamento do ERP.
- **`references/jobs-agendados.md`** — como criar rotinas agendadas (`@Job`).
- **`references/sdk-sankhya-camada-de-servicos.md`** — camada de serviços moderna (Service/Controller, injeção de dependência, transações, ORM/mapeamento relacional, Repository, Bean Validation).
- **`references/endpoint-http-customizado-webhook.md`** — como registrar um servlet HTTP customizado (ex.: receptor de webhook de sistema externo) dentro do módulo `vc` do add-on, sem exigir sessão/login do Sankhya-W, com validação própria (HMAC). Explica o mecanismo real de autenticação por `filter-mapping` do `web.xml` do `vc` e confirma que o `gradlew` não sobrescreve esse arquivo.
- **`references/boas-praticas-e-anti-padroes.md`** — recomendações transversais e erros comuns a evitar.
- **`references/migracao-de-dwf-legado.md`** — como migrar um add-on antigo baseado em DWF para o Add-on Studio.

## Fluxo típico de trabalho

Um add-on novo geralmente segue esta sequência: configurar o ambiente e o projeto Gradle, definir a estrutura de pastas, modelar o dicionário de dados (tabelas/telas necessárias), implementar a lógica de negócio via hooks ou via camada de serviços do SDK, agendar jobs se necessário, testar localmente com deploy no container, e por fim aplicar as boas práticas antes de publicar. Se o ponto de partida for um add-on DWF existente, o fluxo começa pela referência de migração.

## Fora de escopo

Esta skill cobre especificamente o **Add-on Studio** e a camada moderna **SDK Sankhya**. Não cobre o track legado da "Plataforma de Personalizações" — use a skill correta para cada caso:

- **Botões de Ação, Regras, Callbacks, Listeners/Eventos, Jape/JapeWrapper** (DWF puro) → `sankhya-backend`
- **Relatórios Formatados / iReport / JasperReports** → `sankhya-relatorios-ireport`
- **Dashboards / Gadgets do core (Dashboard Jiva)** → `sankhya-dashboards`
- **Objetos de banco (DDL, triggers, procedures em Oracle/SQL Server via dbscript)** → `sankhya-objetos-banco`
- **Dicionário de Dados genérico (TDDTAB/TDDCAM/etc.) fora do contexto de add-on** → `sankhya-data-dictionary`
- **SankhyaJS/HTML5 (AngularJS legado)** → ainda sem skill dedicada neste repositório.