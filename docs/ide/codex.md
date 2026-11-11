# OpenAI Codex — o que é e passo a passo

## O que é o Codex

O **Codex** é o agente de programação da **OpenAI** (a empresa do ChatGPT). Ele faz o mesmo tipo de trabalho do Claude Code ou do Junie: lê o código do projeto, edita arquivos, roda comandos e explica o que fez.

Ele está disponível de várias formas — todas usam os mesmos arquivos de configuração:

| Forma | Onde roda |
|---|---|
| **Codex CLI** | No terminal (`codex`) — inclusive no terminal do IntelliJ ou do VS Code |
| **Extensão Codex** | Dentro do VS Code e do Cursor (painel lateral) |
| **App Codex** | Aplicativo desktop |
| **Codex Cloud** | Pelo site do ChatGPT, rodando em nuvem sobre um repositório do GitHub |

**Login:** com a sua conta do ChatGPT (planos Plus, Pro, Business/Enterprise) ou com uma chave de API da OpenAI.

**Como ele lê este repositório:** instruções em `AGENTS.md` (raiz do projeto) e skills em `.agents/skills/`.

---

## 1. Instalar

### Opção A — Extensão no VS Code / Cursor (mais simples)

1. Abra o painel de extensões (`Ctrl+Shift+X`).
2. Pesquise **Codex** e instale a extensão publicada pela **OpenAI**.
3. Clique no ícone do Codex na barra lateral e faça login com o ChatGPT.

### Opção B — CLI (terminal, funciona em qualquer IDE)

Com Node.js instalado:

```powershell
npm install -g @openai/codex
codex --version
```

> No Windows, a OpenAI recomenda rodar o Codex CLI dentro do **WSL** (Ubuntu) para melhor compatibilidade; o suporte nativo ao Windows ainda é marcado como experimental.

## 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills codex
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto codex` (ver [README](../../README.md#início-rápido)).

Isso cria no projeto:

```
meu-projeto/
├── AGENTS.md          regras: toda tarefa Sankhya começa pelo sankhya-agent
└── .agents/skills/    as 11 skills
```

## 3. Abrir e fazer login

```powershell
cd C:\caminho\do\meu-projeto
codex
```

Na primeira vez, escolha **Sign in with ChatGPT** e conclua no navegador.

## 4. Testar

No prompt do Codex:

> Monte a chamada de autenticação OAuth2 no API Gateway Sankhya e um exemplo de consulta de parceiros.

Ele deve ler `sankhya-agent` e depois `sankhya-api-gateway`.

Para chamar uma skill diretamente, mencione-a com `$`, por exemplo `$revisao-fonte-snk revise o arquivo X.java`. O comando `/skills` lista as skills que o Codex encontrou.

## 5. Commit

Faça commit de `AGENTS.md` e `.agents/` no repositório do projeto. Os mesmos arquivos também servem para o **Antigravity**.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `codex` não é reconhecido | Feche e reabra o terminal após o `npm install -g`; confira com `npm prefix -g` se a pasta global do npm está no PATH. |
| As skills não aparecem em `/skills` | Rode o `codex` a partir da **raiz** do projeto (ou de uma subpasta dele) e confirme `.agents/skills/<skill>/SKILL.md`. |
| Erros estranhos de shell no Windows | Use o Codex dentro do WSL. |
