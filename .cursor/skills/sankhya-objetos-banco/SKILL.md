---
name: sankhya-objetos-banco
description: Guia do formato dbscript (.xsql) usado pelo SankhyaW para versionar e aplicar objetos de banco de dados — tabelas/DDL, colunas, constraints, índices, triggers, procedures, functions e views — simultaneamente em Oracle (PL/SQL) e SQL Server (T-SQL) no mesmo arquivo. Use esta skill sempre que o usuário pedir para criar ou editar um script de banco Sankhya, uma trigger, procedure, function ou alteração de tabela, mencionar "dbscript", ".xsql", ou perguntar sobre diferenças de sintaxe entre Oracle e SQL Server dentro do ecossistema Sankhya.
---

# Sankhya - Objetos de Banco (dbscript dual-dialect)

Esta skill documenta o formato real dos scripts `.xsql` em `sankhyaw/dbscript/`, verificado em arquivos reais do repositório — não uma convenção teórica. O achado central: cada script é um único arquivo XML contendo, lado a lado, a versão PL/SQL (Oracle) e T-SQL (SQL Server) da mesma mudança.

## Quando usar

Acione esta skill quando o pedido envolver: escrever uma trigger/procedure/function/view nova para o Sankhya, alterar uma tabela existente (coluna, constraint, FK, PK, índice), entender a numeração `numos` de um script, ou traduzir uma lógica entre Oracle PL/SQL e SQL Server T-SQL dentro do padrão Sankhya.

## Fora de escopo

Não cobre o Dicionário de Dados (metadados TDDTAB/TDDCAM/etc — use `sankhya-data-dictionary`) nem o motor/ferramenta que efetivamente aplica esses scripts no banco de produção (não está presente neste checkout — é parte do instalador/runtime do Sankhya-W).

**Importante — dbscript (core) vs. procedure de customização de cliente:** o formato `.xsql` dual-dialect documentado aqui é usado para objetos do **core** do SankhyaW. Procedures PL/SQL escritas para serem chamadas por uma `Regra` de negócio de cliente (ex. `stp_altpedfat_bomdia`, via `EXECUTE IMMEDIATE` disparado por uma Regra de confirmação) são scripts `.sql` **soltos**, sem o envelope XML `<dbscript>` e normalmente só em Oracle (sem par T-SQL) — confirmado em projetos reais de cliente. Para esse caso (procedure de regra de negócio específica de cliente, não objeto do core), use o padrão de parâmetros `OUT` (`p_sucesso`, `p_mensagem`, `p_codusulib`) e `RAISE_APPLICATION_ERROR` numerado por etapa, documentado em `sankhya-backend/references/padroes-reais-e-antipadroes.md`.

## Referências disponíveis

- `references/formato-xsql.md` — schema XML completo (`numos`, `objeto`, `tabela`, `objetivo`, `tipo`, `executar`, `autor`, `<orcl>`/`<mssql>`), semântica de `<executar>` (idempotência) e onde cada tipo de arquivo deve ficar na árvore de diretórios.
- `references/oracle-vs-sqlserver.md` — cheat-sheet de tradução Oracle PL/SQL ↔ SQL Server T-SQL com exemplos reais extraídos do próprio dbscript (terminadores, tipos, tratamento de "não encontrado", DDL condicional).
- `references/padroes-reais-adicionais.md` — padrões de trigger/procedure extraídos de ~90 projetos de clientes adicionais: `COMPOUND TRIGGER` para contornar mutating table (ORA-04091), sequence dedicada para evitar race condition em numeração (alternativa ao `MAX()+1`), herança de atributo customizado via `CONNECT BY` + cascata, função nativa `SNK_IS_IN_PARAMLIST`, script de mascaramento de dados para homologação, trigger de criação automática de conta contábil, uso legítimo de catch silencioso em migração em lote, convenção alternativa de dbscript em arquivo único, procedure de refresh de staging table para BI, e `ACT_CONFIRMAR`/erro HTML em botão STP.

## Como usar

1. Antes de escrever um novo script, identifique o **tipo de objeto** (TABLE/COLUMN/CONSTRAINT/FOREIGN_KEY/INDEX/PRIMARY_KEY/TRIGGER vão dentro da árvore da tabela; PROCEDURE/FUNCTION/VIEW/PARAMETRO ficam soltos na raiz de `dbscript/`) para saber onde colocar o arquivo — ver `formato-xsql.md`.
2. Sempre escreva **ambas** as tags `<orcl>` e `<mssql>` quando a mudança se aplica aos dois bancos; deixe a tag vazia (`<orcl/>` ou `<mssql/>`) apenas quando genuinamente não aplicável a um dos dialetos (ex.: uma trigger PL/SQL sem equivalente direto).
3. Escolha `<executar>` com cuidado: `SEMPRE` para objetos replaceable (`CREATE OR REPLACE`), `SE_NAO_EXISTIR`/`SE_EXISTIR` para DDL condicional que não deve ser reexecutado.
4. O campo `numos` não é um contador local — é o número da Ordem de Serviço (ticket) do processo interno de change management da Sankhya; não invente um número sequencial arbitrário, pergunte ao usuário qual OS está associada à mudança.
