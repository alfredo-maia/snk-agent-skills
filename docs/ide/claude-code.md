# Claude Code — passo a passo

O **Claude Code** é o agente de programação da Anthropic. É o formato **original** deste repositório: a pasta `.claude/` é a fonte de tudo.

## 1. Instalar

No PowerShell:

```powershell
irm https://claude.ai/install.ps1 | iex
claude --version
```

Ou instale a extensão **Claude Code** no VS Code / Cursor, ou o plugin **Claude Code** no IntelliJ.

## 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills claude
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto claude` (ver [README](../../README.md#início-rápido)).

Isso cria no projeto:

```
meu-projeto/.claude/
├── CLAUDE.md     regras: toda tarefa Sankhya vai para o agente sankhya-agent
├── agents/       sankhya-agent, guia-producao-doc
├── commands/     /guia-producao-doc
└── skills/       as skills
```

## 3. Abrir

```powershell
cd C:\caminho\do\meu-projeto
claude
```

Na primeira vez, faça login com sua conta Claude.

## 4. Conferir e testar

- `/agents` → deve listar `sankhya-agent` e `guia-producao-doc`.
- `/guia-producao-doc` → comando de guia de produção.
- Peça qualquer tarefa Sankhya: o Claude aciona o `sankhya-agent` automaticamente, que carrega a skill certa.

## 5. Commit

Faça commit de `.claude/` no projeto, **exceto** `.claude/settings.local.json` (configuração pessoal — adicione ao `.gitignore`).
