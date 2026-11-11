# Command / Prompt: Documentar Guia de Produção (Claude Code)

Instruções para o Claude Code gerar ou atualizar o `guia_producao.md` de qualquer módulo/rotina do Sankhya, incluindo a seção **"Objetos necessários da rotina"** organizada por tipo de objeto.

---

## Como executar

Ao documentar a subida de produção para um módulo Sankhya, aplique a seguinte estrutura de catalogação no arquivo `docs/.../guia_producao.md`. 

Regras de numeração e links:
- Numeração estrita ABNT (NBR 6024): sem ponto após o último número (`## 1 ...`, `### 1.1 ...`, `#### 1.1.1 ...`).
- Todos os apontadores de arquivo devem usar links relativos Markdown compatíveis com Obsidian (`../../src/main/...`).

Estrutura das subseções de `## 1 Objetos necessários da rotina`:

### 1.1 Tabelas de Banco de Dados (DDL e Dicionário)
- Tabelas customizadas `AD_`: Nome, papel, link DDL e tabela de campos (Campo, Tipo Oracle, Nulo/PK, Descrição).
- Campos novos em tabelas nativas: Tabela nativa, Campo (`AD_...`), Tipo, Descrição.

### 1.2 Listeners / Eventos Programáveis
- Blocos de subseções por evento contendo: Nome do Evento em Sankhya com acrônimo da rotina (ex: `[FT] - ...`), Status/Ativo (🟢 Sim ou 🔴 Não), Classe Java com FQN completo (`br.com...`) ou Objeto SQL, Entidade Alvo, Tipo (Java / Banco), Momento (afterInsert/afterUpdate/beforeDelete), Descrição e Apontador relativo.

### 1.3 Ações Agendadas (Tasks Java)
- Tabela com: Nome da Tarefa, Classe Java (FQN), Frequência Sugerida (~5 min, ~30 min), Descrição e Apontador para a classe.

### 1.4 Triggers e Stored Procedures de Banco
- Tabela com: Nome da Procedure/Trigger, Tabela Alvo, Tipo (Stored Procedure / Trigger), Descrição da utilidade e Apontador para o `.sql`.

### 1.5 Regras de Negócio (Configurações → Avançado → Regras de Negócio)
- Regras de negócio nativas cadastradas na tela do Sankhya-W contendo: Nome da Regra, Status/Ativo (🟢 Sim, 🔴 Não, 🟡 Pendente), Ordem de Execução (com dependências de commit), Gatilho/TOP, Procedure/Objeto, Descrição e Apontadores relativos.

### 1.6 Botões de Ação (Ações de Usuário Java)
- Blocos por botão contendo: Nome do Botão, Status/Ativo (🟢 Sim ou 🔴 Não), Entidade/Tela, Classe Java com FQN completo (`AcaoBlocoJava`), Descrição e Apontador relativo.
```

---

## Diretrizes de Execução
1. Faça uma busca no código (`src/main/java` e `src/main/resources/sql`) para catalogar **todos** os objetos do módulo.
2. Cada apontador deve ser um link markdown relativo compatível com o **Obsidian Vault** (ex: `[NomeDoArquivo.java](../../src/main/java/caminho/para/Arquivo.java)` ou `[Doc.md](Doc.md)`). Não utilizar caminhos absolutos `file:///c:/...`.
3. Especifique tempos recomendados para Ações Agendadas e indique avisos para Listeners legados ou Regras ativas na TOP.
