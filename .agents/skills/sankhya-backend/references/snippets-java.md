# Snippets Java

Pequenos trechos de código Java reutilizáveis para tarefas comuns em customizações Sankhya: chamar procedures do banco e gerar logs de exceção formatados.

## Chamando uma procedure do JAVA

Mostra como abrir uma sessão JDBC via `JdbcWrapper`, preparar um `CallableStatement` para chamar uma procedure do banco (com parâmetros de entrada e saída) e ler o resultado.

```java
private void teste() {
  SessionHandle hnd = null;
  JdbcWrapper jdbc = null;

  try {
    hnd = JapeSession.open();
    EntityFacade dwfFacade = EntityFacadeFactory.getDWFFacade();

    jdbc = dwfFacade.getJdbcWrapper();
    jdbc.openSession();

    CallableStatement cstmt = jdbc.getConnection().prepareCall("{call STP_KEYGEN_TGFNUM(?,?,?,?,?,?)}");
    cstmt.setQueryTimeout(60);

    cstmt.setString(1, "TGFCAB");
    cstmt.setBigDecimal(2, BigDecimal.ONE);
    cstmt.setString(3, "TGFCAB");
    cstmt.setString(4, "NUNOTA");
    cstmt.setBigDecimal(5, BigDecimal.ZERO);

    cstmt.registerOutParameter(6, Types.BigDecimal);

    cstmt.execute();

    BigDecimal nunota = (BigDecimal) cstmt.getObject(6);

    System.out.println("Saida: " + nunota);
  } catch (Exception e) {
    e.printStackTrace();
  } finally {
    JdbcWrapper.closeSession(jdbc);
    JapeSession.close(hnd);
  }
}
```

Passos: instancia `SessionHandle` e `JdbcWrapper`, abre a sessão Jape e obtém o `EntityFacade` (`getDWFFacade`), obtém o `JdbcWrapper` a partir do facade e abre a sessão JDBC, prepara a procedure com `prepareCall` (aqui `STP_KEYGEN_TGFNUM`) e configura o timeout, passa os parâmetros necessários na ordem esperada pela procedure (nome da tabela, sequência, nome do arquivo, nome do campo, etc.), registra o parâmetro de saída com `registerOutParameter`, executa a chamada, lê o argumento de saída com `getObject` e imprime o resultado; finaliza fechando a sessão jdbc e o handle Jape.

## Gerar LOG Exception

Padrão para capturar uma exceção e transformar seu stack trace completo em uma `String`, útil para logar ou salvar o erro em uma tabela de LOGs.

```java
try{
    //funcionalidades que podem por ventura gerar um erro a ser tratado.
}catch(Exception e){
  StringWriter sw = new StringWriter();
  PrintWriter pw = new PrintWriter(sw);
  e.printStackTrace(pw);
  System.out.println(sw.toString());
}
```

Passos: bloco `try` padrão envolvendo a funcionalidade que pode gerar erro; no `catch`, cria um `StringWriter` para acumular o texto do erro, cria um `PrintWriter` sobre esse `StringWriter`, chama `e.printStackTrace(pw)` para processar o stack trace no writer, e por fim imprime (ou salva) a string resultante com `sw.toString()` — podendo ser gravada em uma tabela de LOG para consulta posterior.