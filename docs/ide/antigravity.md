# Google Antigravity — passo a passo

O **Antigravity** é a IDE de agentes do Google (baseada em VS Code, com os modelos Gemini). Ele lê as instruções do projeto em `AGENTS.md` e as skills em `.agents/skills/` — os mesmos arquivos do Codex.

## 1. Instalar o Antigravity

1. Baixe em <https://antigravity.google> e instale.
2. Abra e entre com sua conta Google.

## 2. Instalar as skills no projeto

No terminal, **na pasta do projeto**:

```powershell
cd C:\caminho\do\meu-projeto
npx github:Social-Distribuidora/snk-agent-skills antigravity
```

Ou, com o repositório clonado: `node scripts/install.mjs C:\caminho\do\meu-projeto antigravity` (ver [README](../../README.md#início-rápido)).

Isso cria no projeto:

```
meu-projeto/
├── AGENTS.md          regras: toda tarefa Sankhya começa pelo sankhya-agent
└── .agents/skills/    as 11 skills
```

> Se o projeto já tinha um `AGENTS.md` próprio, ele é preservado: as regras são adicionadas ao final, num bloco delimitado. Veja [o instalador é seguro para o seu projeto](../../README.md#o-instalador-é-seguro-para-o-seu-projeto).

## 3. Abrir o projeto

**File → Open Folder** e selecione a pasta do projeto (a raiz, onde está o `AGENTS.md`).

## 4. Testar

No painel do agente, peça algo Sankhya, por exemplo:

> Crie um listener afterInsert na TGFCAB que valide se o campo AD_OBS está preenchido.

O agente deve carregar a skill `sankhya-agent` e, em seguida, `sankhya-backend`. Para conferir quais skills ele enxerga:

> Quais skills você tem disponíveis neste workspace?

## 5. Commit

Faça commit de `AGENTS.md` e `.agents/` no repositório do projeto para o time inteiro receber.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| O agente não menciona as skills | Confirme que abriu a **raiz** do projeto e que existe `.agents/skills/<skill>/SKILL.md`. Reabra a pasta. |
| Quero as skills em todos os projetos, sem copiar | O Antigravity também tem uma pasta global de skills no seu usuário (`~/.gemini/...`). O caminho exato muda entre versões — confira em **Settings → Skills** ou na documentação oficial, e copie para lá o conteúdo de `.agents/skills/`. |
