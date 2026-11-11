# Boas Práticas de Programação Sankhya (Java)

Diretrizes transversais para gerar código Java limpo, performático e alinhado à arquitetura do framework JAPE, aplicáveis a qualquer receita das demais referências desta skill (Jape, JapeWrapper, Native SQL, Ações Agendadas, Botões de Ação, SankhyaUtil).

## Quando usar
Consulte este arquivo antes de gerar ou revisar qualquer código Java para o Sankhya — ele funciona como checklist de armadilhas comuns e padrões esperados, independentemente do tipo de rotina (ação, evento, endpoint, consulta).

## 1. Clean Code

- **Nomenclatura clara**: evite nomes de uma letra só (ex.: `d` para dias); prefira nomes buscáveis e autoexplicativos (ex.: `status` em vez do número mágico `0`).
- **Responsabilidade única**: funções devem ser pequenas e fazer uma coisa só. Se uma função precisa de mais de 3 parâmetros, encapsule-os em um objeto.
- **Comentários**: devem explicar o *porquê* de uma decisão não óbvia, não o *o quê* o código faz. Se o código só fica compreensível com comentário explicando a lógica, ele provavelmente precisa ser refatorado.

## 2. Arquitetura de endpoints (EJB vs. POJO)

- **Prefira POJO a EJB**: POJOs são classes simples e transparentes. Reserve EJB para quando a gestão automática de transação do container for estritamente necessária.
- **EJB Stateless não é thread-safe**: nunca use atributos de instância (variáveis de classe) em um EJB Stateless — a instância é compartilhada entre usuários e atributos de classe causam sobreposição de dados e falhas de concorrência em produção.

```java
// ERRADO — atributo de instância em EJB Stateless
public class MinhaRotinaBean implements MinhaRotina {
    private String meuAtributo; // compartilhado entre requisições concorrentes — NUNCA faça isso
}
```

- **Padrão Business Delegate**: o EJB/POJO de entrada deve apenas receber a requisição, abrir a transação e delegar a regra de negócio a uma classe segregada (o "delegate"), que não conhece o contexto HTTP/requisição — só recebe os parâmetros necessários como argumentos de método.

## 3. Persistência e acesso a dados (JDBC e Native SQL)

- **Regra de ouro do JdbcWrapper**: nunca guarde `JdbcWrapper` (ou `ResultSet`) como atributo de classe. Abra a sessão, use e feche no mesmo método, dentro de um bloco `finally`.

```java
// ERRADO
public class MinhaRotina {
    private JdbcWrapper jdbc; // NUNCA
    private ResultSet rs;     // NUNCA
}
```

```java
// CERTO
JdbcWrapper jdbc = null;
try {
    jdbc = EntityFacadeFactory.getDWFFacade().getJdbcWrapper();
    jdbc.openSession();
    // usar jdbc aqui
} finally {
    if (jdbc != null) {
        jdbc.closeSession();
    }
}
```

- **Transação manual**: se você precisa controlar commit/rollback, abra o JDBC dentro do bloco transacional — uma conexão aberta fora da transação entra em auto-commit e não participa do rollback.

- **Native SQL fora de loops**: nunca instancie `NativeSql` dentro de um `while`/`for` — isso impede o reaproveitamento do Prepared Statement e torna a consulta muito mais lenta. Instancie uma vez fora do laço, com parâmetro nomeado, e dentro do laço apenas reatribua o parâmetro e execute.

```java
// ERRADO — recria a query a cada iteração
while (rs.next()) {
    NativeSql sql = new NativeSql(jdbc);
    sql.appendSql("SELECT * FROM TGFPRO WHERE CODPROD = " + rs.getBigDecimal("CODPROD"));
}
```

```java
// CERTO — instancia uma vez, reaproveita o statement
NativeSql sql = new NativeSql(jdbc);
sql.appendSql("SELECT * FROM TGFPRO WHERE CODPROD = :CODIGO");

while (rs.next()) {
    sql.setNamedParameter("CODIGO", rs.getBigDecimal("CODPROD"));
    ResultSet rsInterno = sql.executeQuery();
    // ...
}
```

- **Queries externas**: consultas grandes devem ficar em arquivos `.sql` separados, carregados com `nativeSql.loadSql(...)` (ver `native-sql.md`), em vez de strings gigantes concatenadas no Java.
- **Parâmetros nomeados**: use sempre `:NOME` (`setNamedParameter`) e nunca misture parâmetros nomeados com posicionais (`?`) na mesma query.
- **Cache após alteração direta**: se você faz `UPDATE`/`DELETE` direto via Native SQL numa tabela mapeada pelo Jape, invalide o cache da entidade (`EntityFacade.invalidateCache(...)`) para que a sessão do framework reflita a alteração.

## 4. Manipulação de Value Objects (DynamicVO)

O `DynamicVO` carrega uma "foto" completa da linha e tem custo de memória maior — use com critério.

- **Quando usar**: em processos que precisam de todos os campos da tabela (ex.: grade de tela, onde não se sabe de antemão quais campos serão exibidos) ou ao trabalhar com um único registro por sessão.
- **Quando evitar**: ao precisar de poucas colunas específicas, ou ao processar grandes volumes de linhas — nesses casos, prefira Native SQL projetando só as colunas necessárias.
- **Performance de busca**: prefira `findByPK` a buscas genéricas sempre que já tiver a chave primária em mãos.
- **Versionamento**: o VO carrega a versão do registro no momento da leitura. Quanto mais tempo ele ficar em memória antes do `save()`, maior a chance de conflito de versão (outro processo alterou o registro nesse meio-tempo). Minimize o tempo entre carregar o VO e salvá-lo.
- **Tipos**: o VO não aceita tipos primitivos (`int`, `double`) — use sempre `BigDecimal` para campos numéricos.

## 5. Utilitários nativos (SankhyaUtil) — não reinvente a roda

Prefira sempre os utilitários de `sankhya-util.md` a validações manuais equivalentes:

- **StringUtils**: em vez de `if (str != null && !str.isEmpty())`, use `StringUtils.getEmptyAsNull(str)`/`isEmpty`/`isNotEmpty` para normalizar e testar.
- **BigDecimal**:
    - *Imutabilidade*: `BigDecimal` não se altera sozinho — sempre reatribua o resultado (`valor = valor.add(outroValor)`).
    - *Igualdade*: nunca use `.equals()` para comparar `BigDecimal` (ele leva em conta a escala decimal interna); use `compareTo(outro) == 0`.
    - *Construção*: evite `new BigDecimal(double)` (gera imprecisão de ponto flutuante) — use o utilitário de conversão do `BigDecimalUtil` (ex.: `valueOf`/equivalente a partir de double).
- **TimeUtils**: prefira os métodos utilitários (ex.: construção de timestamp, diferença em dias) a manipular `Calendar` manualmente.
- **Cláusula IN em listas grandes** (`SQLUtils`): nunca concatene manualmente uma lista extensa de valores num `IN (...)` — acima de ~1000 itens a query pode estourar limites do SQL.
    - Para listas médias: use os utilitários de montagem de cláusula IN (`SQLUtils.buildINClauseByValues`/equivalente), que particionam a lista corretamente.
    - Para listas muito grandes: persista os IDs numa tabela temporária vinculada a um identificador de sessão, e use `EXISTS` referenciando essa tabela em vez de `IN`, para melhor performance.
- **Tratamento de exceções**: exceções no Sankhya costumam vir encapsuladas em várias camadas — testar `e instanceof AlgumaExcecao` diretamente no `catch` frequentemente falha porque a causa real está aninhada. Use o utilitário que percorre a árvore de causas (equivalente a `ExceptionUtils.isCausedBy(e, SQLException.class)`) em vez de `instanceof` direto. Evite também `catch (Exception e)` genérico que engole o erro — capture o que for específico e relance o restante para a camada superior.
- **Parâmetros de sistema**: nunca grave configurações "na marra" direto em tabela via INSERT manual — cadastre o parâmetro na estrutura de dicionário (XML) e leia via classe utilitária de parâmetros do sistema (ex.: `MGECoreParameter.getParameterAsBigDecimal("NOME_PARAM")`), que já tem cache automático e evita sobrecarregar o banco.

## Checklist rápido antes de finalizar o código

- Nenhuma conexão (`JdbcWrapper`/`ResultSet`) guardada como atributo de classe.
- Nenhum `NativeSql` instanciado dentro de laço.
- Nenhum EJB Stateless com atributo de instância mutável.
- Comparações de `BigDecimal` usando `compareTo`, nunca `equals`.
- Comparações de String com literal à esquerda (`"TEXTO".equals(variavel)`) para evitar `NullPointerException`.
- Blocos `try/finally` fechando toda conexão/sessão aberta manualmente.
- Nenhuma cláusula `IN` concatenada manualmente para listas potencialmente grandes.