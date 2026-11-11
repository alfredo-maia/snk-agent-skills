---
name: guia-producao-doc
description: Documenta guias de produção para rotinas e módulos do Sankhya-W/Oracle, organizando a seção "Objetos necessários da rotina" segmentada por tipo (Tabelas/DDL, Listeners Java/Banco, Ações Agendadas, Triggers/Procedures, Regras de Negócio e Botões de Ação) com apontadores de arquivo e especificações detalhadas. Use esta skill sempre que o usuário pedir para documentar uma subida de produção, gerar/atualizar um guia de produção, listar os objetos necessários de uma rotina, ou preparar material de release/deploy de um módulo Sankhya — mesmo que ele não use o termo "guia de produção" explicitamente.
---

# Skill: Documentador de Guia de Produção (Sankhya / Oracle)

Esta skill instrui o agente como analisar uma rotina/módulo e gerar ou atualizar o documento `guia_producao.md` contendo a seção obrigatória **"Objetos necessários da rotina"**.

## Quando usar

Acione esta skill quando o pedido envolver: documentar a subida de produção de uma rotina/módulo, criar ou atualizar `guia_producao.md`, levantar todos os objetos (tabelas, listeners, jobs, procedures, regras, botões) que uma funcionalidade depende, ou preparar checklist de release para o time de deploy.

## Fora de escopo

Esta skill não escreve nem revisa o código-fonte em si (para isso, use `revisao-fonte-snk`), nem explica como implementar hooks/Jape (`sankhya-backend`) — ela cataloga e documenta os objetos já existentes, apontando para onde estão.

---

## 1. Estrutura Obrigatória da Seção "Objetos necessários da rotina"

Ao documentar a subida de produção de qualquer rotina, insira a seção `## 1. Objetos necessários da rotina` no topo do guia (após o cabeçalho/metadados), dividida nas 6 subseções abaixo:

### 1.1 Tabelas de Banco de Dados (DDL e Dicionário)
* **Tabelas Novas/Customizadas (`AD_`):**
  * Descrever o papel da tabela no módulo.
  * Fornecer o apontador (link markdown `file:///...`) para o arquivo `.sql` ou documentação de DDL.
  * Tabela em Markdown listando: `Campo`, `Tipo Oracle` (ex: `NUMBER`, `VARCHAR2`, `DATE`, `CLOB`), Nulo/PK, e `Descrição / Domínio`.
* **Campos Adicionais em Tabelas Nativas:**
  * Tabela em Markdown listando: `Tabela Nativa`, `Campo Novo` (`AD_...`), `Tipo`, `Descrição / Utilidade`.

### 1.2 Listeners / Eventos Programáveis
* Catalogar todos os listeners Java e procedures de eventos de banco.
* Tabela em Markdown contendo:
  * `Nome do Evento (Sankhya)` (usando o acrônimo/prefixo da rotina, ex: `[FT] - Gatilho Fila Faturamento`)
  * `Classe Java (FQN) / Objeto SQL` (nome completo da classe iniciando em `br.com...` ou nome da procedure)
  * `Entidade / Tabela Alvo` (ex: `AD_TGSFFT`, `CabecalhoNota`/`TGFCAB`)
  * `Tipo` (**Java** ou **Procedure / Banco**)
  * `Momento / Disparo` (ex: `afterInsert`, `beforeDelete`, `afterUpdate`)
  * `Descrição / Utilidade`
  * `Apontador` (link relativo `../../src/main/...` para o fonte `.java` ou `.sql`)
* Indicar explicitamente avisos (`⚠️`) se algum evento legado deve permanecer desativado.

### 1.3 Ações Agendadas (Tasks Java)
* Catalogar tarefas de background que implementam `ScheduledAction`.
* Tabela em Markdown contendo:
  * `Nome da Tarefa` (no Sankhya)
  * `Classe Java` (FQN)
  * `Frequência Sugerida` (ex: ~5 min, ~30 min, Disparo Assíncrono)
  * `Descrição / Utilidade`
  * `Apontador` (link `file:///...` para o `.java`)

### 1.4 Triggers e Stored Procedures de Banco
* Catalogar procedimentos, funções e triggers Oracle.
* Tabela em Markdown contendo:
  * `Nome do Objeto SQL`
  * `Tabela Alvo / Contexto`
  * `Tipo` (**Stored Procedure**, **Trigger**, **Function**)
  * `Descrição / Utilidade` (ex: realocação de empresa em TX autônoma, validação fiscal)
  * `Apontador` (link `file:///...` para o fonte `.sql` em `resources/sql`)

### 1.5 Regras de Negócio
* Catalogar orquestrações de regras no ERP (regras de TOP, validações de lote, máquina de estados).
* Tabela em Markdown contendo:
  * `Regra de Negócio`
  * `Gatilho / Momento`
  * `Parâmetros / Dependências`
  * `Descrição / Finalidade`
  * `Apontadores / Classes`

### 1.6 Botões de Ação (Ações de Usuário Java)
* Catalogar ações que implementam `AcaoBlocoJava`.
* Tabela em Markdown contendo:
  * `Nome do Botão / Ação`
  * `Entidade / Tela`
  * `Classe Java`
  * `Descrição / Utilidade`
  * `Apontador` (link `file:///...`)


---

### 2. Regras de Apontadores e Links

* **Ambiente Obsidian Vault:** Os guias de produção ficam salvos na pasta `docs/` do repositório, que é um vault do Obsidian.
* **Formatos de Apontador:**
  * Para arquivos de código Java/SQL/XML/Properties: usar links relativos a partir da pasta do documento, por exemplo `[NomeDoArquivo.java](../../src/main/java/caminho/para/NomeDoArquivo.java)`.
  * Para documentos Markdown internos: usar links de markdown relativos `[OutroDoc.md](OutroDoc.md#secao)` ou wikilinks Obsidian `[[OutroDoc#secao|Título]]`.
  * **NUNCA** utilizar caminhos absolutos `file:///c:/...` nos documentos do vault.

---

## 3. Passo a Passo de Execução pelo Agente

1. **Varredura no Repositório:**
   * Inspecionar `src/main/java` procurando por `AcaoBlocoJava`, `EventListener`, `ScheduledAction` e classes de processo.
   * Inspecionar `src/main/resources/sql` para listar todas as Stored Procedures e Triggers.
   * Inspecionar a documentação existente ou arquivos DDL para extrair a lista de tabelas `AD_` e campos estendidos em tabelas nativas.
2. **Catalogação e Validação:**
   * Garantir que nenhum objeto ficou de fora.
   * Verificar se todos os links usam caminhos relativos navegáveis no Obsidian Vault (ex: `../../src/main/...`).
3. **Escrita no `guia_producao.md`:**
   * Escrever a seção `## 1. Objetos necessários da rotina` mantendo o padrão visual, clareza técnica e navegabilidade no Obsidian.

