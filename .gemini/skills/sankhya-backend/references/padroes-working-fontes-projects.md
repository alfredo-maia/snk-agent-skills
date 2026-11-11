# Padrões reais adicionais — varredura de `Sankhya\Working` e `Fontes\projects`

Extraído de ~90 pastas de projetos de clientes adicionais (além dos ~360 arquivos já cobertos em `Sk-Java/workspace`). Cobre domínios de negócio não vistos antes: logística/conferência de carga, CT-e/MDF-e, bloqueio de crédito/cobrança, plugins de marketplace via reflection, e nuances novas de padrões já catalogados.

## 1. Auditoria "write-through" via segunda entidade dentro do próprio listener

Em vez de só validar/bloquear, um listener de item pode gravar uma linha espelho em tabela de log a cada evento, carimbando usuário/timestamp — trilha de auditoria granular por item (não só por nota):

```java
EntityFacade dwfEntityFacade = EntityFacadeFactory.getDWFFacade();
DynamicVO logVO = (DynamicVO) dwfEntityFacade.getDefaultValueObjectInstance("LOGTGFCOI2");
logVO.setProperty("NUCONF", vo.asBigDecimal("NUCONF"));
logVO.setProperty("CODUSUCONF", usuarioLogado);
logVO.setProperty("DHCONF", dtNow);
dwfEntityFacade.createEntity("LOGTGFCOI2", (EntityVO) logVO);
```
Visto em conferência de carga (ItensConferidosListener). Use este padrão quando o requisito for "saber quem conferiu cada item e quando", não apenas o estado final.

## 2. Fluxo de alçada/liberação com TX autônoma + cancelamento controlado + popup no cliente

Mecanismo genuíno de aprovação de UI, diferente de RELPARMTOP (flag) e SKError.registry (só bloqueia):

```java
JapeSession.execWithAutonomousTX(new JapeSession.NewTXBody() {
    public Object run() throws Exception {
        PersistentLocalEntity persistent = dwfEntityFacade2.createEntity("LiberacaoLimite", (EntityVO) libVO);
        return null;
    }
});
ServiceContext.getCurrent().addClientEvent(eventId, LiberacaoAlcadaHelper.buildXMLLiberacoesPendentes(liberacoesSolicitadas));
throw new ServiceCanceledException();
```
A liberação pendente é persistida numa transação autônoma (sobrevive ao cancelamento que vem a seguir), depois `addClientEvent` dispara um popup de aprovação no cliente Sankhya-W e `ServiceCanceledException` interrompe a gravação original. Use quando precisar de um fluxo de "pedir aprovação de alçada antes de permitir a alteração", não apenas bloquear.

## 3. Job runner customizado via interface própria do integrador (não ScheduledAction nativo)

Alguns integradores (ex. "handz") têm um framework de job próprio (`IModuloJava`) com transação manual e propagação de contexto via `JapeSessionContext`:

```java
public class ProcessaConfirmacao implements IModuloJava {
    public boolean isTransactionManual() { return true; }
    public void execute(ServiceContext ctx) throws Exception {
        JapeSessionContext.putProperty("usuario_logado", auth.getUserID());
        JapeSessionContext.putProperty("usuarioVO", usuarioVO);
        ...
    }
}
```
Se o projeto do cliente já usa esse framework, siga a convenção existente em vez de forçar `ScheduledAction` nativo.

## 4. Regra de recálculo fiscal pós-frete com flag de sessão anti-reentrância

```java
boolean confirmando = JapeSession.getPropertyAsBoolean("CabecalhoNota.confirmando.nota", Boolean.FALSE).booleanValue();
if (!confirmando) {
    executeProcedure(nuNota, dwfEntityFacade);
    ImpostosHelpper impostosHelper = new ImpostosHelpper();
    impostosHelper.carregarNota(cabVO);
    impostosHelper.totalizarNota(nuNota);
}
```
Combina `Regra` + procedure + `ImpostosHelpper.carregarNota/totalizarNota`, guardado por uma flag de sessão booleana para não reexecutar durante confirmação de nota.

## 5. Flag de bypass de regra por "usuário substituto/executante" (variante de RELPARMTOP)

Diferente de feature-flag por TOP: aqui a flag de sessão libera a trava quando quem está operando é um usuário substituto cadastrado para aquele executante original:

```java
boolean substExecutante = JapeSession.getPropertyAsBoolean(
    "mgeos.inativar.usuario.substituir.executante", Boolean.valueOf(false)).booleanValue();
if (atrasoDetectado && !substExecutante) {
    // bloqueia
}
```
Visto em bloqueio de nota por atraso de pagamento (análogo a limite de crédito nativo, mas para atraso financeiro).

## 6. Segunda superfície de SQL concatenado: `ContextoAcao.getQuery().update()`

O anti-padrão de SQL concatenado já é catalogado via `NativeSql`, mas há uma segunda API igualmente vulnerável dentro do framework de Botão de Ação:

```java
String sql = "UPDATE AD_PPMVIAGENS SET KMFINAL = " + kmFinal + " WHERE NUVIAGEM = " + nuViagem;
contexto.getQuery().update(sql);
```
Ao revisar `AcaoRotinaJava`, cheque tanto `NativeSql` quanto `ContextoAcao.getQuery()` por concatenação direta.

## 7. Integração CT-e/MDF-e via DF-e (Distribuição de Documentos Fiscais) — domínio fiscal de transporte

Padrão rico não coberto antes:
```java
byte[] compressedData = Base64Impl.decode(conteudoDocZip);
GZIPInputStream gis = new GZIPInputStream(new ByteArrayInputStream(compressedData));
Document doc = XMLUtils.buildDocumentFromStream(gis);
```
- Retorno do lote da SEFAZ vem **gzip + base64** — sempre descompactar antes de parsear XML.
- Resolução de "papel" da empresa no CT-e (Tomador/Remetente/Expedidor/Recebedor/Destinatário) por comparação de CNPJ contra 5 elementos XML diferentes.
- **Resiliência por documento**: dentro do loop de processamento do lote, um catch grava o documento com erro em `DocumentoNaoProcessadoMDe` para reprocessar depois, em vez de abortar o lote inteiro — diferente do catch-engole já catalogado (aqui é um padrão correto de resiliência, não falha silenciosa).
- `JapeSession.TXBlock` com classe anônima dentro do loop, por documento.
- Mapeamento manual de ~15 variações de tag ICMS (`ICMS00`...`ICMS900`) via `XMLUtils.SimpleXPath` para extrair imposto do XML da NFe.
- Uso de `RELPARMTOP` como **validação obrigatória** (bloqueia se a TOP não está configurada), não apenas feature-flag opcional:
```java
Collection<DynamicVO> params = dwfEntityFacade.findByDynamicFinderAsVO(
    new FinderWrapper("RELPARMTOP", "this.NURELPARM = 15 AND this.APLICACAO = 'C' AND this.CODTIPOPER = ?", ...));
if (params == null || params.size() == 0) throw new Exception("TOP não configurada para emissão de CT-e");
```

## 8. Framework de plugin registrado em banco (reflection por módulo+classe) para múltiplos tipos de extensão

Visto num add-on de marketplace de terceiros (UDI Link), mas é um padrão de arquitetura reaproveitável: tabelas dedicadas por tipo de extensão, cada uma resolvendo uma classe Java dinamicamente:
- `UDKWSE` (webservice: `CODMODULO`+`CLASSE`)
- `UDKBTA` (botão de ação: `CODMODULO`+`CLASSE`)
- `UDKCBK` (callback por evento: `EVENTO`+`CODMODULO`+`CLASSE`+`ATIVO`)
- `UDKROT` (job/rotina: `CLASSE`+`LIMTENTATIVA`)
- `UDKVAR` (variável de configuração tipada: `VINTEIRO/VDECIMAL/VTEXTO/VDATA/VDROPDOWN/VQUERY/VCLASSE/VMODULO/VBOOLEANO`)
- `UDKFMG` (fila própria com `DATA64` CLOB, `TENTATIVA`, `STATUS`)
- `UDKLOG` (log estruturado com `PAYLOAD`/`RETORNO`/`STACKTRACE`/`REPORTED`)

Mais granular que o "job genérico configurável por metadado" já catalogado — cobre REST endpoint, botão, callback de evento e job, todos resolvidos por reflection a partir de registro em banco. Útil como referência ao desenhar um add-on que precisa ser extensível por configuração, não só por código.

### 8.1 Pivô de configuração EAV em view

```sql
CREATE OR REPLACE VIEW UDKMKT AS
SELECT CODPROJ AS CODMKT, DESCRPROJ AS NOME,
  (SELECT VINTEIRO FROM UDKVAR VAR WHERE CHAVE='MODELONOTA' AND VAR.CODPROJ=PRJ.CODPROJ) AS MODELONOTA
FROM UDKPRJ PRJ WHERE ISMARKETPLACE='S'
```
Padrão de "pivotar" uma tabela chave/valor (EAV) em colunas de configuração via subqueries correlacionadas repetidas — alternativa a ler parâmetros direto de `TSIPAR`/`UDKVAR` linha a linha.

## 9. Gadget de orçado x realizado com rateio por centro de custo/natureza

```sql
ROUND(SNK_DIVIDIR_ORC((ORC.SETE + REL.SETE), ORC.SETE), 2) * 100 AS PERC
...
SUM(ROUND(((RAT.PERCRATEIO/100) * (CASE WHEN FIN.VLRBAIXA > 0 THEN FIN.VLRBAIXA ELSE FIN.VLRDESDOB END)), 2)) AS VLRBAIXA
```
`SNK_DIVIDIR_ORC` é função nativa de divisão protegida contra zero — prefira-a a `CASE WHEN divisor = 0 THEN 0 ELSE ... END` manual em SQL de gadget/relatório financeiro. O rateio por `TGFRAT` (percentual) com fallback via `NOT EXISTS` para lançamento sem rateio é o padrão real para orçamentário x realizado.

Ver também `sankhya-dashboards/references/formato-xml-do-gadget.md` seção 11 para o `simple-value` como banner HTML.

## 10. Motor de retry genérico via contador em campo de extensão + corte automático no finder

Padrão reusável para qualquer reprocessamento assíncrono (ex. reenvio de venda, reprocessamento de entrada), mais específico que o "job genérico configurável por metadado" já catalogado:

```java
BigDecimal limiteTentativas = NativeSql.getBigDecimal("INTEIRO", "TSIPAR", "CHAVE='AD_QTDTENTMOTOR'"); // fallback hardcoded se não configurado
// finder só retorna registros com AD_TENTMOTOR < limiteTentativas
for (DynamicVO item : itensPendentes) { // até 50 por ciclo
    try {
        processar(item);
    } catch (Exception e) {
        JapeFactory.dao(entidade).prepareToUpdateByPK(item.getPK())
            .set("AD_TENTMOTOR", item.asBigDecimal("AD_TENTMOTOR").add(BigDecimal.ONE))
            .update();
    }
}
```
A nota "morre" sozinha ao esgotar tentativas — basta ficar fora do finder (`AD_TENTMOTOR < limite`), sem precisar de uma coluna de status adicional dedicada a "desistiu".

**Anti-padrão de segurança relacionado**: logar o header `Authorization: Basic <token>` em claro numa tabela de log de debug customizada (`RegistrarLog.registraLog("Authorization: Basic " + token, ...)`) — diferente do "credencial hardcoded" já catalogado (aqui a credencial é **logada em runtime**, não hardcoded no código-fonte, mas o risco de exposição é o mesmo se alguém tiver acesso à tabela de log).

## 11. Orquestração de fila com máquina de estados + camada de reconciliação ("auto-cura")

Arquitetura de resiliência completa, bem mais rica que "job genérico" ou "FinderWrapper para reconciliação N:N":

1. **`EtapaProcesso`** (enum) — cada etapa conhece sua próxima etapa e fabrica seu processador via `Supplier` (Factory Method). Um bloco `static {}` valida, na carga da classe, que toda `proximaEtapa` aponta para uma etapa existente — fail-fast que evita uma etapa desconhecida travar silenciosamente em produção.
2. **Orquestrador** — por ciclo: processa até 50 itens da fila, destrava itens presos em status intermediário há mais de N minutos, reserva o próximo item pendente atomicamente, executa o processador da etapa dentro de `JapeSession.execWithAutonomousTX`, e avança para a próxima etapa (ou marca concluído se não houver próxima).
3. **Reconciliador** (Strategy) — camada separada de "nível 2": cada implementação varre um cenário específico de inconsistência (nota sem lote, devolução sem confirmar, pedido órfão) e reenfileira o item. Regra de contrato importante: toda mutação passa por um helper com `FOR UPDATE WAIT 5` + transação autônoma — **nunca** abrir transação direta na sessão JDBC compartilhada entre reconciliadores do mesmo ciclo, para não contaminar o próximo reconciliador com transação pendente; cada reconciliador deve ser idempotente e seguro a ciclos sobrepostos.

Use esta arquitetura como referência ao desenhar qualquer motor de fila assíncrona que precise sobreviver a falhas parciais sem intervenção manual constante.

## 12. BFF (Backend-for-Frontend) para API legada do Sankhya (`service.sbr` + JSESSIONID)

Padrão de integração genuinamente diferente do OAuth2 do API Gateway moderno (ver `sankhya-api-gateway`): um backend intermediário (ex. NestJS) autentica contra o endpoint legado `/mge/service.sbr?serviceName=MobileLoginSP.login&outputType=json` com usuário/senha de operador, cacheia o `jsessionid` em memória com TTL (ex. 10 min), e usa esse cookie em todas as chamadas subsequentes (`CRUDServiceProvider.loadRecords`). Se a resposta vier com `status==='3'`, invalida a sessão em memória e força novo login na próxima chamada.

**Regra de segurança implícita**: o front-end (React/SPA) nunca fala com o Sankhya diretamente — só chama o backend intermediário, que é quem guarda a credencial Sankhya (variável de ambiente) e a sessão. Nunca exponha usuário/senha do Sankhya direto num front-end.

## 13. Configuração de integração externa 100% data-driven (sem nenhuma credencial no código)

Padrão mais maduro que os "3 stacks REST" já catalogados: URL, client_id/secret, API key e flag de ambiente (homologação/produção) vêm de uma tabela de configuração própria (ex. `AD_CONFAPI`, com campo `HOMOLOG` 'S'/'N' escolhendo entre `URLCONEXAOHM`/`URLCONEXAO`), e os endpoints individuais ficam numa tabela separada buscada por nome do serviço (`NOMESERVICO = 'Token'`/`'Relatório'`). Permite trocar ambiente/endpoint via tela, sem redeploy. Toda chamada e resposta JSON são persistidas numa tabela de log própria dentro de uma transação autônoma (não quebra a transação principal se o log falhar).

Ao desenhar uma integração externa nova, prefira este padrão (config em tabela) a hardcode ou a arquivo de properties estático, especialmente se o cliente tem múltiplos ambientes (HM/PROD) geridos pela própria equipe de negócio.

## 14. Geração de chave via `STP_KEYGEN_TGFNUM` fora do Jape (bypass de ORM)

Existe, e é usado em produção, um padrão de obter NUNOTA/CODPARC chamando diretamente a procedure nativa `STP_KEYGEN_TGFNUM` via `CallableStatement` cru, combinado com INSERT direto em TGFCAB/TGFITE/TGFPAR — bypass total do Jape/EntityFacade. **Isso é arriscado** (contorna toda validação de regra de negócio que passaria por `CACHelper`/EntityFacade) — ao encontrar esse padrão em código de cliente, trate como `[PONTO DE MUDANÇA]` em code review e pergunte se há razão específica para não usar `CACHelper` (ver `templates-de-codigo-reais.md` seção 2).

Variação do padrão de impersonação já catalogado: usar `BarramentoRegra.build(CentralFaturamento.class, "regrasConfirmacaoSilenciosa.xml", AuthenticationInfo.getCurrent())` + `ConfirmacaoNotaHelper.confirmarNota(...)` dentro de uma sessão com usuário de serviço + `ServiceContext` — um arquivo de regras de confirmação "silenciosa" nomeado, não apenas os genéricos `AuthenticationInfo`/`ServiceContext` já documentados.
