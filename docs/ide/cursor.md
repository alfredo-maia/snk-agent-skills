# Cursor — passo a passo

O **Cursor** é um editor baseado em VS Code com agente de IA integrado. Neste repositório ele recebe:

| Arquivo | Para quê |
|---|---|
| `.cursor/rules/sankhya-orquestracao.mdc` | Regra **sempre ativa**: toda tarefa Sankhya passa pelo `sankhya-agent` |
| `.cursor/skills/` | As 11 skills |
| `.cursor/agents/` | Subagentes `sankhya-agent` e `guia-producao-doc` |
| `.cursor/commands/` | Comando `/guia-producao-doc` |

## 1. Instalar o Cursor

Baixe em <https://cursor.com>, instale e faça login.

## 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills cursor
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto cursor` (ver [README](../../README.md#início-rápido)).

## 3. Abrir o projeto

**File → Open Folder** → pasta raiz do projeto.

## 4. Conferir se carregou

1. Abra **Cursor Settings → Rules** (ou *Rules & Memories*): a regra `sankhya-orquestracao` deve aparecer como *Always*.
2. No chat do agente (`Ctrl+L`), digite `/` — o comando `guia-producao-doc` deve aparecer na lista.

## 5. Testar

No chat, em modo **Agent**:

> Revise esta classe Java Sankhya e aponte problemas: @MinhaClasse.java

O agente deve usar o `sankhya-agent` → `revisao-fonte-snk`.

Para gerar um guia de produção:

> /guia-producao-doc módulo de transferência de locais

## 6. Commit

Faça commit da pasta `.cursor/` no repositório do projeto.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| A regra não aparece | Confirme que o arquivo está em `.cursor/rules/` na **raiz** aberta no Cursor e recarregue a janela (`Ctrl+Shift+P` → *Reload Window*). |
| As instruções aparecem duplicadas | O Cursor também lê `AGENTS.md` da raiz. Se você instalou `codex`/`antigravity` no mesmo projeto, isso é esperado e inofensivo; se incomodar, remova a regra `.mdc`. |
| Subagentes/skills não aparecem | Recursos de versões recentes do Cursor — atualize o app (*Help → Check for Updates*). A regra `.mdc` já garante o roteamento mesmo sem eles. |
