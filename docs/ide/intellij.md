# IntelliJ IDEA — passo a passo

No IntelliJ há dois caminhos. Escolha um:

| Caminho | Quando usar |
|---|---|
| **A. Junie** (agente da JetBrains) | Você tem assinatura JetBrains AI e quer o agente nativo da IDE |
| **B. Outro agente dentro do IntelliJ** (Claude Code, Codex, Gemini CLI) | Você já usa uma dessas ferramentas e só quer trabalhar no IntelliJ |

---

## A. Junie

### 1. Instalar o Junie

1. **Settings → Plugins → Marketplace**, pesquise **Junie** e instale (publicado pela JetBrains).
2. Reinicie a IDE e faça login com sua conta JetBrains (requer licença JetBrains AI).

### 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills intellij
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto intellij` (ver [README](../../README.md#início-rápido)).

Isso cria no projeto:

```
meu-projeto/
└── .junie/
    ├── AGENTS.md     regras: toda tarefa Sankhya começa pelo sankhya-agent
    └── skills/       as 11 skills
```

### 3. Conferir o arquivo de diretrizes

Abra **Settings → Tools → Junie → Project Settings** e veja o campo **Guidelines path**:

- se estiver vazio ou apontando para `.junie/AGENTS.md`, está pronto;
- se a sua versão usar `.junie/guidelines.md` como padrão, preencha o campo com `.junie/AGENTS.md`.

### 4. Testar

Abra o painel do Junie (ícone na barra lateral direita) e peça:

> Crie uma ação agendada Sankhya que rode a cada 30 minutos e reprocesse os pedidos pendentes.

O Junie deve ler `sankhya-agent` e depois `sankhya-backend`.

### 5. Commit

Faça commit da pasta `.junie/` no repositório do projeto.

---

## B. Claude Code, Codex ou Gemini CLI dentro do IntelliJ

Esses agentes funcionam no IntelliJ pelo **terminal integrado** (`Alt+F12`) ou, nas versões recentes, pelo painel de agentes do **JetBrains AI Assistant**, que integra agentes de terceiros como Claude e Codex.

1. Instale no projeto os arquivos da ferramenta escolhida:
   ```powershell
   npx github:Social-Distribuidora/snk-agent-skills claude # Claude Code
   npx github:Social-Distribuidora/snk-agent-skills codex  # Codex
   npx github:Social-Distribuidora/snk-agent-skills gemini # Gemini CLI
   ```
2. Siga o guia da ferramenta: [Claude Code](claude-code.md) · [Codex](codex.md) · [Gemini CLI](gemini-cli.md).
3. Abra o terminal do IntelliJ **na raiz do projeto** e rode `claude`, `codex` ou `gemini`.

Dica: para o Claude Code existe o plugin **Claude Code** no Marketplace do IntelliJ, que mostra os diffs no editor da IDE.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| Junie ignora as regras | Confira o *Guidelines path* (passo A.3) e se o projeto aberto é a raiz onde está a pasta `.junie/`. |
| Junie não encontra as skills | Confirme `.junie/skills/<skill>/SKILL.md`. Atualize o plugin Junie — skills exigem versão recente. |
