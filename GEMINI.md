<!-- GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs a partir de .claude/ — não edite aqui. -->

# ☔ Diretrizes de Orquestração do Ecossistema Sankhya

## 📌 Orquestração Automática por Guarda-Chuva (`sankhya-agent`)
- **Ativação obrigatória e automática, sem exceção:** para qualquer solicitação, dúvida ou tarefa relacionada ao ecossistema **SankhyaOm / Sankhya-W** (desenvolvimento Java, SQL, Add-on Studio, API Gateway, Dicionário de Dados, Administração WildFly, Code Review ou Documentação), delegue ao subagente `sankhya-agent` (`.gemini/agents/sankhya-agent.md`) quando subagentes estiverem habilitados; caso contrário, ative a skill `sankhya-agent` (`.gemini/skills/sankhya-agent/SKILL.md`) — **independentemente de o usuário pedir explicitamente**. Não pergunte se deve usá-lo nem espere confirmação.
- O `sankhya-agent` identifica o domínio e carrega a skill especializada correspondente (lendo o `SKILL.md` dela e as `references/` indicadas) antes de responder ou escrever código.

## 📂 Skills disponíveis
- `guia-producao-doc` — `.gemini/skills/guia-producao-doc/SKILL.md`
- `revisao-fonte-snk` — `.gemini/skills/revisao-fonte-snk/SKILL.md`
- `sankhya-add-on` — `.gemini/skills/sankhya-add-on/SKILL.md`
- `sankhya-api-gateway` — `.gemini/skills/sankhya-api-gateway/SKILL.md`
- `sankhya-backend` — `.gemini/skills/sankhya-backend/SKILL.md`
- `sankhya-dashboards` — `.gemini/skills/sankhya-dashboards/SKILL.md`
- `sankhya-data-dictionary` — `.gemini/skills/sankhya-data-dictionary/SKILL.md`
- `sankhya-objetos-banco` — `.gemini/skills/sankhya-objetos-banco/SKILL.md`
- `sankhya-relatorios-ireport` — `.gemini/skills/sankhya-relatorios-ireport/SKILL.md`
- `wildfly-snk-management` — `.gemini/skills/wildfly-snk-management/SKILL.md`

## 📘 Contexto do repositório
Quando o projeto contiver o código-fonte do Sankhya (ex.: `apis/`, `sankhya-js/`, `sankhyaw/`, ou um `CONTEXT.md` na raiz), ele é a fonte de verdade — extraia o comportamento real do código, não de memória.
