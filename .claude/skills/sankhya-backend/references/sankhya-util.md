# SankhyaUtil

Biblioteca de classes utilitárias para o backend Sankhya, com métodos reutilizáveis para problemas recorrentes: manipulação de strings, datas, SQL dinâmico, JSON, XML, JDBC, BigDecimal e coleções. Prefira essas classes a reimplementar tratamento manual — reduz duplicação e erros comuns (null-check, fechamento de recursos, formatação de datas etc.).

## Quando usar
Use esta receita sempre que o código precisar de um utilitário genérico (validação de string vazia, formatação de data, cláusula IN dinâmica, leitura de campo JSON, fechamento seguro de ResultSet/Statement, arredondamento de BigDecimal) em vez de escrever essa lógica do zero.

## StringUtils — manipulação de strings

- `isEmpty(str)` / `isNotEmpty(str)`: testam se a string é nula ou vazia, evitando `str == null || str.isEmpty()` espalhado pelo código.
- `getEmptyAsNull(str)`: retorna `null` quando a string é vazia — útil para saber se é a primeira iteração ao montar uma cláusula WHERE incrementalmente.
- `getNullAsEmpty(str)`: inverso — retorna string vazia quando o valor é `null`, útil para evitar `NullPointerException` em concatenações.
- `replaceString(procurado, substituto, texto, todasOcorrencias)`: substitui trechos dentro de um `StringBuffer`, com opção de trocar todas as ocorrências ou só a primeira.

```java
StringBuffer where = new StringBuffer();
for (BigDecimal vendedor : vendedores) {
    if (StringUtils.getEmptyAsNull(where.toString()) == null) {
        where.append(" (this.CODVEND IN ( ").append(vendedor);
    } else {
        where.append(" , ").append(vendedor);
    }
}
```

## XMLUtils — manipulação de XML

- `getRequiredChild(elementPai, nomeFilho)`: busca um elemento filho obrigatório dentro de um XML (lança erro se não existir).
- `getAttributeAsString(element, nomeAtributo)` / `getAttributeAsBigDecimal(element, nomeAtributo)`: leem um atributo já convertido para o tipo desejado.
- `addContentElement(elementPai, nomeFilho, valor)`: cria e adiciona um elemento filho com texto, a partir do elemento pai.
- `setAttibuteValue(element, nomeAtributo, valor)`: define um atributo em um elemento existente.

```java
Element entityElement = XMLUtils.getRequiredChild(ctx.getRequestBody(), "entity");
String entityName = XMLUtils.getAttributeAsString(entityElement, "name");
```

## TimeUtils — manipulação de datas

- `getNow()`: retorna um `Timestamp` com data/hora atuais.
- `getToday()`: retorna a data atual (sem hora) como `long`.
- `clearTime(timestamp)`: zera hora/minuto/segundo de um `Timestamp`.
- `add(dataEmLong, quantidade, campoCalendar)`: soma (ou subtrai, com quantidade negativa) um intervalo a uma data, usando os campos de `Calendar` (ex.: `Calendar.DAY_OF_MONTH`).
- `formataDDMMYYYY(timestamp)`: formata uma data no padrão `DDMMYYYY`.

```java
Timestamp dtFimPeriodo = new Timestamp(TimeUtils.add(dtInicial.getTime(), -1, Calendar.DAY_OF_MONTH));
Timestamp hoje = TimeUtils.clearTime(TimeUtils.getNow());
```

## SQLUtils — montagem de SQL dinâmico

- `buildINClauseByValues(campo, valoresSeparadosPorVirgula)`: monta uma cláusula `campo IN (1,2,3)` a partir de uma string de valores.
- `buildINClauseByValuesWithQuotes(campo, valoresSeparadosPorVirgula)`: mesma ideia, mas colocando aspas em cada valor — útil para strings (`campo IN ("A","B")`).
- `buildNOTINClauseByValues(campo, valores)`: monta o equivalente com `NOT IN`.
- `removeAlias(expressao)`: remove o prefixo de alias de uma expressão (ex.: transforma `SANKHYA.TEMPO` em `TEMPO`).

```java
NativeSql query = new NativeSql(jdbcWrapper);
query.appendSql("SELECT * FROM TGFITE WHERE SEQUENCIA > 0 AND ")
     .appendSql(SQLUtils.buildINClauseByValues("NUNOTA", notasSelecionadas));
```

## JsonUtils — leitura de JSON

- `getString(jsonObject, propriedade)`, `getBigDecimal(...)`, `getBoolean(...)`, `getTimestamp(...)`: leem uma propriedade de um `JsonObject` já convertida para o tipo desejado, evitando casts manuais repetidos.
- `getJsonArray(jsonObject, propriedade)`: retorna a propriedade como `JsonArray`, para iteração.

```java
boolean isCreate = JsonUtils.getBoolean(requestBody, "isCreating");
Timestamp dtRefEmp = JsonUtils.getTimestamp(requestBody, "dtRefEmp");
```

## JDBCUtils — fechamento seguro de recursos JDBC

- `closeResultSet(resultSet)`: fecha um `ResultSet` se ele estiver aberto, sem lançar erro caso já esteja fechado ou seja nulo.
- `closeStatement(statement)`: idem, para `Statement`/`CallableStatement`.

Use sempre em blocos `finally`, junto ao fechamento da sessão/conexão:

```java
CallableStatement cstmt = null;
try {
    cstmt = jdbc.getConnection().prepareCall("{call STP_CONTROLE_TCBSAL(?)}");
    cstmt.setString(1, ligado ? "S" : "N");
    cstmt.execute();
} finally {
    JdbcUtils.closeStatement(cstmt);
}
```

## BigDecimalUtil — manipulação de BigDecimal

- `isEmpty(valor)`: retorna `true` se o `BigDecimal` for nulo ou zero.
- `getValueOrZero(valor)`: retorna o próprio valor ou `null`/zero conforme o caso, evitando `NullPointerException` em cálculos.
- `getRounded(valor, casasDecimais)` / `getRoundedDouble(valor, casasDecimais)`: arredondam com `HALF_UP` para `BigDecimal` ou `double`.
- `valueOf(valor)`: converte `double`, `long` ou `String` para `BigDecimal`.

```java
BigDecimal valor = BigDecimalUtil.getRounded(cmvVO.asBigDecimalOrZero("VLRBEN"), 2);
if (BigDecimalUtil.isEmpty(produto.getCodLocal())) {
    prodVO.setProperty("CODLOCAL", BigDecimal.ZERO);
}
```

## CollectionUtils — manipulação de coleções

- `isEmpty(colecao)` / `isNotEmpty(colecao)`: testam se uma coleção (lista, array, map) está vazia ou nula, com uma única chamada.

```java
boolean informouDocumentos = CollectionUtils.isNotEmpty(documentos);
```

## SessionFile — arquivos temporários de sessão

- `buildTempFile(extensao)`: cria um arquivo vazio na pasta temporária do servidor, com a extensão informada.
- `createSessionFile(nomeArquivo, tipoConteudo, conteudo)`: cria um arquivo de sessão (disponibilizado para download/visualização) com nome, mime-type e conteúdo definidos.
- `getTempViewerFileDir()`: retorna a referência do diretório temporário do servidor.

```java
File reportFile = SessionFile.buildTempFile("pdf");
// ... gera o conteúdo do PDF em reportFile ...
SessionFile.createSessionFile(nomeArquivo.toString(), "application/pdf", reportFile);
```

## Boas práticas
- Prefira `StringUtils.isEmpty/isNotEmpty` e `CollectionUtils.isEmpty/isNotEmpty` a checagens manuais de `null` — deixa o código mais legível e consistente com o resto da plataforma.
- Sempre feche `ResultSet`/`Statement` com `JDBCUtils` dentro de um bloco `finally`, mesmo em Native SQL simples.
- Use `SQLUtils.buildINClauseByValues*` em vez de concatenar manualmente listas de valores em cláusulas IN, para reduzir erro de digitação e melhorar legibilidade.