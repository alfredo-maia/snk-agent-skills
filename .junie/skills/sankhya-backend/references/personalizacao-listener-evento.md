# Listener / Evento programável — implementação do zero

Verificado em: `sankhyaw/JAPE/src/br/com/sankhya/jape/event/PersistenceEventListener.java`, `PersistenceEventAdapter.java`, `EventDispatcher.java`, `PersistenceException.java`; `sankhyaw/MGE-Checkout-Model/src/br/com/sankhya/checkout/listeners/TgfcabListener.java`; `sankhyaw/MGE-Cotacao-Model/src/br/com/sankhya/cotacao/dwfdata/dd/tgf/ColetaItemCotacao.xml`.

## 1. Contrato Java

Pacote `br.com.sankhya.jape.event`. A interface `PersistenceEventListener` declara:
```java
public interface PersistenceEventListener extends Serializable {
    void afterDelete(PersistenceEvent event) throws Exception;
    void afterInsert(PersistenceEvent event) throws Exception;
    void afterLoadValueObject(PersistenceEvent event) throws Exception;
    void afterRetrieveValueObject(PersistenceEvent event) throws Exception;
    void afterUpdate(PersistenceEvent event) throws Exception;
    void beforeDelete(PersistenceEvent event) throws Exception;
    void beforeInsert(PersistenceEvent event) throws Exception;
    void beforeUpdate(PersistenceEvent event) throws Exception;
    void start();
    void transferData(PersistenceEvent event);
    void updateRequired(PersistenceEvent event) throws Exception;
}
```

**Nunca implemente essa interface diretamente.** Estenda `PersistenceEventAdapter` (mesmo pacote), que já implementa todos os métodos com corpo vazio (e `transferData` chamando `ValueObjectManager.getSingleton().updateValueObject(...)`) — você sobrescreve só o que precisa.

## 2. Exemplo real mínimo

```java
public class TgfcabListener extends PersistenceEventAdapter {
    private static final long serialVersionUID = -709324860571447822L;

    @Override
    public void afterDelete(PersistenceEvent event) throws Exception {
        JdbcWrapper jdbc = event.getJdbcWrapper();
        if (!FoxUtil.temCheckoutInstalado(jdbc)) return;
        DynamicVO vo = (DynamicVO) event.getVo();
        if (!BigDecimalUtil.isNullOrZero(vo.asBigDecimal("IDPONTUACAOPARCERIA"))) {
            BigDecimal nunota = vo.asBigDecimal("NUNOTA");
            BigDecimal codEmp = vo.asBigDecimal("CODEMP");
            BigDecimal codpdv = LigacaoCheckoutHelper.getCodPdv(jdbc, nunota);
            LityHelper.requestCancelPonts(codpdv, codEmp, vo.asBigDecimal("IDPONTUACAOPARCERIA"));
        }
    }
}
```
Padrão: pegue `event.getJdbcWrapper()` e `event.getVo()` (cast para `DynamicVO`), leia campos via `asBigDecimal`/`getProperty`, e chame a lógica de negócio.

## 3. Como vincular o listener à entidade/tabela

É via **XML de metadados do dicionário de dados** (descritor da entidade, pasta `dwfdata/dd/...` do módulo) — não anotação Java, não registro programático:
```xml
<entity name="ColetaItemCotacao" main-object="ColetaItemCotacao" commit-type="D">
   <runtime max-results="500" timeout="20" load-on-find="true" />
   <event-listener class="br.com.sankhya.cotacao.model.entitylisteners.ColetaItemCotacaoListener"/>
</entity>
```

- `<event-listener>` deve ser filho direto de `<entity>` (validado em `EventListenerElement.java`, que lança `SAXException` se não for).
- Atributos opcionais `exclude-methods="..."` / `include-methods="..."` restringem quais métodos do listener o `EventDispatcher` efetivamente chama.
- **Apenas 1 `<event-listener>` por `<entity>`** — `EventDispatcher` lança `IllegalStateException("Foi definido mais de um event-listener para a entidade...")` se houver mais de um.
- Existe também um `event-listener` no nível de `<metadata-provider>` (listener default para toda uma fonte de dados, ex. `br.com.sankhya.modelcore.dwfdata.DynamicEntityLoader`), mas para lógica de negócio específica use sempre o nível de `<entity>`.

## 4. Como abortar a operação (bloquear insert/update/delete)

Lançar qualquer `Exception` dentro de um método `before*`/`after*` propaga via `EventDispatcher`:
```java
} catch (Throwable e) {
    ...
    PersistenceException.throwMe(e);
}
```
`PersistenceException.throwMe` relança como `br.com.sankhya.jape.PersistenceException` (ou propaga se já for uma), interrompendo o commit/flush — a mensagem chega até a tela do usuário.

**Padrão recomendado:** lance diretamente `throw new br.com.sankhya.jape.PersistenceException("mensagem amigável")` dentro de `beforeInsert`/`beforeUpdate`/`beforeDelete` para bloquear a operação com uma mensagem clara. Use `PersistenceError` (RuntimeException, mesmo pacote) apenas para erros de infraestrutura/irrecuperáveis, não para validação de negócio.

## 5. Equivalente sem Java: Regra de Negócio por Trigger (TSIRGB)

Existe um mecanismo de "evento" baseado em trigger genérica + tabela de metadados, para quando a lógica deve rodar em PL/SQL puro (ver também `sankhya-objetos-banco` para o formato `.xsql`):

- Templates: `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/helper/gerenciaobjeto/TRG_DSP_GENERICA_AFTER.sql` e `TRG_DSP_GENERICA_BEFORE.sql` — placeholders (`--TABELA`, `--P_TABELA`, `--GET_NEW`, `--GET_OLD`) substituídos em runtime.
- A trigger física é **genérica** (uma só, reaplicada por tabela via placeholder) e, em cada INSERT/UPDATE/DELETE, consulta `TSIRGB` (tabela de regras de negócio) filtrando por `TABELA`, `MOMENTOEXEC` ('A'=After/'B'=Before) e flags `INSERIR`/`ATUALIZAR`/`DELETAR`, `ATIVO='S'`:
  ```sql
  FOR CUR_TSIRGB in (SELECT NOMEREGRA, CODRGB FROM TSIRGB
                      WHERE ATIVO='S' AND INSERIR='S' AND TABELA=P_TABELA AND MOMENTOEXEC='A' ORDER BY ORDEM)
  LOOP
      P_SQL := 'BEGIN ' || CUR_TSIRGB.NOMEREGRA || '(); END;';
      EXECUTE IMMEDIATE P_SQL;
  END LOOP;
  ```
- **Não se escreve uma trigger nova por tabela** — registra-se uma linha em `TSIRGB` apontando a procedure a executar.
- Para abortar a operação no lado banco, use `RAISE_APPLICATION_ERROR(-20000, msg)` dentro da procedure cadastrada — equivalente ao `PersistenceException` do lado Java.

## 6. Passo a passo resumido

1. Criar classe Java `extends PersistenceEventAdapter` em um pacote `...model.entitylisteners` ou `...listeners`, com `serialVersionUID` (é `Serializable`).
2. Sobrescrever só os métodos de interesse, usando `event.getVo()`/`event.getJdbcWrapper()`.
3. Para bloquear a operação, `throw new br.com.sankhya.jape.PersistenceException("mensagem")` dentro do método `before*`.
4. Registrar `<event-listener class="pacote.Classe"/>` como filho direto de `<entity>` no XML do dicionário (`dwfdata/dd/...`) — só um por entidade.
5. Se precisar de um evento em PL/SQL puro sem Java, cadastre uma linha em `TSIRGB` em vez de escrever uma trigger nova.
6. Compilar/empacotar o módulo e reiniciar a aplicação para o `MetaDataLoader` carregar o novo descritor e instanciar o listener.
