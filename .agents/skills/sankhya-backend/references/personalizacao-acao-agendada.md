# Ações Agendadas (Scheduled Actions / Quartz)

Rotinas Java executadas em background, em intervalos periódicos (minutos/horas) ou por expressão CRON, através do agendador Quartz do Sankhya (biblioteca Cuckoo). Usadas para tarefas sem interação humana: envio de e-mails, integrações, limpezas e demais processos assíncronos.

> **Nota de proveniência:** este documento foi confrontado com o fonte real — `sankhyaw/Cuckoo/src/org/cuckoo/core/{ScheduledAction,ScheduledActionContext,JobMetadata,SchedulerRuntime,SchedulerRuntimeDelegation}.java` e `sankhyaw/DWF/src/br/com/sankhya/dwf/controller/servlet/module/{DefaultSchedulerEnvironment,JobManager}.java`. Ao contrário de outros documentos desta skill (ver `native-sql.md`, `comunicacao-inter-modulos.md`), a interface `ScheduledAction`/`ScheduledActionContext` e o mecanismo descrito abaixo **existem de fato e foram verificados linha a linha** — a cadeia de chamada completa (Quartz → `JobDelegation.execute` → `Environment.login`/`runWithTransaction` → `onTime`) está documentada nas seções abaixo.

## Quando usar
Use esta receita quando o pedido for sobre uma rotina que deve rodar sozinha, periodicamente, sem tela e sem usuário clicando em nada — diferente de Botões de Ação (disparados por clique do usuário, interface `AcaoRotinaJava`, ver `personalizacao-botao-acao.md`) ou de código dentro de um serviço tradicional.

## Estrutura obrigatória da classe

A classe deve implementar a interface `ScheduledAction` (pacote `org.cuckoo.core`, `Cuckoo.jar`) e sobrescrever o método `onTime(ScheduledActionContext contexto)`, que é o ponto de entrada de cada execução. Repare que a assinatura **não declara `throws`** — isso tem implicações importantes, ver "Tratamento de erro" abaixo.

```java
public class MinhaAcaoAgendada implements ScheduledAction {

    @Override
    public void onTime(ScheduledActionContext contexto) {
        // lógica da rotina
    }
}
```

## Cadeia de chamada (Quartz → seu código)

1. O `Trigger` do Quartz dispara → `SchedulerRuntime.JobDelegation.execute(JobExecutionContext)` (implementa `org.quartz.Job`).
2. Um `ExecutionListener` (se configurado) pode vetar a execução (`canExecute`).
3. A execução roda dentro de `doWithCallbacksClassloader(...)`, que troca o `ContextClassLoader` da thread para o classloader do módulo do job — é o mecanismo real por trás da recomendação de "isolamento de módulos" (ver "Boas práticas de deploy").
4. Se a Ação Agendada tiver um "Usuário Logado" configurado (`jobMetadata.getLoginData() != null`), `Environment.login(jbm)` roda **antes** da ação — implementado em `DefaultSchedulerEnvironment.login`, que carrega o VO do usuário, monta um `AuthenticationInfo` e chama `auth.makeCurrent()`. É esse `AuthenticationInfo` corrente que popula `usuario_logado`/`emp_usu_logado`/`usuarioVO`/`authInfo` como propriedades de sessão quando o Jape abre a sessão do job (ver "Contexto de usuário" abaixo).
5. Conforme `jobMetadata.getTxType()`, o framework escolhe `Environment.runWithTransaction(...)` (automática) ou `Environment.runWithoutTransaction(...)` (manual) — ver "Transações e conexões".
6. Dentro desse contexto, `jobMetadata.getJobAction().onTime(ctx)` é finalmente chamado, com `ctx = new ScheduledActionContext(schedRuntime, jobMetadata)`.
7. `finally`: `Environment.logout(jbm)`.

## Restrições de interface e logs

Como a rotina roda em background, nunca produza retorno visual (pop-up, exceção lançada para a tela). Toda saída de diagnóstico deve ir para o log do servidor — mas prefira os métodos do próprio `ScheduledActionContext` a um `System.out.println` cru:

| Método | Utilidade |
|---|---|
| `contexto.log(String msg)` | Escreve no log do servidor já prefixado com `[job: <descrição do job>]` — facilita filtrar/identificar a origem da mensagem em meio a outros logs. Prefira a isso em vez de `System.out.println` direto. |
| `contexto.info(String msg)` | Acumula texto num buffer interno que fica **visível na tela de listagem de jobs do Sankhya** (campo `execInfo` da última execução, exibido em `listJobs()`) — é a forma oficial de reportar um resumo da execução no painel administrativo, não só no log de arquivo. |
| `contexto.getInfo()` | Lê de volta o que foi acumulado via `info(...)` até o momento. |
| `contexto.getJobMetadata()` | Devolve o `JobMetadata` configurado na tela para este job — ver "Campos de configuração da tela" abaixo. |
| `contexto.getSchedulerRuntime()` | Acesso de baixo nível ao `SchedulerRuntime` — uso avançado/infraestrutura, raramente necessário em regra de negócio. |

## Gatilhos de tempo

Ao configurar um gatilho do tipo "Intervalo de tempo" e ativar a ação na tela do Sankhya, ela é executada imediatamente na primeira vez — planeje a lógica para suportar essa primeira execução imediata (ex.: não assumir que sempre houve um intervalo completo desde a última rodada).

## Campos de configuração da tela — mapeamento real para `JobMetadata`

A tela de Ações Agendadas grava numa entidade cuja tabela física é `TSIAAG` (confirmado pelo `Stamper` de auditoria em `JobManager.java`: `"TSIAAG{" + jmd.getUid() + "}"`). O carregamento (`JobManager.buildJobMetadata`) mapeia cada campo da tela para uma propriedade de `JobMetadata` assim:

| Campo da tela | Coluna física | Propriedade `JobMetadata` | Efeito |
|---|---|---|---|
| Tipo de Ação | `TIPOACAO` (`'J'`/outro) | `actionType` | `'J'` → `ACTION_TYPE.JAVA` (chama seu `onTime`); qualquer outro valor → `ACTION_TYPE.DB_PROCEDURE` (chama uma stored procedure pelo nome, sem envolver Java). |
| Descrição | `DESCRICAO` | `description` | Aparece nos logs (`contexto.log`) e na tela de monitoramento. |
| Ação | `ACAO` | `targetName` | Nome completo da classe Java (tipo Java) ou nome da procedure (tipo DB Procedure). |
| **Transação automática** | `AUTOTRAN` (`'S'`/`'N'`) | `txType` | `'S'` → `TRANSACTION.AUTO` (`Environment.runWithTransaction`); `'N'` → `TRANSACTION.MANUAL` (`Environment.runWithoutTransaction`). |
| **Usuário Logado** | `CODUSULOGIN` | `loginData` | Se preenchido, dispara `Environment.login(...)` antes da execução — popula as propriedades de sessão (`usuario_logado` etc.). Se vazio, o job roda **sem identidade de usuário simulada**. |
| Expressão do Gatilho | `EXPGATILHO` | `triggerExp` | CRON ou `sec:N`/`min:N`/`hour:N`, conforme o tipo de gatilho. |
| Tipo de Gatilho | `TIPOGATILHO` (`'I'`/outro) | `triggerType` | `'I'` → intervalo de tempo; qualquer outro → CRON. |
| Módulo | `CODMODULO` | (usado para carregar a classe) | Se preenchido, a classe é carregada via `CustomModuleLoader` (módulo Java importado); se vazio, via `ClasspathUtils.getClassFromContextClassLoader` (classe já no classpath do servidor). |
| **Fonte de Dados** | `FONTEDADOS` | `dataSourceName` | Ver seção dedicada abaixo — o comportamento não é o que a maioria espera. |

## "Fonte de dados": o que ela realmente faz

O campo **"Fonte de dados"** na tela de Ações Agendadas parece, à primeira vista, que deveria redirecionar toda a execução do job para um datasource alternativo. **Não é bem assim** — o comportamento depende do `actionType`:

- **Ação tipo "DB Procedure"**: o campo é usado **automaticamente**. Em `DefaultSchedulerEnvironment.getConnectionHolder(jobMetadata)`:
  ```java
  if (jobMetadata.getDataSourceName() != null) {
      jdbc = EntityFacadeFactory.getDWFFacade().getJdbcWrapperFromOtherDataSource(jobMetadata.getDataSourceName());
  } else {
      jdbc = EntityFacadeFactory.getDWFFacade().getJdbcWrapper(); // datasource padrão (mge-dwf)
  }
  ```
  Ou seja: se "Fonte de Dados" estiver preenchido, a `CALL` da procedure é feita **nessa conexão alternativa**, obtida via `EntityFacade.getJdbcWrapperFromOtherDataSource(dsName)` (o mesmo mecanismo documentado em `entity-facade.md`) — útil para procedures que precisam rodar em um banco secundário/satélite.

- **Ação tipo "Java"**: `getConnectionHolder(...)` **nunca é chamado pelo framework** para esse tipo — o valor de "Fonte de Dados" é apenas **carregado em `JobMetadata.dataSourceName` e disponibilizado**, mas **não aplicado automaticamente** a nada. Se o seu código Java não ler esse campo explicitamente, o job continua usando o datasource padrão (`mge-dwf`) através de qualquer `EntityFacadeFactory.getDWFFacade()`/`JapeFactory.dao(...)` que você chamar — **o campo "Fonte de Dados" fica inerte**.

  Para que uma Ação Agendada Java de fato use o datasource configurado nesse campo, o próprio código precisa lê-lo e montar a conexão manualmente:
  ```java
  @Override
  public void onTime(ScheduledActionContext contexto) {
      String dsName = contexto.getJobMetadata().getDataSourceName();

      if (dsName != null) {
          JdbcWrapper jdbc = null;
          try {
              jdbc = EntityFacadeFactory.getDWFFacade().getJdbcWrapperFromOtherDataSource(dsName);
              jdbc.openSession();
              // ... NativeSql/consultas usando este 'jdbc', apontando para o datasource configurado na tela ...
          } catch (Exception e) {
              contexto.log("Erro ao conectar na fonte de dados '" + dsName + "': " + e.getMessage());
          } finally {
              JdbcWrapper.closeSession(jdbc);
          }
      }
  }
  ```
  **Resumo do "mistério"**: "Fonte de Dados" é 100% automático para jobs de procedure, e é **só um parâmetro repassado** (não aplicado) para jobs Java — nesse caso a responsabilidade de honrá-lo é do desenvolvedor.

## Contexto de usuário (sessão)

A ação roda sem um usuário logado interativamente. Para que o código respeite permissões e grave auditorias (ex.: campo "Usuário de Inclusão"), configure o campo **"Usuário Logado"** (`CODUSULOGIN`) na tela de configuração da Ação Agendada — o Jape aplica automaticamente esse usuário à sessão simulada da execução (via `Environment.login`, ver "Cadeia de chamada" acima), disponibilizando-o (e outras informações de contexto) como propriedades de sessão, as mesmas usadas em transações manuais gerais (ver `jape-conceitos.md`):

| Propriedade | Tipo | Conteúdo |
|---|---|---|
| `usuario_logado` | BigDecimal | Código do usuário (CODUSU) configurado como "Usuário Logado" na tela da ação |
| `emp_usu_logado` | BigDecimal | Código da empresa (CODEMP) desse usuário |
| `dh_atual` | Timestamp | Data e hora atuais no momento da execução |
| `d_atual` | Timestamp | Data atual (sem hora) |
| `usuarioVO` | VO do usuário | Objeto completo do usuário (equivalente ao usado em telas interativas) |
| `authInfo` | Informações de autenticação | Dados da sessão de autenticação simulada |
| `modelSession` | ModelSession | Sessão do `ModelSessionManager` associada a essa execução |

Leia qualquer uma delas dentro do `onTime` com `JapeSession.getProperty("nome_da_propriedade")` — essas propriedades são escritas pelo próprio Jape/`DefaultSchedulerEnvironment`, o código da Ação Agendada deve apenas **ler**, nunca escrever essas chaves específicas:

```java
@Override
public void onTime(ScheduledActionContext contexto) {
    try {
        BigDecimal codUsuLogado = (BigDecimal) JapeSession.getProperty("usuario_logado");
        BigDecimal codEmpUsuLogado = (BigDecimal) JapeSession.getProperty("emp_usu_logado");
        Object usuarioVO = JapeSession.getProperty("usuarioVO"); // cast para o VO de usuário do seu ambiente

        contexto.log("Ação agendada executando em nome do usuário " + codUsuLogado + " (empresa " + codEmpUsuLogado + ")");

        // ex.: usar codUsuLogado/usuarioVO para preencher campos de auditoria
        // registro.setProperty("CODUSU", codUsuLogado);

    } catch (Exception e) {
        contexto.log("Erro ao obter dados da sessão: " + e.getMessage());
    }
}
```

> [!WARNING] Anti-padrão: nunca herde o CODUSU de um registro de negócio
> Usar o CODUSU de um registro de negócio (ex.: campo de uma nota fiscal, pedido de venda etc.) como identidade de execução de um Job/Ação Agendada é um **anti-padrão**. Esse usuário foi quem originou o registro, não necessariamente tem as permissões (TOPs, módulos, alçadas) necessárias para as operações que o job precisa executar — e pode não ter permissão alguma, causando falhas silenciosas ou parciais em produção.
>
> - Prefira sempre o campo oficial **"Usuário Logado"** da tela de Ações Agendadas do Sankhya (ver [documentação oficial](https://ajuda.sankhya.com.br/hc/pt-br/articles/360045110653-A%C3%A7%C3%B5es-Agendadas)) — é ele quem popula `usuario_logado` e as demais propriedades de sessão descritas acima.
> - Para jobs 100% em background, sem interação e sem um "Usuário Logado" configurado na tela (cenário comum quando o disparo é via Quartz/AsyncAction fora do ciclo de vida do Cuckoo), use um **usuário de sistema fixo dedicado** à rotina de integração — nunca busque o CODUSU de uma tabela de negócio (TGFCAB, TGFPED etc.) como fallback.

## Transações e conexões

- **Transação automática** (`AUTOTRAN = 'S'` na tela): o Sankhya gerencia abertura, commit e rollback via `Environment.runWithTransaction` (que internamente faz `JapeSession.open()` + `hnd.execWithTX(...)`, ver `jape-conceitos.md`). O código Java foca apenas na regra de negócio.
- **Transação manual** (`AUTOTRAN = 'N'` na tela): o código Java assume o controle da conexão via `Environment.runWithoutTransaction`. **Gotcha real encontrado no fonte**: nesse modo, uma `JapeSession` só é aberta automaticamente se a flag interna `jobMetadata.isOpenJapeSession()` for verdadeira (default `true`, mas pode ser configurada como `false` dependendo de como o job foi registrado) — ou seja, **pode não haver nenhuma `JapeSession` disponível** quando `onTime` for chamado. Se a rotina só usa `NativeSql`/`JdbcWrapper` cru, tudo bem; mas se ela precisa de `EntityFacade`/`JapeWrapper` (que dependem de sessão Jape aberta), é **obrigatório** abrir a própria sessão com `JapeSession.open()`/`execWithTX` dentro do `onTime`, e fechá-la (`JapeSession.close(hnd)`) no `finally` — o não fechamento causa vazamento de recursos e pode travar o servidor.

## Tratamento de erro e visibilidade no monitoramento

`onTime(ScheduledActionContext)` **não declara `throws`** — não é possível propagar uma exceção checked para fora dela sem envolvê-la numa `RuntimeException`. Isso, por si só, não é o problema: rastreando `SchedulerRuntime.JobDelegation.jobBody(...)`, uma exceção (checked embrulhada ou `RuntimeException`) que **escape** de `action.run()` é capturada, registra `status = ExecutionInfo.STATUS_ERROR` e atualiza as estatísticas do job — isso é o que faz a execução aparecer como **"Erro"** na tela de monitoramento de Ações Agendadas do Sankhya.

**O problema real** é o padrão oposto, usado nos exemplos mais comuns (inclusive em versões anteriores deste documento): capturar a exceção, logar, e **retornar normalmente**:

```java
// ⚠️ Esse padrão faz o job aparecer como "Normal" no monitoramento do Sankhya, mesmo tendo falhado!
try {
    // ...
} catch (Exception e) {
    System.out.println("Erro: " + e.getMessage());
    e.printStackTrace();
    // sem relançar: a exceção nunca chega ao JobDelegation, o status fica "Normal"
}
```

**Recomendação**: decida deliberadamente, por rotina, se a falha deve ficar visível no monitoramento nativo do Sankhya. Se sim, logue com `contexto.log(...)`/`contexto.info(...)` (para ter o detalhe humano) e **relance** como `RuntimeException` para que o framework registre o erro:

```java
try {
    // ... lógica da rotina ...
} catch (Exception e) {
    contexto.log("Falha na Ação Agendada: " + e.getMessage());
    throw new RuntimeException(e); // garante status "Erro" na tela de monitoramento
}
```

## Chamando outras rotinas a partir do `onTime`

### Disparar um Botão de Ação (`AcaoRotinaJava`) a partir de uma Ação Agendada

Não é prático fazer isso diretamente. O `doAction(ContextoAcao)` de um Botão de Ação exige um `ContextoAcao` real, que **só é implementado por `ServerSideAction.ExecutionContext`** — uma classe que depende de estado específico de uma requisição de tela (linhas selecionadas, `EntityFacade` da chamada, `keyMembers` populados via `populateKeyMembers`). Não há como montar um `ContextoAcao` válido de dentro de um `onTime`, então instanciar a classe da ação e chamar `doAction(...)` diretamente (como se faz entre dois botões — ver `personalizacao-botao-acao.md`) não funciona aqui.

Alternativas reais:
1. **Extrair a lógica de negócio comum** para uma classe/método que não dependa de `ContextoAcao`, chamado tanto pelo `onTime` quanto pelo `doAction` do botão — a via recomendada, evita duplicar regra de negócio entre os dois mundos.
2. **Usar `ServiceCaller`** (ver `comunicacao-inter-modulos.md`) para invocar `ActionButtonsSPBean.executeJava`/`executeScript`/`executeSTP` como um serviço completo, replicando o protocolo XML que a tela monta — mais pesado, só compensa se for necessário reproduzir exatamente o mesmo pipeline (`updateRecords`, mensagens de retorno etc.) que um clique real dispararia.

### Disparar outra Ação Agendada a partir desta

Se a intenção for encadear jobs (rodar o job B assim que o job A terminar), use o mesmo mecanismo documentado em `personalizacao-botao-acao.md` — `SchedulerRuntime.resumeJob(jobUid)` / `ScheduledActionsUtils.startJob(BigDecimal jobUID)` — chamado de dentro do seu próprio `onTime`. As mesmas restrições se aplicam: só jobs não-internos, disparo assíncrono (o job B roda depois, com sua própria sessão/transação, desacoplado da execução do job A).

## Boas práticas de deploy

- **Isolamento de módulos**: gere o `.jar` de uma Ação Agendada separado de Botões de Ação ou Eventos Programados. Misturar tipos no mesmo módulo, com a Ação Agendada ativa, pode bloquear a substituição do módulo para manutenção — o job roda com o `ContextClassLoader` daquele módulo especificamente vinculado (`doWithCallbacksClassloader`), então um redeploy do módulo pode ser bloqueado enquanto o job estiver referenciado.
- **Nomenclatura intuitiva**: use nomes de módulo claros e específicos (ex.: `AcaoAgendada_EnvioRelatorio`), pois a vinculação da rotina Java é feita buscando o nome do módulo importado (`CODMODULO` → `CustomModuleLoader`).

## Exemplo 1 — Transação automática marcada (`AUTOTRAN = 'S'`)

Configuração na tela: **Transação automática = Sim**. O Sankhya abre a sessão/transação Jape para você — o código só executa a regra de negócio, sem `JapeSession.open()`/`close()` manual.

Para envio de e-mails, prefira inserir um registro na instância `FilaMensagem` (tabela física `TMDFMG`) em vez de implementar SMTP manualmente — um job nativo do Sankhya processa os registros com status "Pendente".

```java
import br.com.sankhya.jape.EntityFacade;
import br.com.sankhya.jape.vo.DynamicVO;
import br.com.sankhya.jape.vo.EntityVO;
import br.com.sankhya.modelcore.util.EntityFacadeFactory;
import org.cuckoo.core.ScheduledAction;
import org.cuckoo.core.ScheduledActionContext;

public class EnvioEmailAgendado implements ScheduledAction {

    @Override
    public void onTime(ScheduledActionContext contexto) {
        try {
            EntityFacade dwf = EntityFacadeFactory.getDWFFacade();

            DynamicVO filaMensagem = (DynamicVO) dwf.getDefaultValueObjectInstance("FilaMensagem");
            filaMensagem.setProperty("EMAIL", "cliente@empresa.com.br");
            filaMensagem.setProperty("STATUS", "Pendente"); // obrigatório para a fila processar
            filaMensagem.setProperty("ASSUNTO", "Relatório Automático");

            String corpoEmail = "<h1>Olá!</h1><p>Processamento automático via Ação Agendada.</p>";
            filaMensagem.setProperty("MENSAGEM", corpoEmail.toCharArray());

            // Não há chamada a JapeSession.open()/execWithTX aqui — a transação já está
            // ativa porque a tela está configurada com "Transação automática = Sim".
            dwf.createEntity("FilaMensagem", (EntityVO) filaMensagem);

            contexto.log("E-mail inserido na fila de envios com sucesso!");

        } catch (Exception e) {
            contexto.log("Erro ao executar ação agendada de e-mail: " + e.getMessage());
            throw new RuntimeException(e); // torna a falha visível no monitoramento (ver seção "Tratamento de erro")
        }
    }
}
```

## Exemplo 2 — Usuário Logado definido (`CODUSULOGIN` preenchido)

Configuração na tela: **Usuário Logado = <algum usuário>**. Combina com transação automática ou manual — aqui usamos automática para focar só no aspecto de identidade/auditoria. O ponto central é ler `usuario_logado`/`usuarioVO` da sessão (populados pelo `Environment.login`, ver "Cadeia de chamada") e usá-los para preencher campos de auditoria do registro criado:

```java
import br.com.sankhya.jape.EntityFacade;
import br.com.sankhya.jape.core.JapeSession;
import br.com.sankhya.jape.vo.DynamicVO;
import br.com.sankhya.jape.vo.EntityVO;
import br.com.sankhya.modelcore.util.EntityFacadeFactory;
import org.cuckoo.core.ScheduledAction;
import org.cuckoo.core.ScheduledActionContext;
import java.math.BigDecimal;

public class RegistroComAuditoriaAgendado implements ScheduledAction {

    @Override
    public void onTime(ScheduledActionContext contexto) {
        try {
            // Só existe valor aqui porque a tela tem "Usuário Logado" configurado —
            // sem isso, JapeSession.getProperty("usuario_logado") devolveria null.
            BigDecimal codUsuLogado = (BigDecimal) JapeSession.getProperty("usuario_logado");

            if (codUsuLogado == null) {
                throw new IllegalStateException("Esta Ação Agendada exige 'Usuário Logado' configurado na tela.");
            }

            EntityFacade dwf = EntityFacadeFactory.getDWFFacade();

            DynamicVO log = (DynamicVO) dwf.getDefaultValueObjectInstance("LogProcessamento");
            log.setProperty("DESCRICAO", "Processamento automático executado");
            log.setProperty("CODUSU", codUsuLogado); // auditoria: usuário oficial da rotina, não um CODUSU de negócio

            dwf.createEntity("LogProcessamento", (EntityVO) log);

            contexto.log("Registro de auditoria gravado em nome do usuário " + codUsuLogado);

        } catch (Exception e) {
            contexto.log("Erro na ação agendada com auditoria: " + e.getMessage());
            throw new RuntimeException(e);
        }
    }
}
```

## Exemplo 3 — Transação automática desmarcada (`AUTOTRAN = 'N'`, manual)

Configuração na tela: **Transação automática = Não**. Usado quando a rotina exige controle manual de conexão (Native SQL, processamento pesado, múltiplos commits parciais). O fechamento no `finally` não é opcional — e, como visto em "Transações e conexões", pode ser necessário abrir a própria `JapeSession` se o job depender de `EntityFacade`/`JapeWrapper`:

```java
import br.com.sankhya.jape.core.JapeSession;
import br.com.sankhya.jape.core.JapeSession.SessionHandle;
import br.com.sankhya.jape.dao.JdbcWrapper;
import br.com.sankhya.jape.sql.NativeSql;
import br.com.sankhya.modelcore.util.EntityFacadeFactory;
import org.cuckoo.core.ScheduledAction;
import org.cuckoo.core.ScheduledActionContext;

public class AcaoAgendadaTransacaoManual implements ScheduledAction {

    @Override
    public void onTime(ScheduledActionContext contexto) {
        JdbcWrapper jdbc = null;

        try {
            jdbc = EntityFacadeFactory.getDWFFacade().getJdbcWrapper();
            jdbc.openSession();

            NativeSql sql = new NativeSql(jdbc);
            sql.appendSql("UPDATE TGFCAB SET STATUSNOTA = 'L' WHERE STATUSNOTA = 'P' AND DTNEG < SYSDATE - 30");
            sql.executeUpdate();

            contexto.log("Rotina manual executada — " + sql.getLastUpdateCount() + " nota(s) atualizada(s).");
            contexto.info("Notas fechadas: " + sql.getLastUpdateCount());

        } catch (Exception e) {
            contexto.log("Ocorreu um erro no job de transação manual: " + e.getMessage());
            throw new RuntimeException(e);

        } finally {
            // OBRIGATÓRIO: previne vazamento de conexões
            JdbcWrapper.closeSession(jdbc);
        }
    }
}
```

Se a mesma rotina precisasse de `EntityFacade`/`JapeWrapper` (não só `NativeSql`), seria necessário abrir também a `JapeSession` manualmente, já que "Transação automática = Não" não garante uma sessão Jape aberta (ver `jape-conceitos.md` para o padrão `JapeSession.open()`/`execWithTX`/`close()`):

```java
SessionHandle hnd = null;
try {
    hnd = JapeSession.open();
    hnd.execWithTX(new JapeSession.TXBlock() {
        public void doWithTx() throws Exception {
            // operações via EntityFacade/JapeWrapper aqui dentro
        }
    });
} finally {
    JapeSession.close(hnd);
}
```
