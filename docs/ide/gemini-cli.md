# Gemini CLI — passo a passo

O **Gemini CLI** é o agente de terminal do Google (o Antigravity é a versão IDE — veja [antigravity.md](antigravity.md)).

| Arquivo | Para quê |
|---|---|
| `GEMINI.md` | Regras sempre ativas (orquestração pelo `sankhya-agent`) |
| `.gemini/skills/` | As 11 skills |
| `.gemini/agents/` | Subagentes `sankhya-agent` e `guia-producao-doc` (experimental) |
| `.gemini/commands/guia-producao-doc.toml` | Comando `/guia-producao-doc` |

## 1. Instalar

```powershell
npm install -g @google/gemini-cli
gemini --version
```

## 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills gemini
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto gemini` (ver [README](../../README.md#início-rápido)).

## 3. Abrir

```powershell
cd C:\caminho\do\meu-projeto
gemini
```

Na primeira vez, escolha **Login with Google**.

## 4. Conferir e testar

- `/memory show` → deve exibir o conteúdo do `GEMINI.md`.
- `/skills list` → deve listar as skills Sankhya.
- `/guia-producao-doc <módulo>` → gera o guia de produção.

## 5. Subagentes (opcional)

Os subagentes do Gemini CLI são experimentais. Para usá-los, ative em `/settings` a opção de agentes experimentais (`experimental.enableAgents`). Sem isso, tudo continua funcionando pela skill `sankhya-agent`.

## 6. Commit

Faça commit de `GEMINI.md` e `.gemini/` no repositório do projeto (exceto `.gemini/settings.json`, se tiver configurações pessoais).
