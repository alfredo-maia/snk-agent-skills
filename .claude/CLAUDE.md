# ☔ Diretrizes de Orquestração do Ecossistema Sankhya

## 📌 Orquestração Automática por Guarda-Chuva (agente `sankhya-agent`)
- **Ativação obrigatória e automática, sem exceção:** para qualquer solicitação, dúvida ou tarefa relacionada ao ecossistema **SankhyaOm / Sankhya-W** (desenvolvimento Java, SQL, Add-on Studio, API Gateway, Dicionário de Dados, Administração WildFly, Code Review ou Documentação), acione o **agente `sankhya-agent`** (ferramenta `Agent`, `subagent_type: "sankhya-agent"`) imediatamente como hub e ponto de partida guarda-chuva principal — **independentemente de o usuário pedir explicitamente**. Não pergunte se deve usar o agente nem espere confirmação: use-o por padrão sempre que o tema se encaixar.
- `sankhya-agent` é um **agente** (`.claude/agents/sankhya-agent.md`), não uma skill: roda em contexto isolado. Passe no prompt toda a informação necessária da tarefa (ele não vê o histórico desta conversa). Ele mesmo identifica e invoca a skill especializada correspondente (`sankhya-backend`, `sankhya-add-on`, `sankhya-api-gateway`, `sankhya-data-dictionary`, `revisao-fonte-snk`, `wildfly-snk-management`, `guia-producao-doc`), executa a tarefa e devolve o resultado.

## 📂 Localização das Skills
As skills especializadas usadas pelo `sankhya-agent` estão em `.claude/skills/<nome-da-skill>/SKILL.md`.
