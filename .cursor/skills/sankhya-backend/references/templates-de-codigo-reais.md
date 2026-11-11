# Templates de código reais (prontos para adaptar)

Extraídos e selecionados de ~25 projetos reais de clientes (`Sk-Java/workspace`), escolhendo os exemplos mais limpos de cada padrão — nenhum projeto único é 100% livre de anti-padrões, então estes templates combinam a melhor parte de cada fonte. Para a lista de anti-padrões a evitar, ver `references/padroes-reais-e-antipadroes.md` e a skill `revisao-fonte-snk`.

## 1. Par Botão + Job Agendado compartilhando um Helper (padrão recomendado de separação de responsabilidade)

Fonte: `MotorVendas/src/br/com/dm/acao/BtnExportaLote.java` + `.../schedule/ExportaLoteScheduled.java`.

```java
// Botão de Ação (disparo manual pela tela)
package br.com.dm.acao;

import java.math.BigDecimal;
import br.com.dm.helper.LoteExportacaoHelper;
import br.com.sankhya.extensions.actionbutton.AcaoRotinaJava;
import br.com.sankhya.extensions.actionbutton.ContextoAcao;
import br.com.sankhya.extensions.actionbutton.Registro;
import br.com.sankhya.jape.EntityFacade;
import br.com.sankhya.jape.dao.JdbcWrapper;
import br.com.sankhya.modelcore.util.EntityFacadeFactory;

public class BtnExportaLote implements AcaoRotinaJava {
    public void doAction(ContextoAcao contexto) throws Exception {
        Registro[] registros = contexto.getLinhas();
        if (registros == null || registros.length == 0) {
            throw new Exception("É necessário selecionar no mínimo 1 linha!");
        }
        EntityFacade dwf = EntityFacadeFactory.getDWFFacade();
        JdbcWrapper jdbc = dwf.getJdbcWrapper();

        LoteExportacaoHelper helper = new LoteExportacaoHelper(dwf, jdbc);
        for (Registro registro : registros) {
            BigDecimal codEmpresa = (BigDecimal) registro.getCampo("CODEMP");
            helper.processarLote(codEmpresa);
        }
        helper.gerarRelatorio();
        helper.enviarRelatorio();
    }
}
```

```java
// Job Agendado equivalente (disparo automático, mesma lógica de negócio reaproveitada)
package br.com.dm.schedule;

import br.com.dm.helper.LoteExportacaoHelper;
import br.com.dm.helper.RegistroLogMotorHelper;
import br.com.sankhya.jape.EntityFacade;
import br.com.sankhya.jape.dao.JdbcWrapper;
import br.com.sankhya.modelcore.util.EntityFacadeFactory;
import org.cuckoo.core.ScheduledAction;
import org.cuckoo.core.ScheduledActionContext;

public class ExportaLoteScheduled implements ScheduledAction {
    public void onTime(ScheduledActionContext ctx) {
        EntityFacade dwf = null;
        JdbcWrapper jdbc = null;
        try {
            dwf = EntityFacadeFactory.getDWFFacade();
            jdbc = dwf.getJdbcWrapper();
            LoteExportacaoHelper helper = new LoteExportacaoHelper(dwf, jdbc);
            helper.processarLote();
            helper.gerarRelatorio();
            helper.enviarRelatorio();
        } catch (Exception e) {
            RegistroLogMotorHelper.error("EXPPLAN", e);
        } finally {
            JdbcWrapper.closeSession(jdbc);
        }
    }
}
```
**Por que copiar este padrão**: toda a lógica de negócio fica isolada em `LoteExportacaoHelper`, reutilizada pelo botão (manual) e pelo job (automático) sem duplicar código. Ao criar um par Botão+Job, siga esta estrutura.

## 2. Criar cabeçalho/itens de nota respeitando regras de negócio (CACHelper)

Fonte: `GerarPedidos/src/br/com/perpetua/pedido/GerarPedido.java`. **Nunca insira diretamente em `TGFCAB`/`TGFITE`** — use `CACHelper`, que aplica todas as regras de negócio (numeração, TOP, validações fiscais) da Central de Vendas/Compras:

```java
import br.com.sankhya.jape.vo.PrePersistEntityState;
import br.com.sankhya.modelcore.auth.AuthenticationInfo;
import br.com.sankhya.modelcore.comercial.BarramentoRegra;
import br.com.sankhya.modelcore.comercial.centrais.CACHelper;
import br.com.sankhya.jape.util.JapeSessionContext;

CACHelper cacHelper = new CACHelper();
AuthenticationInfo auth = AuthenticationInfo.getCurrent();
JapeSessionContext.putProperty("br.com.sankhya.com.CentralCompraVenda", Boolean.TRUE);

PrePersistEntityState cabPreState = PrePersistEntityState.build(ewf, "CabecalhoNota", pedidoVO);
BarramentoRegra bRegrasCab = cacHelper.incluirAlterarCabecalho(auth, cabPreState);
DynamicVO cabecalhoVO = bRegrasCab.getState().getNewVO();

cacHelper.incluirAlterarItem(cabecalhoVO.asBigDecimal("NUNOTA"), auth, itensPedido, true);
```

Para um **UPDATE simples** por PK (sem passar pelas regras completas de nota), use a API fluente mais curta:
```java
import br.com.sankhya.jape.wrapper.JapeFactory;
import br.com.sankhya.modelcore.util.DynamicEntityNames;

JapeFactory.dao(DynamicEntityNames.CABECALHO_NOTA)
    .prepareToUpdateByPK(nuNota)
    .set("AD_GERADO", "S")
    .update();
```

## 3. Transação multi-etapas atômica (JapeSession.TXBlock)

Fonte: `GerarTransferenciaSPARK/src/br/com/spark/transferencia/GerarTransferencia.java`. Use quando várias operações (ex.: nota de saída + nota de entrada) precisam ser tudo-ou-nada:

```java
import br.com.sankhya.jape.core.JapeSession;
import br.com.sankhya.jape.core.JapeSession.SessionHandle;
import br.com.sankhya.modelcore.MGEModelException;

SessionHandle hnd = null;
try {
    hnd = JapeSession.open();
    hnd.execWithTX(new JapeSession.TXBlock() {
        public void doWithTx() throws Exception {
            // múltiplas operações de negócio aqui dentro — tudo comita ou tudo reverte junto
        }
    });
} catch (Exception e) {
    MGEModelException.throwMe(e); // propaga corretamente para a UI (rollback visível ao usuário)
} finally {
    JapeSession.close(hnd);
}
```
**Nunca** faça `catch (Exception e) { e.printStackTrace(); }` dentro do `TXBlock` ou em loops internos sem relançar — isso mascara falha de negócio em produção (anti-padrão confirmado recorrente, ver `padroes-reais-e-antipadroes.md`). Sempre termine propagando via `MGEModelException.throwMe(e)`.

## 4. Login de serviço em Job Agendado (quando a regra exige usuário autenticado)

Fonte: `BaixaAutomatica/src/br/com/sankhya/rm/baixa_new/BaixaFinanceiro.java`. Um `ScheduledAction` roda sem usuário logado — se a lógica chama `CACHelper`/`BaixaHelper` ou qualquer API que dependa de `AuthenticationInfo.getCurrent()`, monte o contexto manualmente:

```java
import br.com.sankhya.modelcore.auth.AuthenticationInfo;
import br.com.sankhya.jape.util.JapeSessionContext;

DynamicVO usuVO = (DynamicVO) ewf.findEntityByPrimaryKeyAsVO(DynamicEntityNames.USUARIO, BigDecimal.valueOf(CODUSU_SERVICO));
AuthenticationInfo authInfo = new AuthenticationInfo(usuVO.asString("NOMEUSU"),
        usuVO.asBigDecimal("CODUSU"), usuVO.asBigDecimal("CODUSU"), 0);
authInfo.makeCurrent();
JapeSessionContext.putProperty("usuario_logado", authInfo.getUserID());
JapeSessionContext.putProperty("authInfo", authInfo);
```
Use um usuário de serviço dedicado (não um usuário real de operador) para `CODUSU_SERVICO`.

## 5. Listener: bloquear exclusão com validação de regra de negócio

Fonte: `MovimentaEstoque/src/br/com/allure/transferencia/listeners/DelecaoTransfencia.java`:

```java
import br.com.sankhya.util.troubleshooting.SKError;
import br.com.sankhya.util.troubleshooting.TSLevel;

@Override
public void beforeDelete(PersistenceEvent eve) throws Exception {
    DynamicVO cabVO = (DynamicVO) eve.getVo();
    String statusNota = NativeSql.getString("STATUSNOTA", "TGFCAB", "NUNOTA = " + cabVO.asBigDecimal("AD_NUNOTAENT"));
    if ("L".equals(statusNota)) {
        throw (Exception) SKError.registry(TSLevel.ERROR, "ORIGEM_MODULO",
            new Exception("Não foi possível deletar: o documento vinculado está confirmado."));
    }
}
```
`SKError.registry(TSLevel.ERROR, "ORIGEM", new Exception(msg))` é preferível a `throw new Exception(msg)` cru — fica rastreável no troubleshooting do servidor.

## 6. Listener: comparar estado novo vs. antigo + checar permissão por campo customizado

Fonte: `ZAPI/src/br/com/zapi/validanegociacao/ValidaTipoNegociacao.java`:

```java
@Override
public void beforeUpdate(PersistenceEvent event) throws Exception {
    DynamicVO vo = (DynamicVO) event.getVo();
    DynamicVO oldVo = (DynamicVO) event.getOldVO();

    BigDecimal userID = AuthenticationInfo.getCurrent().getUserID();
    DynamicVO usuario = (DynamicVO) dwfFacade.findEntityByPrimaryKeyAsVO("Usuario", userID);
    boolean podeAlterar = "S".equals(usuario.asString("AD_PERMITEALTERAR"));

    if (!podeAlterar && estadoMudouDeConfirmadoParaAPrazo(vo, oldVo)) {
        throw new Exception("<h1 style=\"color:red\">Não é possível alterar esse campo em um documento confirmado!</h1>");
    }
}
```
`event.getVo()` é o estado novo; `event.getOldVO()` é o estado anterior — use essa comparação para detectar transições específicas (não apenas "o campo mudou", mas "mudou de X para Y").

## 7. Listener: espelhar entidade filha em outra tabela do core (CRUD completo)

Fonte: `Finimp/src/br/com/polyvox/listeners/OutrasDespesas.java` — padrão para quando uma entidade de add-on precisa manter um registro espelho em `Financeiro`, `Estoque` etc.:

```java
@Override
public void beforeInsert(PersistenceEvent ctx) throws Exception {
    DynamicVO despesasVO = (DynamicVO) ctx.getVo();
    DynamicVO finVO = (DynamicVO) ewf.getDefaultValueObjectInstance(DynamicEntityNames.FINANCEIRO);
    finVO.setProperty("CODEMP", despesasVO.asBigDecimal("CODEMP"));
    finVO.setProperty("CODPARC", despesasVO.asBigDecimal("CODPARC"));
    finVO.setProperty("VLRDESDOB", despesasVO.asBigDecimal("VLRDESDOB"));
    finVO.setProperty("RECDESP", BigDecimal.valueOf(-1));
    // ... demais campos obrigatórios da entidade Financeiro
    PersistentLocalEntity ple = ewf.createEntity(DynamicEntityNames.FINANCEIRO, (EntityVO) finVO);
    DynamicVO financeiro = (DynamicVO) ple.getValueObject();
    despesasVO.setProperty("NUFIN", financeiro.asBigDecimal("NUFIN")); // propaga a FK de volta
}

@Override
public void beforeUpdate(PersistenceEvent ctx) throws Exception {
    DynamicVO despesasVO = (DynamicVO) ctx.getVo();
    JapeFactory.dao(DynamicEntityNames.FINANCEIRO)
        .prepareToUpdateByPK(despesasVO.asBigDecimal("NUFIN"))
        .set("CODPARC", despesasVO.asBigDecimal("CODPARC"))
        .set("VLRDESDOB", despesasVO.asBigDecimal("VLRDESDOB"))
        .update();
}

@Override
public void beforeDelete(PersistenceEvent ctx) throws Exception {
    DynamicVO despesasVO = (DynamicVO) ctx.getVo();
    ewf.removeEntity(DynamicEntityNames.FINANCEIRO, new Object[]{ despesasVO.asBigDecimal("NUFIN") });
}
```
Padrão: `getDefaultValueObjectInstance` (VO em branco com defaults do dicionário) → `setProperty` campo a campo → `createEntity` no insert; `JapeFactory.dao(...).prepareToUpdateByPK(pk).set(...).update()` no update (mais leve que reconstruir o VO); `removeEntity(ENTIDADE, new Object[]{pk})` no delete. Use `JapeSessionContext.putProperty("flag", true/false)` como guarda se a entidade filha também disparar eventos que poderiam re-tocar o pai (evita recursão).

## 8. Reconciliação de relação N:N via busca dinâmica (FinderWrapper)

Fonte: `ProdutoAlternativo/src/br/com/asmtech/cadastropa/Reflexiva.java` — padrão para manter consistência de uma tabela de associação simétrica (ex.: produto alternativo A↔B):

```java
import br.com.sankhya.jape.util.FinderWrapper;
import com.sankhya.util.CollectionUtils;

StringBuilder where = new StringBuilder();
where.append(" this.CODPROD = ").append(codProd)
     .append(" And this.CODPRODALT = ").append(codProdAlternativo);
FinderWrapper finder = new FinderWrapper(DynamicEntityNames.PRODUTO_ALTERNATIVO, where.toString());
Collection existente = dwfFacade.findByDynamicFinderAsVO(finder);

if (CollectionUtils.isEmpty(existente)) {
    EntityVO novo = dwfFacade.getDefaultValueObjectInstance(DynamicEntityNames.PRODUTO_ALTERNATIVO);
    ((DynamicVO) novo).setProperty("CODPROD", codProd);
    ((DynamicVO) novo).setProperty("CODPRODALT", codProdAlternativo);
    dwfFacade.createEntity(DynamicEntityNames.PRODUTO_ALTERNATIVO, novo);
}
```
`FinderWrapper(entidade, whereClause)` + `findByDynamicFinderAsVO` é a forma correta de busca dinâmica por critério (equivalente a um WHERE orientado a objeto), evitando SQL bruto. Sempre cheque `CollectionUtils.isEmpty(...)` antes de criar, para não duplicar o vínculo.

## 9. Procedure PL/SQL chamada por Botão STP / Regra de Confirmação

Fonte: `Sql_objects_ALL/REGRA_NEGOCIO_CONFIRMACAO_stp_altpedfat_bomdia.sql` — convenção real de assinatura (NUNOTA de entrada + 3 parâmetros `OUT` fixos lidos pelo framework via `EXECPARAMS`):

```sql
CREATE OR REPLACE PROCEDURE stp_nome_da_regra (
   p_nunota      int,
   p_sucesso     out varchar,
   p_mensagem    out varchar,
   p_codusulib   out int)
AS
  v_codemp tsiemp.codemp%type;
BEGIN
  p_sucesso := 'S';

  BEGIN
    SELECT codemp INTO v_codemp FROM tgfcab WHERE nunota = p_nunota AND statusnota <> 'L';
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20001, 'Erro: Nota ' || p_nunota || ' nao encontrada ou ja confirmada.');
  END;

  -- ... lógica de negócio em etapas, cada uma com seu próprio bloco BEGIN/EXCEPTION e código de erro numerado ...

EXCEPTION
  WHEN OTHERS THEN
    RAISE_APPLICATION_ERROR(-20010, 'Erro Fatal na Procedure stp_nome_da_regra: ' || SQLERRM);
END;
```
Convenção: prefixo `stp_`, parâmetro de entrada `p_nunota` (ou PK relevante), sempre os 3 `OUT` (`p_sucesso`, `p_mensagem`, `p_codusulib`), blocos `BEGIN/EXCEPTION` segmentados por etapa com códigos `RAISE_APPLICATION_ERROR` numerados sequencialmente (facilita rastrear qual etapa falhou), e um `WHEN OTHERS` final capturando qualquer coisa não prevista com `SQLERRM` incluído na mensagem (nunca omita `SQLERRM` no catch genérico, ou a causa real se perde).
