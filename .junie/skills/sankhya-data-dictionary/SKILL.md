---
name: sankhya-data-dictionary
description: Skill para entender e consultar o Dicionário de Dados do Sankhya-Om — metadados de tabelas, campos, opções, propriedades, ligações e controles de tela (TDDTAB, TDDCAM, TDDOPC, TDDPCO, TDDINS, TDDLIG, TDDLGC, TRDCON, TRDPCO, TRDFCO, TRDEVE, TDDIAC). Use quando o pedido envolver estrutura de tabelas do sistema, propriedades avançadas de campo (readOnly, visivel, UITabName, UIGroupName, UIType, useSelectDistinct, filtros rápidos), campos calculados (BeanShell/SQL) ou controle de acesso especial de telas.
---

# Sankhya - Dicionário de Dados

Esta skill reúne as informações oficiais sobre o Dicionário de Dados do Sankhya-Om: o repositório de metadados que descreve tabelas, campos, ligações e telas do sistema, usado tanto como documentação quanto como base para os frameworks Jape (persistência) e Dynaform (construção de telas em tempo de execução).

## Quando usar

Use esta skill quando o pedido envolver:
- Entender o significado de uma tabela ou campo do Dicionário de Dados (TDDTAB, TDDCAM, TDDOPC, TDDPCO, TDDINS, TDDLIG, TDDLGC, TRDCON, TRDPCO, TRDFCO, TRDEVE, TDDIAC ou suas variantes de internacionalização *I18N).
- Configurar o comportamento visual/funcional de um campo via propriedade (aba, agrupador, somente leitura, visibilidade, tipo de componente, casas decimais, criptografia, interceptador de metadados).
- Criar um campo calculado (BeanShell ou SQL) que não existe fisicamente na tabela.
- Criar filtros rápidos em telas Dynaform ou totalizadores de coluna em grades.
- Configurar controle de acesso especial (sigla/descrição) para uma opção específica dentro de uma tela.

Não use esta skill para código Java de backend (Jape/JapeWrapper/add-ons — use `sankhya-backend`) nem para chamadas HTTP externas à API Gateway (use `sankhya-api-gateway`).

## Referências disponíveis

- `references/tabelas-metadados.md` — arquitetura do Dicionário de Dados: as tabelas TDDTAB, TDDCAM, TDDOPC, TDDPCO, TDDINS, TDDLIG, TDDLGC, TRDCON, TRDPCO, TRDFCO, TRDEVE, TDDIAC e suas tabelas de internacionalização (*I18N), com os principais campos de cada uma.
- `references/propriedades-de-campo.md` — catálogo de propriedades de campo (TDDPCO) e de controle (TRDPCO): abas, agrupadores, visibilidade, somente leitura, tipos de componente especiais, pesquisa distinta, casas decimais, criptografia, interceptador de metadados, row_metadata.
- `references/campos-calculados-e-filtros.md` — como criar campos calculados (BeanShell e SQL), filtros rápidos em telas Dynaform e totalizadores de coluna em grades.
- `references/controle-de-acesso-especial.md` — como criar e validar um controle de acesso especial (opção específica dentro de uma tela) via DWF Designer/TDDIAC.
- `references/tabelas-comerciais-compras-vendas.md` — tabelas físicas do módulo comercial (Compras/Vendas): TGFCAB, TGFTOP, TGFITE, TGFPRO, TGFGRU, TGFVEN, TGFPAR, TGFTAB, TGFEXC, TGFCUS, TGFCUSITE, TGFTPV, TGFLOC, TGFEST, TGFVAR — relacionamentos, campos-chave e padrão de JOIN para relatórios de vendas/compras.

## Como usar

1. Identifique se a dúvida é sobre estrutura/metadados (consultar o que uma tabela ou campo significa) ou sobre customização de comportamento (aplicar uma propriedade, criar campo calculado, filtro ou controle de acesso).
2. Abra o arquivo de referência correspondente em `references/`.
3. Ao propor alteração de metadados, sempre alerte que a alteração indevida de tabelas do Dicionário de Dados pode comprometer a integridade e o desempenho do banco — prefira ferramentas oficiais (DWF Designer, Construtor de Telas) a UPDATE manual direto nas tabelas TDD*/TRD*.
4. Para consultas de leitura (entender estrutura existente), tanto SQL direto (`SELECT * FROM TDDTAB`) quanto o DWF Designer (Tabelas > Abrir Tabela) são válidos.