# Formato do script .xsql

Verificado em arquivos reais: `sankhyaw/dbscript/TABLE/CLI/CLIENTE/TRIGGER/TRG_UPD_CLIENTE.xsql`, `sankhyaw/dbscript/TABLE/TGF/TGFPEM/COLUMN/TGFPEM_ENQREINTEGRA.xsql`, `sankhyaw/dbscript/PROCEDURE/ALTERACOLUNA.xsql`, `sankhyaw/dbscript/FUNCTION/ACT_DEC_FIELD.xsql`.

## 1. Esqueleto XML

```xml
<?xml version="1.0" encoding="UTF-8"?>
<dbscript numos="NNNNNN">
  <objeto>NOME_DO_OBJETO</objeto>
  <tabela>NOME_TABELA_OU_VAZIO</tabela>   <!-- <tabela/> quando não aplicável -->
  <objetivo>Descrição curta da mudança</objetivo>
  <tipo>TRIGGER|PROCEDURE|FUNCTION|VIEW|COLUMN|...</tipo>
  <executar>SE_NAO_EXISTIR|SE_EXISTIR|SEMPRE</executar>
  <autor>LOGIN_DO_AUTOR</autor>
  <orcl><![CDATA[ ... PL/SQL ... ]]></orcl>
  <mssql><![CDATA[ ... T-SQL ... ]]></mssql>
</dbscript>
```

- Quando o script só se aplica a um dos bancos, deixe a outra tag vazia: `<orcl/>` (visto em `PROCEDURE/ALTERACOLUNA.xsql`, só populou `<mssql>`) ou `<mssql/>` (visto em `TRG_UPD_CLIENTE.xsql`, só Oracle — triggers PL/SQL frequentemente não têm equivalente direto gerado).
- Algumas tags usam o atributo `xml:space="preserve"` para preservar indentação literal do SQL (ex.: `TGFPEM_ENQREINTEGRA.xsql`).

## 2. Semântica de `<executar>`

Controla a idempotência de aplicação do script a cada deploy:
- `SE_NAO_EXISTIR` — cria o objeto apenas se ele não existir ainda.
- `SE_EXISTIR` — tipicamente usado para drops condicionais.
- `SEMPRE` — reexecuta a cada deploy; comum em objetos recriáveis com `CREATE OR REPLACE` (procedures, functions, views).

Escolha errada aqui é a causa mais comum de script que "não aplica" ou que falha em re-deploys subsequentes.

## 3. Onde colocar o arquivo (árvore de diretórios)

Contagem real no repo: 4623 arquivos `.xsql`, sem nenhum README de convenção — a convenção é implícita no próprio schema.

- **Objetos "soltos"** (sem tabela associada diretamente, ou que operam sobre o banco de forma independente) ficam em pastas flat na raiz de `dbscript/`:
  - `PROCEDURE/` (1117 arquivos) — ex.: `PROCEDURE/ALTERACOLUNA.xsql`
  - `FUNCTION/` (411 arquivos) — ex.: `FUNCTION/ACT_DEC_FIELD.xsql`
  - `VIEW/` (196 arquivos)
  - `PARAMETRO/` (15 arquivos) — ajustes de parâmetro/config, não DDL.

- **Objetos de uma tabela específica** (DDL, coluna, constraint, FK, PK, índice, trigger) ficam em árvore profunda dentro de `TABLE/`:
  ```
  TABLE/<PREFIXO3>/<NOME_TABELA>/<TIPO_OBJETO>/<ARQUIVO>.xsql
  ```
  Exemplos reais: `TABLE/CLI/CLIENTE/TRIGGER/TRG_UPD_CLIENTE.xsql`, `TABLE/TGF/TGFPEM/COLUMN/TGFPEM_ENQREINTEGRA.xsql`.

  Subpastas de tipo observadas dentro de `TABLE/.../<tabela>/`: `TABLE` (DDL create/alter, 47), `COLUMN` (add/alter coluna), `CONSTRAINT` (79), `FOREIGN_KEY` (28), `INDEX` (12), `PRIMARY_KEY` (67), `TRIGGER` (674 — **toda trigger de uma tabela fica dentro da pasta da própria tabela**, nunca em `FUNCTION/`/`PROCEDURE/` da raiz, mesmo que a trigger chame uma procedure solta).

**Regra prática:** se o objeto pertence conceitualmente a uma tabela (mesmo que seja uma trigger ou constraint), ele vai dentro de `TABLE/<prefixo>/<tabela>/<tipo>/`. Se é um objeto independente (procedure utilitária, function, view), vai na pasta flat correspondente na raiz.

## 4. Numeração `numos`

Os valores observados (111111, 123456, 4828606, 65465489, 525213, 648985, 3237879...) não seguem sequência local nem por módulo — tudo indica que `numos` é o número da **Ordem de Serviço** (ticket) do sistema interno de controle de mudanças da Sankhya que originou aquele script, não um contador de diretório. Ao criar um script novo, não invente um número — use a OS real associada à demanda.

## 5. Quem aplica o script

Não há, neste checkout, nenhum `.java`/`.py`/ferramenta de build que leia ou processe os `.xsql` — a pasta contém apenas os artefatos XML e metadados de projeto Eclipse. O motor que interpreta `<dbscript>`, escolhe `<orcl>` ou `<mssql>` conforme o banco de destino, respeita `<executar>` e registra `numos` como aplicado faz parte do runtime/instalador do Sankhya-W, não do código-fonte deste repositório.
