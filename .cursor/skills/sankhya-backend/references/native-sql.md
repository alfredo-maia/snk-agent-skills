# Native SQL (`br.com.sankhya.jape.sql.NativeSql`)

Native SQL é utilizado no ecossistema Sankhya quando a consulta ou alteração precisa ser feita diretamente contra tabelas e colunas físicas do banco, sem passar pelo mapeamento do JAPE/Dicionário de Dados. Útil para leituras pontuais, relatórios, joins complexos ou consultas otimizadas.

---

## 1. Levantamento verificado no fonte (`sankhyaw/JAPE/src/br/com/sankhya/jape/sql/NativeSql.java`, 930 linhas)

> **Nota de proveniência:** as seções 2 e 3 abaixo (`getColumnsAsMap`, `getResultSetAsCollection` e as variantes, `MapUtils.getMapValueAs*`) descrevem uma API que, segundo indicação do usuário, é de uma **especificação mais à frente/modernizada** — mantidas como estão, sem exclusão. Esta seção 0 é o estudo feito diretamente sobre o fonte desta base de código (`NativeSql.java` lido por inteiro, mais `JdbcWrapper.java`, `MapUtils.java` e `JdbcUtils.java`), documentando o que **hoje** existe e pode ser usado imediatamente neste código-base.

### O que hoje existe de fato na classe `NativeSql`

**Helpers estáticos de coluna única** (o equivalente real, neste fonte, a um "acesso rápido"):
```java
BigDecimal vlrNota = NativeSql.getBigDecimal("VLRNOTA", "TGFCAB", "NUNOTA = ?", nunota);
String     status   = NativeSql.getString("STATUSNOTA", "TGFCAB", "NUNOTA = ?", nunota);
Timestamp  dtNeg     = NativeSql.getTimestamp("DTNEG", "TGFCAB", "NUNOTA = ?", nunota);
```
Cada um tem overloads para `Object[]` de parâmetros, parâmetro único, ou nenhum parâmetro (`whereOrderGroup` já resolvido). Devolvem `null` se a linha não existir ou se o valor no banco for `null` — **nunca lançam exceção de "não encontrado"**, então dispensam checagem de coleção vazia. Por baixo, montam um `SELECT (coluna) AS COLUNA FROM tabela WHERE ...` e usam `EntityFacade.getInstance("mge-dwf").getJdbcWrapper()` quando nenhum `JdbcWrapper` é passado explicitamente (existe overload que aceita um `JdbcWrapper` já aberto, para reaproveitar sessão/conexão). Existe ainda a família antiga `getColumnValue(...)` (4 overloads), marcada `@Deprecated` no próprio fonte em favor destes três.

**Conversão de resultado em VOs mapeados** — mais poderoso que uma conversão para `Map`, pois já popula um `DynamicVO` de verdade usando os metadados da entidade:
```java
NativeSql sql = new NativeSql(jdbc);
sql.appendSql("SELECT NUNOTA, CODPARC, VLRNOTA FROM TGFCAB WHERE CODEMP = ?");
sql.addParameter(codEmp);

Collection<DynamicVO> notas = sql.asVOCollection("CabecalhoNota", "NUNOTA,CODPARC,VLRNOTA");
// ou, sem lista de campos: popula todos os campos persistentes (não-transientes) da entidade
Collection<DynamicVO> notasCompletas = sql.asVOCollection("CabecalhoNota");
```
`asVOCollection(entityName, fieldList)` exige que todas as colunas do `fieldList` estejam de fato no `SELECT`; a variante sem `fieldList` descobre sozinha todos os campos persistentes da entidade via `EntityDAO.getSQLProvider().getAllFieldsByName()`. Use quando o resultado da consulta nativa deveria "virar" VOs de uma entidade real (com campos calculados populados via `populateDeattachedValueObject`), não apenas linhas soltas.

**Batch de escrita real:**
```java
sql.setReuseStatements(true);
sql.setBatchUpdateSize(500); // dispara o flush automático a cada 500 addBatch()

NativeSql sql2 = new NativeSql(jdbc);
sql2.appendSql("UPDATE TGFITE SET QTDNEG = ? WHERE NUNOTA = ? AND SEQUENCIA = ?");
for (Item item : itens) {
    sql2.cleanParameters();
    sql2.addParameter(item.getQtd());
    sql2.addParameter(item.getNuNota());
    sql2.addParameter(item.getSequencia());
    sql2.addBatch(); // acumula; executa automaticamente quando atinge batchUpdateSize
}
sql2.flushBatchTail(); // força o flush do que sobrou (< batchUpdateSize)
```
`addBatch()`/`flushBatchTail()` **exigem `setReuseStatements(true)`** e `setBatchUpdateSize(n) > 0` (ambos lançam `IllegalStateException` se a pré-condição não for atendida) — checagem real no fonte, fácil de esquecer.

**Cache de `PreparedStatement` entre execuções:**
```java
sql.setReuseStatements(true);          // reaproveita o mesmo PreparedStatement se o SQL não mudar entre execuções
sql.setIdStatementFromCache("busca-item-nota"); // cache em nível de conexão (ReusableConnection), sobrevive entre instâncias de NativeSql na mesma conexão
```

**Parâmetros nomeados e o caso especial `OnlyDate` (Oracle):**
```java
sql.appendSql("SELECT * FROM TGFCAB WHERE DTNEG >= :dtIni");
sql.setNamedParameter("dtIni", dtIni);
sql.addOnlyDateNamedParameter("dtIni"); // no Oracle, gera CAST(TO_TIMESTAMP(?, 'yyyy-mm-dd') AS DATE) em vez de bind direto de Timestamp
```
Parâmetros nomeados (`:nome`) e `?` posicionais podem ser combinados no mesmo SQL, mas os nomeados **precisam vir antes** dos `?` na ordem de leitura do parser (comentário explícito no fonte).

**Contagem de linhas afetadas por update:**
```java
boolean afetou = sql.executeUpdate(); // true se lastUpdateCount > 0
int qtdLinhas = sql.getLastUpdateCount(); // contagem real, não apenas boolean
```
`getLastUpdateCount()` é o equivalente real a "saber quantas linhas foram atualizadas" — não documentado em nenhuma versão anterior deste arquivo.

**`JdbcWrapper` — API real (a doc da seção 4 usa métodos que não existem em `JdbcWrapper`):**
`JdbcWrapper` **não tem** `getDefault()` estático nem `close()` sem argumento. O ciclo de vida real é:
```java
JdbcWrapper jdbc = dwfFacade.getJdbcWrapper(); // via EntityFacade — ver entity-facade.md
jdbc.openSession();
try {
    // ... NativeSql usando jdbc ...
} finally {
    JdbcWrapper.closeSession(jdbc); // estático — ou jdbc.closeSession() (instância)
}
```

**O equivalente real a "resultado em `Map`"** não está em `NativeSql`, e sim em `com.sankhya.util.JdbcUtils` (`sankhyaw/SankhyaUtil/src/com/sankhya/util/JdbcUtils.java`):
```java
Map<String, Object> linha = new HashMap<>();
JdbcUtils.fillMapFromResultSet(linha, rset); // preenche o Map passado, a partir da linha atual do ResultSet
```
Difere do que a seção 2 abaixo descreve: não devolve um `Map` novo, **preenche um `Map` existente** passado por parâmetro, e não tem variante "coleção de linhas" pronta (seria preciso um loop `while (rset.next())` chamando isso a cada volta). A tipagem automática (`getTypedFieldFromResultSet`) converte `Number`→`BigDecimal`, `Date`→`Timestamp`, `Clob`→`char[]`, e delega ao `getObject` puro para os demais tipos.

**A classe real `com.sankhya.util.MapUtils`** (`sankhyaw/SankhyaUtil/src/com/sankhya/util/MapUtils.java`) hoje só tem: `containsSomeKey`, `containsAllKeys`, `sortByValue`, `isEmpty`, `isNotEmpty` — nenhum método de conversão tipada (`getMapValueAsBigDecimal` etc.) existe nela neste fonte.

### Mais facilitadores do dia a dia encontrados no fonte (não documentados em nenhuma versão anterior)

**Construtor "atalho" — monta um `SELECT` completo em uma linha**, sem precisar de `appendSql` em sequência:
```java
NativeSql sql = new NativeSql(jdbc, "CODPROD, QTDNEG, VLRUNIT", "TGFITE", "NUNOTA = ? AND SEQUENCIA = ?", nunota, sequencia);
ResultSet rs = sql.executeQuery();
```
Equivale a montar `SELECT CODPROD, QTDNEG, VLRUNIT FROM TGFITE WHERE NUNOTA = ? AND SEQUENCIA = ?` e já adicionar os parâmetros — útil para consultas simples de uma tabela só, sem precisar de `appendSql`/`addParameter` linha a linha.

**Controle de volume/paginação de resultado:**
```java
sql.setMaxRows(100);   // limita quantas linhas o banco retorna (equivalente a um TOP/ROWNUM/LIMIT portátil)
sql.setFetchSize(200); // controla quantas linhas o driver JDBC busca por vez do servidor (memória vs. round-trips)
sql.setScrollableResult(true); // ResultSet.TYPE_SCROLL_INSENSITIVE — permite rs.previous()/rs.absolute(n), não só rs.next()
```

**Blocos de SQL condicionais via marcador de comentário** — alternativa a montar a query com vários `if` concatenando strings soltas, útil para relatórios com filtros opcionais:
```java
sql.appendSql("SELECT * FROM TGFCAB WHERE 1=1 ");
sql.appendSql("/*filtroData* AND DTNEG >= :dtIni *filtroData/ ");
sql.appendSql("/*filtroParc* AND CODPARC = :codParc *filtroParc/ ");

if (temFiltroData) {
    sql.doSQLComment("filtroData"); // "ativa" o trecho, removendo os marcadores /* */ ao redor dele
    sql.setNamedParameter("dtIni", dtIni);
} else {
    sql.removeSQLBlock("filtroData"); // remove o trecho inteiro (marcadores + conteúdo), já que não será usado
}
```
Existem 4 métodos para esse padrão: `doSQLComment(key)` (ativa um trecho previamente comentado), `removeSQLComment(key)` (só remove os marcadores, mantendo o SQL), `replaceSQLComment(key, texto)` (substitui um marcador `--key` por texto livre) e `removeSQLBlock(key)` (remove o bloco inteiro `/*key ... key*/`, conteúdo incluso). Evita montar SQL dinâmico concatenando `if`/`StringBuilder` cru.

**Reaproveitar a mesma instância `NativeSql` para outra consulta:**
```java
sql.resetSqlBuf();       // zera o SQL acumulado (sqlBuf), mantendo a conexão/config já configuradas
sql.cleanParameters();   // zera parâmetros posicionais e nomeados
sql.appendSql("SELECT ...");
```

**Inspecionar/alterar parâmetros já adicionados**, sem precisar remontar a lista do zero:
```java
Object valorAtual = sql.getValueParameter(0);       // por posição
Object valorNomeado = sql.getValueParameter("dtIni"); // por nome
sql.setParameter(0, novoValor);                      // sobrescreve o parâmetro posicional de índice 0
```

**`toString()` para debug/log** — monta o SQL final já com as macros de dialeto traduzidas (`MacroTranslator`) e anexa a representação dos parâmetros atuais ao final da string. Muito mais útil para logar uma query problemática do que imprimir `sqlBuf` cru:
```java
SankhyaLogger.debug(() -> "Executando consulta: " + sql.toString());
```

**`getConn()`** — devolve o `JdbcWrapper` associado a esta instância de `NativeSql`, útil em métodos utilitários que recebem só o `NativeSql` mas precisam abrir uma segunda consulta na mesma conexão/sessão.

**`NativeSql.changeToNamedParameters(StringBuffer sql, String prefixo)`** — método estático que varre um SQL com `?` posicionais e os substitui por parâmetros nomeados gerados (`:prefixo_0`, `:prefixo_1`, ...), devolvendo a lista de nomes gerados. Utilidade de nicho: converter programaticamente um SQL legado com `?` para o formato nomeado, por exemplo ao compor pedaços de SQL vindos de fontes diferentes.

---

## 2. Métodos Estáticos Rápidos (`getColumnsAsMap` e `getResultSetAsCollection`)

A classe `NativeSql` disponibiliza métodos utilitários estáticos que executam consultas SQL e retornam os dados diretamente em coleções e mapas Java, **eliminando o código boilerplate de iteração manual em `ResultSet` e garantindo o fechamento automático da conexão**.

### 2.1 `getColumnsAsMap` (Para Registro Único)
Retorna a primeira linha encontrada como um `Map<String, Object>`. **Se nenhum registro for encontrado, retorna um `Map` vazio (`Collections.emptyMap()`), NUNCA `null`**.

```java
// Buscar item específico de uma nota
BigDecimal nuNota = new BigDecimal(12345);
BigDecimal sequencia = new BigDecimal(1);

Map<String, Object> item = NativeSql.getColumnsAsMap(
    "CODPROD, QTDNEG, VLRUNIT, VLRTOT",
    "TGFITE",
    "NUNOTA = ? AND SEQUENCIA = ?",
    new Object[] { nuNota, sequencia }
);

if (!item.isEmpty()) {
    BigDecimal codProd = MapUtils.getMapValueAsBigDecimal(item, "CODPROD");
    BigDecimal qtd = MapUtils.getMapValueAsBigDecimal(item, "QTDNEG");
    BigDecimal vlrUnit = MapUtils.getMapValueAsBigDecimal(item, "VLRUNIT");
    BigDecimal vlrTot = MapUtils.getMapValueAsBigDecimal(item, "VLRTOT");

    System.out.println("Produto: " + codProd + " | Qtd: " + qtd + " | Unit: " + vlrUnit);
} else {
    throw new Exception("Item da nota não encontrado!");
}
```

### 2.2 `getResultSetAsCollection` (Para Múltiplos Registros)
Executa a consulta e retorna uma `Collection<Map<String, Object>>`, onde cada `Map` representa uma linha do resultado. Se nenhuma linha for encontrada, retorna uma coleção vazia (nunca `null`).

```java
BigDecimal nuNota = new BigDecimal(12345);
String pendente = "S";

Collection<Map<String, Object>> itens = NativeSql.getResultSetAsCollection(
    "SEQUENCIA, CODPROD, QTDNEG, VLRUNIT",
    "TGFITE",
    "NUNOTA = ? AND PENDENTE = ? ORDER BY SEQUENCIA",
    new Object[] { nuNota, pendente }
);

for (Map<String, Object> item : itens) {
    BigDecimal seq = MapUtils.getMapValueAsBigDecimal(item, "SEQUENCIA");
    BigDecimal codProd = MapUtils.getMapValueAsBigDecimal(item, "CODPROD");
    BigDecimal qtd = MapUtils.getMapValueAsBigDecimal(item, "QTDNEG");
    BigDecimal vlrUnit = MapUtils.getMapValueAsBigDecimal(item, "VLRUNIT");

    System.out.println("Item " + seq + ": Prod=" + codProd + ", Qtd=" + qtd);
}
```

### 2.3 Variantes `FirstOnly` e Conversão de `ResultSet` Existente
* **`getResultSetAsCollectionFirstOnly(select, from, where, params, jdbc)`**: Retorna apenas a primeira linha dentro de uma coleção.
* **`getResultSetAsCollection(ResultSet rset)`**: Converte um `ResultSet` já aberto em uma `Collection<Map<String, Object>>`.
* **`getResultSetRowAsMap(ResultSet rset)`**: Converte a linha atual do `ResultSet` (após `rset.next()`) em `Map<String, Object>`.

---

## 3. Manipulação Segura de Maps com `com.sankhya.util.MapUtils`

A biblioteca utilitária `MapUtils` (do pacote `com.sankhya.util`) deve ser usada para extrair valores com conversão type-safe dos mapas retornados por `NativeSql`:

```java
Map<String, Object> nota = NativeSql.getColumnsAsMap(
    "NUNOTA, CODPARC, VLRNOTA, DTNEG, STATUSNOTA",
    "TGFCAB",
    "NUNOTA = ?",
    nuNota
);

if (!nota.isEmpty()) {
    // Métodos seguros de conversão do MapUtils
    BigDecimal vlrNota = MapUtils.getMapValueAsBigDecimal(nota, "VLRNOTA");
    BigDecimal codParc = MapUtils.getMapValueAsBigDecimal(nota, "CODPARC");
    String statusNota  = MapUtils.getMapValueAsString(nota, "STATUSNOTA");
    Timestamp dtNeg    = MapUtils.getMapValueAsTimestamp(nota, "DTNEG");

    if (vlrNota != null && vlrNota.compareTo(new BigDecimal(1000)) > 0) {
        System.out.println("Nota de alto valor: " + vlrNota);
    }
}
```

---

## 4. Consulta Tradicional Orientada a Objetos (`JdbcWrapper` + `NativeSql` + `ResultSet`)

Para consultas complexas com múltiplos `JOIN`s ou quando é necessário iterar linha a linha para não carregar grandes volumes na memória:

```java
JdbcWrapper jdbc = null;
NativeSql sql = null;
ResultSet rs = null;
List<TituloFinanceiro> titulos = new ArrayList<>();

try {
    jdbc = JdbcWrapper.getDefault();

    sql = new NativeSql(jdbc);
    sql.appendSql("SELECT NUFIN, CODPARC, VLRDESDOB, DTVENC ");
    sql.appendSql("FROM TGFFIN ");
    sql.appendSql("WHERE CODPARC = :codParc AND DTVENC >= :dtVenc");

    sql.setNamedParameter("codParc", codParc);
    sql.setNamedParameter("dtVenc", dtVenc);

    rs = sql.executeQuery();

    while (rs.next()) {
        TituloFinanceiro titulo = new TituloFinanceiro();
        titulo.setNuFin(rs.getBigDecimal("NUFIN"));
        titulo.setCodParc(rs.getBigDecimal("CODPARC"));
        titulo.setVlrDesdob(rs.getBigDecimal("VLRDESDOB"));
        titulo.setDtVenc(rs.getTimestamp("DTVENC"));
        titulos.add(titulo);
    }
} catch (Exception e) {
    throw new Exception("Erro ao consultar títulos financeiros", e);
} finally {
    JdbcUtils.closeResultSet(rs);
    NativeSql.releaseResources(sql);
    if (jdbc != null) {
        jdbc.close();
    }
}
```

---

## 5. Scripts SQL Externos (`.sql` no Classpath)

Para consultas longas ou complexas, evite código poluído com múltiplos `appendSql`. Guarde a consulta em um arquivo `.sql` (ex: `consulta-titulos.sql`) no mesmo pacote da classe Java e carregue com `loadSql`:

```java
NativeSql sql = new NativeSql(jdbc);
sql.loadSql(RelatorioFinanceiroService.class, "consulta-titulos.sql");
sql.setNamedParameter("codParc", codParc);
sql.setNamedParameter("dtVenc", dtVenc);

ResultSet rs = sql.executeQuery();
```

Arquivo `consulta-titulos.sql`:
```sql
SELECT NUFIN, CODPARC, VLRDESDOB, DTVENC
FROM TGFFIN
WHERE CODPARC = :codParc
  AND DTVENC >= :dtVenc
```

---

## 6. 🛡️ Regras de Ouro de Boas Práticas (Sankhya Learn)

1. **Parâmetros Preparados (`?`)**: Sempre passe parâmetros via argumento ou `setNamedParameter`. Nunca concatene Strings SQL com variáveis do usuário (risco grave de SQL Injection).
2. **Validação de Mapa Vazio**: `getColumnsAsMap` retorna um map vazio se não houver dados. Sempre valide `if (!map.isEmpty())` antes de ler os valores para evitar `NullPointerException`.
3. **Padrão `BigDecimal` para Números**: No ERP Sankhya, todos os campos numéricos e identificadores (PK/FK) devem ser tratados como `BigDecimal` (evite `int` ou `long`).
4. **Fechamento de Recursos**: Use `try-with-resources` (`try (NativeSql query = new NativeSql(jdbc))`) ou garanta a liberação com `NativeSql.releaseResources(sql)` e `JdbcUtils.closeResultSet(rs)`.
5. **Projeção de Colunas**: Nunca use `SELECT *`. Especifique rigorosamente apenas as colunas que serão utilizadas para economizar memória e tráfego.
6. **Mapeamento de Tipos:**
   * `NUMERIC / NUMBER / INTEGER` ➔ `BigDecimal`
   * `VARCHAR / CHAR / CLOB` ➔ `String`
   * `DATE / TIMESTAMP` ➔ `Timestamp` ou `Date`
7. **`getColumnsAsMap` vs `getResultSetAsCollection`**:
   * **1 linha esperada:** Use `NativeSql.getColumnsAsMap(...)`.
   * **Múltiplas linhas:** Use `NativeSql.getResultSetAsCollection(...)`.