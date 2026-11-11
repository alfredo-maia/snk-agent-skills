# snk-agent-skills

Base centralizada de **skills e agentes de IA para o ecossistema Sankhya (SankhyaOm / Sankhya-W)** da Social Distribuidora.

As mesmas instruções (como escrever um listener, montar uma chamada no API Gateway, revisar um código Java Sankhya, documentar um guia de produção etc.) ficam disponíveis em qualquer ferramenta de IA usada pelo time: **Claude Code, Codex, Antigravity, Gemini CLI, Cursor e IntelliJ (Junie)**.

> Este repositório contém **apenas** as skills. Nenhum código-fonte do Sankhya é versionado aqui.

---

## Sumário

- [O que é uma skill](#o-que-é-uma-skill)
- [Skills disponíveis](#skills-disponíveis)
- [Início rápido](#início-rápido)
- [Passo a passo por ferramenta](#passo-a-passo-por-ferramenta)
- [Como cada ferramenta lê os arquivos](#como-cada-ferramenta-lê-os-arquivos)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como contribuir (editar ou criar skills)](#como-contribuir-editar-ou-criar-skills)
- [Atualizando um projeto](#atualizando-um-projeto)
- [Regras de segurança](#regras-de-segurança)

---

## O que é uma skill

Uma skill é uma pasta com um arquivo `SKILL.md` (instruções + descrição de quando usar) e, opcionalmente, uma pasta `references/` com material de apoio. A IA lê só a **descrição** de cada skill o tempo todo e carrega o conteúdo completo **apenas quando a tarefa pede** — por isso dá para ter muitas skills sem pesar o contexto.

O formato é o padrão aberto **Agent Skills**, suportado por todas as ferramentas acima. O que muda entre elas é só **a pasta** onde a skill precisa estar.

Por cima das skills existe o **`sankhya-agent`**, o agente guarda-chuva: toda tarefa Sankhya passa por ele, que identifica o domínio e carrega a skill especializada certa.

## Skills disponíveis

| Skill | Use quando… |
|---|---|
| `sankhya-agent` | Ponto de entrada de qualquer tarefa Sankhya — roteia para as demais |
| `sankhya-backend` | Código Java no servidor: Jape, JapeWrapper, NativeSql, listeners, botões de ação, ações agendadas |
| `sankhya-add-on` | Add-on Studio (Gradle, `@ActionButton`, `@BusinessRule`, `@Listener`, `@Job`, `@Service`) |
| `sankhya-api-gateway` | Integração de sistemas externos via API Gateway (OAuth2, X-Token, códigos de erro) |
| `sankhya-data-dictionary` | Dicionário de Dados (TDDTAB, TDDCAM, TDDOPC, TRDCON…), propriedades de campo, campos calculados |
| `sankhya-objetos-banco` | Scripts dbscript `.xsql` — tabelas, triggers, procedures em Oracle + SQL Server |
| `sankhya-relatorios-ireport` | Relatórios formatados `.jrxml` (iReport / JasperReports) |
| `sankhya-dashboards` | Dashboards / gadgets nativos do core (Dashboard Jiva) |
| `revisao-fonte-snk` | Code review de Java / SQL / JSP Sankhya |
| `wildfly-snk-management` | WildFly: deploy que não sobe, `.failed`, `jboss-deployment-structure.xml`, JFR/JMC |
| `guia-producao-doc` | Gerar o `guia_producao.md` de uma rotina/módulo |

## Início rápido

Pré-requisitos: **Git**, **Node.js 18+** (`node -v` para conferir) e **acesso à organização Social-Distribuidora no GitHub** (o repositório é privado).

### Opção 1 — via `npx` (recomendado, sem clonar nada)

Abra o terminal **na pasta do seu projeto Sankhya** e rode, escolhendo a(s) ferramenta(s) que você usa:

```powershell
cd C:\caminho\do\meu-projeto

npx github:Social-Distribuidora/snk-agent-skills cursor
npx github:Social-Distribuidora/snk-agent-skills codex intellij
npx github:Social-Distribuidora/snk-agent-skills all
```

Para instalar em outra pasta sem entrar nela: `npx github:Social-Distribuidora/snk-agent-skills C:\caminho\do\projeto cursor`.

Para atualizar, basta rodar o mesmo comando de novo: o npx sempre busca a versão mais recente da branch `main`.

Na primeira execução o npx pergunta `Need to install the following packages… Ok to proceed? (y)` — responda `y`, ou adicione `--yes` antes de `github:` para pular a pergunta (útil em scripts).

> **Erro de permissão / "repository not found"?** O npx baixa o repositório com as suas credenciais do Git. Confira se você tem acesso à organização e se o Git está autenticado no GitHub (`gh auth login` ou um `git clone` do repositório funcionando). Se a sua máquina usa só HTTPS, use: `npx git+https://github.com/Social-Distribuidora/snk-agent-skills.git cursor`.

### Opção 2 — clonando o repositório

```powershell
git clone https://github.com/Social-Distribuidora/snk-agent-skills.git
cd snk-agent-skills
node scripts/install.mjs C:\caminho\do\meu-projeto cursor
```

Ferramentas aceitas (nas duas opções): `claude`, `codex`, `antigravity`, `gemini`, `cursor`, `intellij`, `all`.

### O instalador é seguro para o seu projeto

| Situação no projeto | O que o instalador faz |
|---|---|
| Arquivo não existe | Cria |
| Arquivo instalado antes e **não alterado** | Atualiza para a versão nova |
| Arquivo instalado antes e **alterado por você** | **Não toca.** A skill inteira é pulada e listada como conflito |
| Arquivo/skill **seu**, com o mesmo nome de uma skill daqui | **Não toca.** Listado como conflito |
| Outras skills, agentes e regras suas | Nunca são lidos nem alterados |
| `AGENTS.md`, `GEMINI.md`, `.claude/CLAUDE.md`, `.junie/AGENTS.md` já existentes | **Seu conteúdo é preservado.** As regras entram ao final, num bloco entre `<!-- snk-agent-skills:inicio -->` e `<!-- snk-agent-skills:fim -->`; nas atualizações só esse bloco muda |
| Arquivo que saiu do pacote numa versão nova | Removido só se estiver intacto; se você editou, é mantido |
| Link simbólico no caminho | Nunca é seguido (nem com `--force`) |

Para saber o que é dele, o instalador grava `.snk-agent-skills/manifest.json` no projeto, com a impressão digital (hash) de cada arquivo instalado. **Faça commit desse arquivo** junto com as skills: é ele que permite ao time atualizar com segurança.

Opções:

```powershell
npx github:Social-Distribuidora/snk-agent-skills cursor --dry-run    # só mostra o que faria, não altera nada
npx github:Social-Distribuidora/snk-agent-skills cursor --force      # sobrescreve conflitos, guardando o original em .snk-agent-skills/backups/
npx github:Social-Distribuidora/snk-agent-skills --uninstall         # remove só o que instalou e não foi alterado, e os blocos de regras
```

Recomendação: na primeira instalação em um projeto que já tem configurações de IA, rode antes com `--dry-run`.

Se houver conflitos, o comando termina com código `2` e lista cada arquivo e o motivo. Resolva renomeando/movendo o arquivo, ou use `--force` (o original fica em `.snk-agent-skills/backups/<data>/`, pasta já ignorada pelo git).

Depois de instalar, faça commit das pastas e do `.snk-agent-skills/manifest.json` no repositório do projeto para que todo o time receba as skills.

## Passo a passo por ferramenta

| Ferramenta | Guia |
|---|---|
| Google Antigravity | [docs/ide/antigravity.md](docs/ide/antigravity.md) |
| Cursor | [docs/ide/cursor.md](docs/ide/cursor.md) |
| IntelliJ IDEA (Junie e outros agentes) | [docs/ide/intellij.md](docs/ide/intellij.md) |
| OpenAI Codex (o que é e como usar) | [docs/ide/codex.md](docs/ide/codex.md) |
| Claude Code | [docs/ide/claude-code.md](docs/ide/claude-code.md) |
| Gemini CLI | [docs/ide/gemini-cli.md](docs/ide/gemini-cli.md) |

## Como cada ferramenta lê os arquivos

| Ferramenta | Instruções sempre ativas | Skills | Agentes | Comandos |
|---|---|---|---|---|
| Claude Code | `.claude/CLAUDE.md` | `.claude/skills/` | `.claude/agents/` | `.claude/commands/` |
| Codex | `AGENTS.md` | `.agents/skills/` | — (usa a skill `sankhya-agent`) | — |
| Antigravity | `AGENTS.md` | `.agents/skills/` | — (usa a skill `sankhya-agent`) | — |
| Gemini CLI | `GEMINI.md` | `.gemini/skills/` | `.gemini/agents/` (experimental) | `.gemini/commands/*.toml` |
| Cursor | `.cursor/rules/sankhya-orquestracao.mdc` | `.cursor/skills/` | `.cursor/agents/` | `.cursor/commands/` |
| IntelliJ (Junie) | `.junie/AGENTS.md` | `.junie/skills/` | — (usa a skill `sankhya-agent`) | — |

Codex e Antigravity compartilham os mesmos arquivos (`AGENTS.md` + `.agents/skills/`).

## Estrutura do repositório

```
snk-agent-skills/
├── .claude/                  ← FONTE ÚNICA: edite somente aqui
│   ├── CLAUDE.md             regras de orquestração
│   ├── agents/               sankhya-agent, guia-producao-doc
│   ├── commands/             guia-producao-doc
│   └── skills/<skill>/       SKILL.md + references/
├── AGENTS.md  .agents/       ← gerado (Codex / Antigravity)
├── GEMINI.md  .gemini/       ← gerado (Gemini CLI)
├── .cursor/                  ← gerado (Cursor)
├── .junie/                   ← gerado (IntelliJ / Junie)
├── scripts/
│   ├── sync-agents.mjs       converte .claude/ → demais ferramentas
│   └── install.mjs           instala em um projeto
└── docs/ide/                 passo a passo por ferramenta
```

## Como contribuir (editar ou criar skills)

1. Crie uma branch: `git checkout -b skill/minha-alteracao`.
2. Edite **somente em `.claude/`**:
   - skill existente → `.claude/skills/<skill>/SKILL.md` ou `references/*.md`;
   - skill nova → crie `.claude/skills/<nova-skill>/SKILL.md` com o cabeçalho:
     ```markdown
     ---
     name: nova-skill
     description: O que ela faz e QUANDO usar (é isso que a IA lê para decidir se carrega a skill).
     ---
     ```
     e adicione a skill ao mapa em `.claude/agents/sankhya-agent.md` para o roteador conhecê-la.
3. Regenere as demais ferramentas: `node scripts/sync-agents.mjs`.
4. Faça commit de **tudo** (fonte + gerados) e abra um Pull Request.

Nunca edite à mão `.agents/`, `.gemini/`, `.cursor/`, `.junie/`, `AGENTS.md` ou `GEMINI.md` — são sobrescritos na próxima sincronização.

## Atualizando um projeto

```powershell
# via npx (na pasta do projeto) — troque "cursor" pela(s) sua(s) ferramenta(s)
npx github:Social-Distribuidora/snk-agent-skills cursor

# ou, se você clonou o repositório
cd snk-agent-skills
git pull
node scripts/install.mjs C:\caminho\do\meu-projeto cursor
```

## Regras de segurança

- **Nunca** coloque credenciais, tokens, senhas, `client_secret` ou dados de clientes em skills — elas são lidas por ferramentas de IA de terceiros. Exemplos de anti-padrão devem usar placeholders (`<TOKEN_REAL>`).
- O repositório é **privado** da organização; não o torne público.
- Skills descrevem padrões; o comportamento real sempre deve ser confirmado no código-fonte do Sankhya do projeto.
