# Integrações externas reais (REST, SFTP, fila nativa, certificado digital)

Extraído de uma varredura ampla (~360 de ~408 candidatos reais do workspace de clientes). Cobre o que a documentação oficial não cataloga: como add-ons Sankhya reais integram com serviços externos (fintechs, e-commerce, SAP, prefeitura) e com o próprio mecanismo nativo de fila/e-mail do Sankhya.

## 1. Chamada REST externa — três stacks diferentes coexistem

- **OkHttp + Gson** (mais moderno, visto em integrações PIX, Mapa Papelaria): `OkHttpClient`, `Request.Builder().url(url).header("Authorization", bearer).build()`, `Gson().toJson(dto)` para serializar.
- **Apache `org.apache.commons.httpclient` (legado, HttpClient 3.x) + `org.json.JSONObject`**: visto em integrações financeiras (Zipdin/Renta/Telecontrol) — `PostMethod`, `httpClient.setConnectionTimeout(2000)`, resposta parseada com `new JSONObject(postMethod.getResponseBodyAsString())`.
- **`HttpURLConnection` puro** (sem lib nenhuma): visto em integrações simples/antigas (Mapa Papelaria `Http.java`, testes Basic Auth) — wrapper fino com suporte a proxy e fallback de `getErrorStream()` em caso de erro.

**Ao escrever integração REST nova**: prefira OkHttp+Gson (stack mais moderna observada); mas se o cliente já tem um padrão estabelecido com uma das outras duas, siga a convenção existente no projeto.

**Padrão de autenticação por empresa (multi-tenant)**: token/URL de API armazenados em configuração por empresa, resolvidos via helper (`Token.get(codEmp)`, `Token.getUrl(codEmp, "ENDPOINT_KEY")`) — nunca hardcode a URL/token no código, mesmo que pareça mais simples para uma POC.

**Anti-padrão real grave**: token de API ou credencial hardcoded direto na URL/string (`"?token=<TOKEN_REAL>"`, `"Basic " + new String(Base64.encode("user:senha"))`), frequentemente em classes nomeadas "Teste" mas deixadas dentro do pacote de produção, com risco real de ir para o deploy. Trate isso como `[PROBLEMA]` bloqueante em code review.

**Anti-padrão real**: chamada HTTP "fire and forget" — disparar a requisição e nunca ler `response.body()` nem checar `isSuccessful()`. Sempre leia e trate a resposta, mesmo que o resultado pareça não importar no momento.

## 2. SFTP (JSch) para troca de arquivo com parceiro externo

```java
import com.jcraft.jsch.JSch;
import com.jcraft.jsch.Session;
import com.jcraft.jsch.ChannelSftp;

JSch jsch = new JSch();
Session session = jsch.getSession(usuario, host, porta);
session.setPassword(senha);
session.connect();
ChannelSftp channel = (ChannelSftp) session.openChannel("sftp");
channel.connect();
Vector<ChannelSftp.LsEntry> entries = channel.ls(caminhoRemoto);
// baixar, processar, depois renomear/mover para evitar reprocessar
```
Padrão de idempotência real: após processar um arquivo baixado, renomeá-lo (ex. sufixo "OLD") em vez de apagar — evita reprocessamento em execuções futuras do job.

**Anti-padrão real grave**: credencial SFTP (usuário/senha) hardcoded no código-fonte, combinado com `session.setConfig("StrictHostKeyChecking", "no")` — desabilita verificação de host, ampliando o risco da credencial exposta. Sinalize ambos juntos como `[PROBLEMA]` de segurança.

## 3. E-mail via fila nativa do Sankhya (não SMTP/JavaMail direto)

Padrão dominante real para enviar e-mail de dentro de uma regra/job — **nunca** usar JavaMail direto; usar a fila de mensagens nativa:
```java
JapeFactory.dao(DynamicEntityNames.FILA_MSG)
    .create()
    .set("EMAIL", destinatario)
    .set("ASSUNTO", titulo)
    .set("MENSAGEM", mensagem.toCharArray())
    .set("TIPOENVIO", "E")
    .set("STATUS", "Pendente")
    .set("MAXTENTENVIO", BigDecimal.valueOf(3))
    .save();
```
A fila (`TMDFMG`) tem reprocessamento automático com `TENTENVIO`/`MAXTENTENVIO` (número de tentativas). Para anexar um arquivo, criar também uma `AnexoMensagem` (`TMDAMG`) e ligar via `TMDAXM` (tabela de associação fila↔anexo).

## 4. Impressão/relatório programático fora do fluxo de tela

Chamar diretamente o motor interno em vez do serviço de plataforma documentado em `sankhya-relatorios-ireport` é possível mas mais baixo nível:
```java
Report report = ReportManager.getInstance().getReport(BigDecimal.valueOf(NURFE), ewf);
JasperPrint jasperPrint = report.buildJasperPrint(params, jdbc.getConnection());
byte[] conteudo = PrintConversionService.getInstance().convert(jasperPrint, byte[].class);
PrintManager.getInstance().print(new PrintInfo(conteudo, DocTaste.JASPER, DocType.RELATORIO, ...));
```
Prefira `PlatformServiceFactory.getInstance().lookupService("@core:report.service")` (ver `sankhya-relatorios-ireport/references/cadastro-e-execucao.md`) quando possível — esse caminho mais baixo nível só é necessário para impressão física direta (ex. impressora fiscal/térmica), não para gerar e visualizar.

## 5. Boleto bancário via BoletoHelper nativo

```java
import br.com.sankhya.modelcore.comercial.BoletoHelper;

BoletoHelper.ConfiguracaoBoleto cfg = new BoletoHelper.ConfiguracaoBoleto();
cfg.setGerarNumeroBoleto(true);
cfg.setCodBco(codigoBanco);
cfg.setCodCtaBcoInt(codConta);
cfg.setFinanceirosSelecionados(nuFinArray);
BoletoHelper boletoHelper = new BoletoHelper();
boletoHelper.gerarBoleto(cfg);
byte[] boletoPDF = boletoHelper.getBoletosPDF();
```
API nativa — nunca monte boleto manualmente (linha digitável, código de barras) via código próprio; sempre passe pelo `BoletoHelper`.

## 6. NFS-e / certificado digital A1 (PKCS12)

Para emissão de NFS-e (RPS) que exige assinatura com certificado A1 da empresa:
```java
KeyStore ks = KeyStore.getInstance("PKCS12");
ks.load(new FileInputStream(caminhoCertificado), senhaCertificado.toCharArray());
String alias = ks.aliases().nextElement();
```
O caminho/senha do certificado devem vir de configuração própria (tabela customizada), nunca hardcoded. Controle de numeração de lote/RPS geralmente é feito via contador incremental em tabela própria (`ULTLOTE`/`ULTRPS`) — cuidado com concorrência (duas execuções simultâneas podem gerar número duplicado se não houver lock).

## 7. Integração com e-commerce/marketplace via flag de sincronização

Padrão real para propagar mudança de preço/estoque/status para múltiplos marketplaces (visto para Mercado Livre, WooCommerce, Skyhub, Magalu, Amazon simultaneamente):
1. Listener (`afterUpdate` de custo/estoque) apenas marca uma flag (`ATUALIZA = "S"`) em cada tabela auxiliar do marketplace correspondente — **não** chama a API externa diretamente dentro do listener.
2. Um `ScheduledAction` separado varre os registros com flag ativa, chama a API do marketplace, e só zera a flag após confirmar sucesso (ex. HTTP 200).

Esse desacoplamento (listener só marca, job só sincroniza) evita que uma falha de rede trave a transação de negócio original (atualização de custo/estoque) — replique esse padrão para qualquer integração assíncrona com múltiplos destinos externos, em vez de chamar a API de dentro do próprio listener de entidade.

## 8. Job genérico configurável (sem timeout) para procedure pesada

Padrão real para executar uma procedure de longa duração (relatório pesado, reprocessamento em massa) sem sofrer o timeout padrão da sessão Jape:
```java
hnd.setCanTimeout(false);
DynamicVO acaoAgendada = JapeFactory.dao("AcaoAgendada").findByPK(new Object[]{ nuAct });
String nomeProcedure = acaoAgendada.asString("AD_HEAVYSCH"); // nome da procedure vem de campo customizado, não hardcoded
CallableStatement cstmt = jdbc.getConnection().prepareCall("{call " + nomeProcedure + "}");
cstmt.setQueryTimeout(timeoutConfigurado);
```
O nome da procedure a rodar e o timeout vêm de metadado (campo customizado na própria `AcaoAgendada`), não hardcoded no Java — permite reusar o mesmo job genérico para qualquer procedure pesada futura, só cadastrando um novo registro.

## 9. Impersonação completa de usuário em Job (alternativa mais robusta ao padrão simples)

Além do padrão simples já documentado em `templates-de-codigo-reais.md` (seção 4), existe uma variante mais completa que também monta `ServiceContext`:
```java
AuthenticationInfo authInfo = new AuthenticationInfo(usuarioVO.asString("NOMEUSU"),
    usuarioVO.asBigDecimal("CODUSU"), usuarioVO.asBigDecimal("CODGRUPO"),
    new Integer(authID.toString().hashCode()));
authInfo.makeCurrent();
ServiceContext sctx = new ServiceContext(null);
sctx.setAutentication(authInfo);
sctx.makeCurrent();
```
Use esta variante (com `ServiceContext`) quando o job precisa chamar APIs de serviço/central (ex. `CentralFinanceiro`, `CACSP` via lookup EJB) que dependem de contexto de sessão completo, não só de `AuthenticationInfo.getCurrent()`.

## 10. Feature-flag de regra por Tipo de Operação (RELPARMTOP)

Padrão real para controlar se uma regra de negócio dispara, condicionado à TOP da nota, sem precisar de campo de configuração dedicado:
```java
FinderWrapper finder = new FinderWrapper("RelacaoParametroTOP", "this.CODTIPOPER = ? AND this.NURELPARM = 20", new Object[]{ codTipoOper });
if (!dwfFacade.findByDynamicFinderAsVO(finder).isEmpty()) {
    // regra habilitada para esta TOP
}
```
Mais granular que um simples campo booleano — permite habilitar/desabilitar a regra por TOP individualmente via cadastro, sem alterar código. Documentado também em `padroes-reais-e-antipadroes.md` item 8 (uso de `RELPARMUSU`/`RELPARMTOP`); use esse padrão de forma consciente, documentando o código `NURELPARM` usado no `guia_producao.md`.

## 11. Outros anti-padrões reais graves encontrados (adicionar ao checklist de review)

- **Throw de depuração esquecido em produção**: `throw new Exception("Teste: " + sql.getSqlBuf())` ativo no meio do método, tornando a lógica real (comentada abaixo) inalcançável — sinal de deploy acidental de código de debug.
- **Variável referenciada mas nunca declarada/atribuída**: usar uma variável (`contextoAcao` em vez de `ctx`, ou `nuFin` nunca atribuído) que compila por coincidência de nome em outro escopo, mas está sempre `null` em runtime.
- **Double-close de sessão**: `JapeSession.close(hnd)` chamado tanto no `catch` quanto no `finally` — redundante e pode mascarar erro de gerenciamento de sessão.
- **`if` sem chaves causando execução incondicional**: `if (!lista.isEmpty()) helper.processar();` seguido de outra linha que o autor pretendia colocar dentro do `if` mas ficou fora por falta de chaves — a segunda linha executa sempre, independente da condição.
- **"SQL runner" genérico exposto como botão**: uma `AcaoRotinaJava` cujo único propósito é executar um comando SQL/DML vindo de um campo de tela (`DataBase.execComandoBancoTela(ctx)`) — risco arquitetural: qualquer usuário com acesso ao botão pode rodar DML arbitrário. Sinalize como `[PROBLEMA]` de segurança se encontrado em revisão.
- **Capturar stacktrace formatado e descartar**: `catch (Exception e) { StringWriter sw = ...; e.printStackTrace(new PrintWriter(sw)); }` sem nunca usar `sw.toString()` depois — esforço de log que não vira log de fato.
