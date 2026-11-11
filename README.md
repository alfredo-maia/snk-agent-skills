# snk-agent-skills

Skills, agentes e comandos de IA para o ecossistema **Sankhya (SankhyaOm / Sankhya-W)**, em um formato só e convertidos para **Claude Code, Codex, Gemini CLI e Cursor**.

## Estrutura

| Pasta / arquivo | Ferramenta | Conteúdo |
|---|---|---|
| `.claude/` | Claude Code | **Fonte única de verdade**: `skills/`, `agents/`, `commands/`, `CLAUDE.md` |
| `AGENTS.md` + `.agents/skills/` | Codex (o Cursor também lê o `AGENTS.md`) | Gerado |
| `GEMINI.md` + `.gemini/` | Gemini CLI | Gerado: `skills/`, `agents/`, `commands/*.toml` |
| `.cursor/` | Cursor | Gerado: `rules/`, `skills/`, `agents/`, `commands/` |
| `scripts/sync-agents.mjs` | — | Conversor `.claude/` → demais ferramentas |

### Skills

| Skill | Domínio |
|---|---|
| `sankhya-agent` | Guarda-chuva / roteador: escolhe a skill especializada |
| `sankhya-backend` | Java no servidor: Jape, JapeWrapper, NativeSql, listeners, botões de ação |
| `sankhya-add-on` | Add-on Studio (Gradle, `@ActionButton`, `@BusinessRule`, `@Job`…) |
| `sankhya-api-gateway` | Integração externa via API Gateway (OAuth2, X-Token) |
| `sankhya-data-dictionary` | Dicionário de Dados (TDDTAB, TDDCAM, TRDCON…) |
| `sankhya-objetos-banco` | dbscript `.xsql` (Oracle + SQL Server) |
| `sankhya-relatorios-ireport` | Relatórios formatados (iReport / JasperReports) |
| `sankhya-dashboards` | Dashboards / gadgets do core (Dashboard Jiva) |
| `revisao-fonte-snk` | Code review Java/SQL/JSP Sankhya |
| `wildfly-snk-management` | WildFly: deploy, módulos, troubleshooting, JFR/JMC |
| `guia-producao-doc` | Documentação de guia de produção |

## Como usar em um projeto

Copie para a raiz do projeto Sankhya as pastas da ferramenta que você usa:

- **Claude Code:** `.claude/`
- **Codex:** `AGENTS.md` + `.agents/`
- **Gemini CLI:** `GEMINI.md` + `.gemini/` (os subagentes exigem `experimental.enableAgents`; sem isso, vale a skill `sankhya-agent`)
- **Cursor:** `.cursor/`

## Como editar

1. Edite **somente** em `.claude/` (skills, agentes, comandos).
2. Rode `node scripts/sync-agents.mjs` para regenerar Codex, Gemini e Cursor.
3. Faça commit da fonte e dos arquivos gerados juntos.

O `skill-creator` (de `anthropics/skills`) não vem versionado: ele está declarado em `skills-lock.json` e é instalado com o CLI `skills`.
