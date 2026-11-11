<!-- GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs a partir de .claude/ — não edite aqui. -->

# ☔ Diretrizes de Orquestração do Ecossistema Sankhya

## 📌 Orquestração Automática por Guarda-Chuva (`sankhya-agent`)
- **Ativação obrigatória e automática, sem exceção:** para qualquer solicitação, dúvida ou tarefa relacionada ao ecossistema **SankhyaOm / Sankhya-W** (desenvolvimento Java, SQL, Add-on Studio, API Gateway, Dicionário de Dados, Administração WildFly, Code Review ou Documentação), leia primeiro a skill guarda-chuva `.junie/skills/sankhya-agent/SKILL.md` — **independentemente de o usuário pedir explicitamente**. Não pergunte se deve usá-lo nem espere confirmação.
- O `sankhya-agent` identifica o domínio e carrega a skill especializada correspondente (lendo o `SKILL.md` dela e as `references/` indicadas) antes de responder ou escrever código.

## 📂 Skills disponíveis
- `guia-producao-doc` — `.junie/skills/guia-producao-doc/SKILL.md`
- `revisao-fonte-snk` — `.junie/skills/revisao-fonte-snk/SKILL.md`
- `sankhya-add-on` — `.junie/skills/sankhya-add-on/SKILL.md`
- `sankhya-api-gateway` — `.junie/skills/sankhya-api-gateway/SKILL.md`
- `sankhya-backend` — `.junie/skills/sankhya-backend/SKILL.md`
- `sankhya-dashboards` — `.junie/skills/sankhya-dashboards/SKILL.md`
- `sankhya-data-dictionary` — `.junie/skills/sankhya-data-dictionary/SKILL.md`
- `sankhya-objetos-banco` — `.junie/skills/sankhya-objetos-banco/SKILL.md`
- `sankhya-relatorios-ireport` — `.junie/skills/sankhya-relatorios-ireport/SKILL.md`
- `wildfly-snk-management` — `.junie/skills/wildfly-snk-management/SKILL.md`

## 📘 Contexto do repositório
Quando o projeto contiver o código-fonte do Sankhya (ex.: `apis/`, `sankhya-js/`, `sankhyaw/`, ou um `CONTEXT.md` na raiz), ele é a fonte de verdade — extraia o comportamento real do código, não de memória.
