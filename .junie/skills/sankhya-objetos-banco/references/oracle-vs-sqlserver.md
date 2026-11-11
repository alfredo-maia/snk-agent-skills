# Oracle PL/SQL ↔ SQL Server T-SQL — cheat-sheet (padrão Sankhya)

Exemplos extraídos de arquivos reais do dbscript. Use como referência de tradução ao escrever a mesma lógica nos dois dialetos dentro de um único `.xsql`.

## Exemplo 1 — function simples (`FUNCTION/ACT_DEC_FIELD.xsql`)

**Oracle (`<orcl>`):**
```sql
CREATE OR REPLACE FUNCTION ACT_DEC_FIELD(P_CHAVE VARCHAR2, P_LINHA NUMBER, P_NOME VARCHAR2)
RETURN FLOAT
IS
    P_VALOR FLOAT;
BEGIN
    BEGIN
         SELECT NUMDEC INTO P_VALOR
         FROM EXECPARAMS
         WHERE IDSESSAO = P_CHAVE AND SEQUENCIA = P_LINHA AND NOME = P_NOME;
    EXCEPTION WHEN NO_DATA_FOUND THEN
      RETURN NULL;
    END;
    RETURN P_VALOR;
END;
/
```

**SQL Server (`<mssql>`):**
```sql
CREATE FUNCTION ACT_DEC_FIELD(@P_CHAVE VARCHAR(4000), @P_LINHA INT, @P_NOME VARCHAR(4000))
RETURNS FLOAT
AS
BEGIN
     DECLARE @P_VALOR FLOAT
     SELECT @P_VALOR = NUMDEC
     FROM EXECPARAMS
     WHERE IDSESSAO = @P_CHAVE AND SEQUENCIA = @P_LINHA AND NOME = @P_NOME
     RETURN @P_VALOR
END
GO
```

## Diferenças-chave observadas

| Aspecto | Oracle | SQL Server |
|---|---|---|
| Recriar objeto | `CREATE OR REPLACE` | `CREATE` simples — precisa `DROP` + `CREATE` separados se o objeto já existir |
| Terminador de bloco/script | `/` | `GO` |
| Prefixo de parâmetro/variável | sem prefixo (`P_CHAVE`) | `@` (`@P_CHAVE`) |
| Tipos comuns | `VARCHAR2`, `NUMBER` | `VARCHAR`, `INT`/`FLOAT` |
| `SELECT ... INTO` sem linha encontrada | lança `NO_DATA_FOUND`, precisa `EXCEPTION WHEN NO_DATA_FOUND` | `SELECT @var = col` simplesmente não atribui a variável (sem exceção) |
| DDL dinâmico condicional | `EXECUTE IMMEDIATE 'ALTER TABLE ... ADD COL NUMERIC(1)'` dentro de `BEGIN/END;` | `ALTER TABLE ... ADD COL INT` direto, seguido de `GO` |
| Abortar operação com erro customizado | `RAISE_APPLICATION_ERROR(-20000, msg)` | `RAISERROR` / `THROW` (padrão T-SQL equivalente — confirmar convenção do módulo específico) |

## Exemplo 2 — DDL de coluna (`TABLE/TGF/TGFPEM/COLUMN/TGFPEM_ENQREINTEGRA.xsql`)

**Oracle:** usa `EXECUTE IMMEDIATE 'ALTER TABLE TGFPEM ADD ENQREINTEGRA NUMERIC(1)'` dentro de bloco `BEGIN/END;` (permite checar existência da coluna antes de tentar adicionar, evitando erro em re-execução).

**SQL Server:** `ALTER TABLE TGFPEM ADD ENQREINTEGRA INT` direto, seguido de `GO` — sem o wrapper dinâmico, porque o `<executar>` do arquivo (`SE_NAO_EXISTIR`) já garante que o script não roda de novo se a coluna existir.

## Regra prática ao escrever um novo script dual-dialect

1. Escreva primeiro a versão Oracle (lógica de negócio geralmente mais explícita por causa do tratamento de exceção).
2. Traduza tipo a tipo (ver tabela acima) e substitua `SELECT INTO`/exceção por `SELECT @var =`.
3. Troque `/` por `GO` e confirme se precisa de `DROP` prévio no SQL Server quando o `<executar>` for `SEMPRE`.
4. Teste mentalmente o caso "linha não encontrada" nos dois dialetos — é a divergência de comportamento mais sutil e mais fácil de esquecer.
