# Product Language System (PLS) — Diretrizes de Linguagem e UX do Sankhya Om

O **Product Language System (PLS)** é o sistema oficial de linguagem, documentação, UX Writing e componentes que define como todos os produtos, telas, agentes de IA (BIA), notificações e códigos do ecossistema Sankhya se comunicam com as pessoas usuárias.

---

## 🏛️ Os 8 Domínios de Aplicação do PLS

| Domínio | Código | Escopo de Governança | Quem Consome |
| :--- | :--- | :--- | :--- |
| **Agente** | `agent` | Respostas, prompts e fluxos conversacionais da BIA e Agentes de IA. | Engenharia de IA, MCP |
| **Código** | `code` | Anti-padrões bloqueantes em code review, mensagens de exceção e linter. | MCP, Engenharia Backend |
| **Core** | `core` | Voz, tom, princípios de escrita, termos e verbos canônicos. | **Todos** |
| **Dados** | `data` | Formatação de números, moedas, CNPJ/CPF, datas e localização. | Design, Engenharia, MCP |
| **Design** | `design` | Tokens de texto e diretrizes para o Design System (Acorde). | Design, Product Managers |
| **Documentação** | `docs` | Hierarquia e tom em artigos técnicos (Sankhya Docs, GitHub). | Tech Writers, DTI |
| **Interface** | `ui` | Labels, placeholders, modais, botões (CTAs), toasts e grids. | Design, Engenharia |
| **Produto** | `pm` | Critérios de aceite, decisões de UX e taxonomia de entidades. | Product Managers, Design |

---

## 🎯 Hierarquia de Decisão (Ordem de Precedência)

Quando houver dúvida ou conflito na escrita de um texto ou componente, siga estritamente esta ordem de prioridades (o menor número vence):

1. **Regra de negócio e comportamento real do sistema**
2. **Objetivo da pessoa usuária na jornada**
3. **Clareza da informação** (Clareza vence concisão)
4. **Próxima ação esperada** (Sempre oriente o próximo passo)
5. **Consistência com o PLS** (Consistência vence criatividade)
6. **Consistência com o Design System (Acorde)**
7. **Acessibilidade e escaneabilidade**
8. **Voz e tom** (Honestidade vence persuasão)
9. **Concisão**

---

## 🗣️ A Voz do Sankhya

A voz do Sankhya é **única e constante** em todas as telas, módulos, documentações e agentes de IA. Ela é definida por 8 atributos:

1. **Útil:** Ajuda a concluir tarefas reais. Mostra o próximo passo, não apenas o erro.
2. **Honesta:** Diz apenas o que o sistema sabe e controla. Sem promessas falsas.
3. **Clara:** Linguagem direta. Evita jargões obscuros, frases longas e voz passiva.
4. **Responsável:** Alerta sobre riscos operacionais e ações destrutivas.
5. **Colaborativa:** Orienta a pessoa sem ser autoritária ("Revise os dados antes de continuar").
6. **Precisa:** Mantém termos canônicos (ex.: *Pedido de Venda*, nunca alternando com *solicitação* ou *documento*).
7. **Calma:** Não aumenta a ansiedade em momentos de erro ou incerteza.
8. **Governável:** Regras claras que podem ser validadas em code review.

### ❌ O que a voz NUNCA deve ser:
* **Não ser Autoritária:** Não trate o usuário como incapaz.
* **Não ser Bajuladora:** Sem elogios vazios ou exclamações excessivas.
* **Não ser Informais em excesso:** Trata-se de um ERP corporativo com impacto financeiro.
* **Não ser Ambígua ou Robótica.**

---

## 🎨 Design Tokens & SankhyaJS na Interface (`ui`)

1. **Nomenclatura Padrão de Ações (CTAs / Botões):**
   * Use verbos no infinitivo com a primeira letra maiúscula: `Salvar`, `Confirmar`, `Cancelar`, `Excluir`, `Filtrar`.
   * Evite genéricos: Em vez de `OK`, use o verbo da ação (`Continuar`, `Entendi`, `Confirmar`).
2. **Tratamento de Mensagens de Erro (`toasts` / modais):**
   * Estrutura: **O que aconteceu + Causa provável (se conhecida) + Como resolver.**
   * ❌ *Erro:* "Erro 500: NullPointerException."
   * ✅ *Correto:* "Não foi possível salvar o pedido. Verifique se o parceiro está ativo e tente novamente."
3. **Formatação de Dados (`data`):**
   * **Moeda:** `R$ 1.250,50` (espaço entre R$ e a cifra).
   * **Datas:** `DD/MM/AAAA` (ex: `26/07/2026`).
   * **CNPJ/CPF:** Formatação com máscara padrão (`00.000.000/0001-00`).
