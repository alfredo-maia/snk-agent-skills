# Personalização — Botão de Ação: Rotina Java

> **Nota de proveniência:** confrontado linha a linha com o fonte real — `sankhyaw/MGE-Modelcore/src/br/com/sankhya/extensions/actionbutton/{AcaoRotinaJava,ContextoAcao,QueryExecutor,Registro}.java` (as interfaces expostas ao desenvolvedor) e `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/{actionbutton/{ServerSideAction,JavaAction},facades/ActionButtonsSPBean}.java` (a cadeia de chamada real, do clique na tela até `doAction`), além de um uso real em produção (`sankhyaw/MGE-Workflow-Model/src/br/com/sankhya/workflow/actionbutton/AtribuirDesatribuirTarefa.java`). A versão anterior deste documento usava pacotes incorretos para as interfaces (`br.com.sankhya.jape.acao.*`) — corrigidos abaixo para o pacote real, `br.com.sankhya.extensions.actionbutton.*`.

## Quando usar
Quando a lógica da ação é complexa o suficiente para se beneficiar de uma linguagem robusta com ferramentas de desenvolvimento completas (Java), incluindo o reuso de bibliotecas/utilitários de terceiros. Diferente de uma Ação Agendada (`ScheduledAction`, ver `personalizacao-acao-agendada.md`), roda **de forma síncrona, disparada pelo clique do usuário num botão da tela**, não em background por tempo/CRON.

## Conceito
Uma ação do tipo Rotina Java é uma classe Java que implementa a interface `br.com.sankhya.extensions.actionbutton.AcaoRotinaJava`, empacotada em um `.jar` e registrada no Sankhya-Om através do Cadastro de Módulos Java. Um módulo pode conter vários JARs, e um JAR pode conter várias classes — cada classe/ação corresponde a um botão de ação distinto.

```java
package br.com.sankhya.extensions.actionbutton;

public interface AcaoRotinaJava {
    void doAction(ContextoAcao contexto) throws Exception;
}
```

A interface exige apenas a implementação do método `doAction`, que recebe um objeto de contexto da ação (`ContextoAcao`). Esse objeto expõe as mesmas capacidades vistas na ação de Script JavaScript (`personalizacao-botao-acao-js.md`): obter parâmetros configurados na ação, obter um executor de consultas, criar/ler/alterar registros (inclusive multi-seleção), pedir confirmação ao usuário, interromper com mensagem de erro e definir a mensagem de retorno exibida ao final da execução.

## Cadeia de chamada (clique na tela → seu `doAction`)

1. Usuário clica no botão de ação (tipo "Rotina Java") na tela → o front-end chama o serviço `ActionButtonsSPBean.executeJava(ServiceContext ctx)`.
2. Esse método de serviço é anotado `@ejb.transaction type="NotSupported"` — o container EJB **não** fornece uma transação JTA ambiente para essa chamada (diferente do padrão `Required` visto na maioria dos serviços Sankhya, `jape-conceitos.md`). Isso não significa "sem transação nenhuma" — ver o item 4 e a seção "Transação" abaixo, que corrige uma afirmação anterior deste documento.
3. `executeJava` lê o atributo **`txManual`** da configuração XML do botão (`actionConfig/javaCall`, gravado a partir do checkbox correspondente na tela de cadastro do botão) e monta uma `JavaAction` (subclasse de `ServerSideAction`).
4. Dependendo de `txManual`:
   - **`txManual = true`** ("Transação Manual" marcada): chama `executeAction(...)` diretamente, sem nenhum `JapeSession`/transação Jape ao redor.
   - **`txManual = false`** (desmarcada — automática): chama `executeJavaTXAutomatica(...)`, que envolve **todo** o `executeAction(...)` — logo, todo o `doAction` — dentro de `hnd.execWithTX(new JapeSession.TXBlockRedoable() {...})`. Ou seja, **existe sim uma transação Jape automática cobrindo a execução inteira**, e ainda por cima usando a variante com retry automático em deadlock (`TXBlockRedoable`, ver `jape-conceitos.md`), com `setTxBeforeRedoAction` resetando `ctx`/`action` antes de cada nova tentativa.
5. Dentro de `executeAction(...)`, `executor.execute()` (`ServerSideAction.execute()`):
   - Monta um `ExecutionContext` (implementa `ContextoAcao`) com `EntityFacade`, o usuário autenticado (`ServiceContext.getCurrent().getAutentication()`), e carrega os registros já selecionados na tela (`loadRecord`, populando `getLinhaPai()`/`getLinhas()`).
   - Abre uma sessão JDBC própria (`executionCtx.jdbc.openSession()`), independente da `JapeSession`/transação Jape que possa estar envolvendo a chamada (item 4).
   - Chama `prepareAndExecute(executionCtx)`, sobrescrito em `JavaAction`:
     ```java
     protected void prepareAndExecute(ExecutionContext executionCtx) throws Exception {
         AcaoRotinaJava action = (AcaoRotinaJava) CustomModuleLoader.getClass(entityFacade, moduleID, className).newInstance();
         action.doAction(executionCtx);
     }
     ```
     A classe é carregada **dinamicamente pelo módulo** cadastrado na tela (`CustomModuleLoader`) e instanciada via reflection — é aqui que o seu `doAction` roda.
   - Depois, `updateRecords(executionCtx)` persiste (via `EntityFacade.createEntity`/`setValueObject`) os registros que foram criados/alterados através de `Registro` (`novaLinha`, `setCampo`, `save`) dentro do `doAction`.
   - `finally`: fecha a sessão JDBC.

## Transação — correção: existe sim uma opção automática (`txManual`)

> **Correção em relação a uma versão anterior deste documento**, que afirmava categoricamente que "não existe transação ambiente cobrindo o `doAction`". Isso só é verdade quando o botão está configurado com **"Transação Manual" marcada** (`txManual = true`). Quando desmarcada (o padrão mais comum), `ActionButtonsSPBean.executeJava` envolve a execução inteira num único `hnd.execWithTX(...)` — analogamente ao `AUTOTRAN` das Ações Agendadas (`personalizacao-acao-agendada.md`).

- **`txManual = false` (automática)**: todas as escritas feitas dentro do `doAction` — via `Registro.save()`, `EntityFacade`, `JapeWrapper` — participam da **mesma** transação Jape, aberta pelo framework antes de chamar `prepareAndExecute`. Se qualquer exceção não tratada escapar do `doAction`, o `execWithTX` faz rollback de tudo. Além disso, como é `TXBlockRedoable`, um deadlock de banco é reexecutado automaticamente (com o `ctx`/`action` resetados antes do retry).
- **`txManual = true` (manual)**: **não há transação ambiente nenhuma**. Cada chamada de escrita feita através do `ContextoAcao` dispara sua própria transação individual no nível do Jape — **não há rollback automático de tudo** caso uma escrita no meio de um laço falhe depois que outras já foram persistidas. É o cenário descrito na versão anterior deste documento, e continua válido **apenas para essa configuração**.

Isso explica por que a implementação real `AtribuirDesatribuirTarefa.java` (produção, módulo de Workflow) abre sua **própria** `JapeSession`/transação manualmente dentro do `doAction` — o botão correspondente está configurado com `txManual = true` (faz sentido para essa rotina, que processa múltiplas tarefas selecionadas e precisa isolar o rollback por item, não abortar tudo se uma falhar):

```java
public void doAction(ContextoAcao ctx) throws Exception {
    final Registro[] registro = ctx.getLinhas(); // multi-seleção da tela

    for (Registro tarefa : registro) {
        SessionHandle hnd = null;
        try {
            hnd = JapeSession.open();
            hnd.execWithTX(new JapeSession.TXBlock() {
                public void doWithTx() throws Exception {
                    // operações atômicas nesta 'tarefa' aqui dentro
                }
            });
        } finally {
            JapeSession.close(hnd);
        }
    }
}
```

**Recomendação prática**: confira sempre como o botão está configurado (`txManual` marcado ou não) antes de assumir o comportamento transacional do seu `doAction`.
- Com **`txManual` desmarcada** (automática), múltiplas escritas via `Registro`/`EntityFacade` já são tudo-ou-nada por conta do `execWithTX` do framework — não é necessário abrir sua própria `JapeSession`.
- Com **`txManual` marcada**, é responsabilidade do seu código garantir atomicidade quando necessário — abra `JapeSession`/`execWithTX` explicitamente ao redor do trecho crítico (como no exemplo acima), especialmente em laços sobre `getLinhas()` onde se deseja isolar o rollback por item, ou ao redor de um grupo de escritas que precisam ser tudo-ou-nada.

## Referência completa de `ContextoAcao`

| Método | Utilidade |
|---|---|
| `getQuery()` | Devolve um `QueryExecutor` para SQL nativo (consultas, updates, stored procedures) — ver tabela abaixo. |
| `getLinhaPai()` | Registro "mestre" da tela (quando a ação está numa grade de detalhe com um cabeçalho). |
| `getLinhas()` | **Array de todos os registros selecionados** na tela (suporte a multi-seleção) — use isso em vez de assumir um único registro; ver exemplo real acima. |
| `getUsuarioLogado()` | `BigDecimal` do usuário que clicou no botão — o equivalente, aqui, ao `usuario_logado` de uma Ação Agendada, mas obtido diretamente (sem precisar de `JapeSession.getProperty`). |
| `novaLinha()` / `novaLinha(String entidade)` | Cria um novo `Registro` para inclusão — sem argumento, usa a entidade principal da tela; com argumento, permite criar um registro de **outra** entidade (como no exemplo do lançamento financeiro `TGFFIN`). |
| `getParam(String nome)` | Lê um parâmetro configurado na tela da ação. Devolve `Object` — faça o cast explícito (o fonte real usa `BigDecimalUtil.getBigDecimal(ctx.getParam(...))` para parâmetros numéricos, não um cast direto para `Integer`/`BigDecimal`, pois o tipo de origem pode variar). |
| `getParametroSistema(String nome)` | Lê um parâmetro de sistema do Sankhya (equivalente a `MGECoreParameter` em código de serviço comum). |
| `confirmarSimNao(titulo, texto, indice)` | Pergunta Sim/Não ao usuário e **devolve `boolean`** — permite ramificar a lógica conforme a resposta. |
| `confirmar(titulo, texto, indice)` | Pede confirmação, mas **não devolve valor** — se o usuário cancelar, a ação inteira é abortada (interrompe o fluxo). Use `confirmarSimNao` quando as duas respostas levam a caminhos de código diferentes; use `confirmar` quando "não" significa apenas "desistir". |
| `eMail(titulo, mensagem, destinatarios)` | Dispara um e-mail diretamente pelo contexto da ação — alternativa mais simples ao padrão de fila nativa (`FilaMensagem`/`TMDFMG`) documentado para Ações Agendadas, quando o envio precisa ser síncrono ao clique. |
| `setMensagemRetorno(String message)` | Define o texto exibido ao usuário quando a ação termina com sucesso. |
| `mostraErro(String message)` | Interrompe a execução exibindo uma mensagem de erro ao usuário. |

## Referência completa de `QueryExecutor` (`ctx.getQuery()`)

| Método | Utilidade |
|---|---|
| `nativeSelect(String query)` | Executa um `SELECT`. Suporta placeholders `{NOME_PARAMETRO}` na própria string, substituídos pelo valor setado via `setParam` — não é `?` posicional do JDBC puro. |
| `setParam(String name, Object value)` | Define o valor de um placeholder `{name}` usado em `nativeSelect`/`update`. |
| `next()` | Avança para a próxima linha do resultado; `false` quando não há mais linhas. |
| `reset()` | Descarta os parâmetros já setados (chamado implicitamente por `close()`). |
| `update(String query)` | Executa `UPDATE`/`INSERT` direto — sem retorno. |
| `executeProcedure(name, inputParam, outputParamNames)` | Executa uma stored procedure pelo nome, devolvendo um `Map<String, Object>` com os parâmetros de saída. |
| `getBigDecimal/getDouble/getInt/getString/getTimestamp/getDate(int col \| String colName)` | Leem o valor da coluna atual, por índice (1-based) ou nome — mesma convenção de tipos do restante do ecossistema (`BigDecimal` para números). |
| `close()` | Fecha a consulta (e reseta parâmetros) — **sempre em `finally`**, como no exemplo abaixo. |

## Referência completa de `Registro`

| Método | Utilidade |
|---|---|
| `getCampo(String nome)` | Lê o valor de um campo do registro (linha selecionada ou recém-criada). |
| `setCampo(String nome, Object valor)` | Define/altera o valor de um campo. |
| `save()` | Persiste as alterações — se o `Registro` veio de `novaLinha(...)`, insere; se veio de `getLinhas()`/`getLinhaPai()` com campos alterados, atualiza. |
| `remove()` | Remove o registro. |

## Exemplo 1 — Ação simples (registro único, criado a partir de consulta)

Cenário: ao confirmar a ação, somar um valor de reembolso vindo de uma consulta e gerar um lançamento financeiro com o total.

```java
package br.com.suaempresa.acoes;

import br.com.sankhya.extensions.actionbutton.AcaoRotinaJava;
import br.com.sankhya.extensions.actionbutton.ContextoAcao;
import br.com.sankhya.extensions.actionbutton.QueryExecutor;
import br.com.sankhya.extensions.actionbutton.Registro;
import com.sankhya.util.BigDecimalUtil;
import java.math.BigDecimal;

public class AcaoGerarReembolso implements AcaoRotinaJava {

    @Override
    public void doAction(ContextoAcao contexto) throws Exception {
        BigDecimal codVeiculo = BigDecimalUtil.getBigDecimal(contexto.getParam("CODVEICULO"));

        QueryExecutor query = contexto.getQuery();
        double totalReembolso = 0;
        try {
            query.setParam("CODVEICULO", codVeiculo);
            query.nativeSelect("SELECT * FROM AD_TADCKM WHERE CODVEICULO = {CODVEICULO}");

            while (query.next()) {
                double reembolso = query.getDouble("REEMBOLSO");
                if (reembolso <= 0) {
                    contexto.mostraErro("Existe lançamento sem reembolso calculado.");
                }
                totalReembolso += reembolso;
            }
        } finally {
            query.close();
        }

        if (totalReembolso == 0) {
            if (!contexto.confirmarSimNao("Valor zerado", "Não há reembolso a lançar. Deseja continuar?", 1)) {
                return; // usuário respondeu "não" — aborta sem gerar o lançamento
            }
        }

        Registro financeiro = contexto.novaLinha("TGFFIN");
        financeiro.setCampo("VLRDESDOB", totalReembolso);
        financeiro.setCampo("HISTORICO", "Reembolso de KM - veículo " + codVeiculo);
        financeiro.save(); // escrita atômica isolada — ver seção "Transação" acima

        contexto.setMensagemRetorno("Título " + financeiro.getCampo("NUFIN") + " gerado com sucesso.");
    }
}
```

Observações sobre o exemplo:
- O bloco de consulta usa `try/finally` para garantir o fechamento do `QueryExecutor` mesmo em caso de erro.
- Trocado `confirmar` por `confirmarSimNao` para de fato ramificar quando o usuário responde "não" — `confirmar` sozinho apenas aborta a ação inteira em caso de cancelamento, sem permitir continuar.
- O parâmetro `CODVEICULO` é lido com `BigDecimalUtil.getBigDecimal(...)`, não um cast direto — `getParam` devolve `Object`, e esse é o padrão usado no fonte real para parâmetros numéricos.
- `financeiro.save()` é sua própria escrita atômica — não está protegida por uma transação única cobrindo o `doAction` inteiro (ver seção "Transação").

## Exemplo 2 — Multi-seleção com transação explícita (baseado em uso real de produção)

Cenário: ação disparada com múltiplas linhas selecionadas na grade, onde cada linha precisa de uma operação atômica própria e falhas individuais não devem interromper o processamento das demais — padrão real usado em `AtribuirDesatribuirTarefa.java` (módulo de Workflow):

```java
package br.com.suaempresa.acoes;

import br.com.sankhya.extensions.actionbutton.AcaoRotinaJava;
import br.com.sankhya.extensions.actionbutton.ContextoAcao;
import br.com.sankhya.extensions.actionbutton.Registro;
import br.com.sankhya.jape.core.JapeSession;
import br.com.sankhya.jape.core.JapeSession.SessionHandle;
import com.sankhya.util.BigDecimalUtil;
import java.math.BigDecimal;

public class AcaoAtualizarStatusLote implements AcaoRotinaJava {

    @Override
    public void doAction(ContextoAcao contexto) throws Exception {
        Registro[] linhas = contexto.getLinhas();

        if (linhas.length == 0) {
            contexto.mostraErro("Selecione pelo menos um registro.");
        }

        StringBuilder falhas = new StringBuilder();

        for (final Registro linha : linhas) {
            SessionHandle hnd = null;
            try {
                hnd = JapeSession.open();
                hnd.execWithTX(new JapeSession.TXBlock() {
                    @Override
                    public void doWithTx() throws Exception {
                        BigDecimal status = BigDecimalUtil.getBigDecimal(linha.getCampo("CODSTATUS"));
                        // ... validações/regra de negócio desta linha específica ...
                        linha.setCampo("CODSTATUS", status.add(BigDecimal.ONE));
                        linha.save();
                    }
                });
            } catch (Exception e) {
                falhas.append(linha.getCampo("NUNOTA")).append(": ").append(e.getMessage()).append("\n");
            } finally {
                JapeSession.close(hnd);
            }
        }

        if (falhas.length() > 0) {
            contexto.mostraErro("Falha ao processar alguns registros:\n" + falhas);
        } else {
            contexto.setMensagemRetorno(linhas.length + " registro(s) atualizado(s) com sucesso.");
        }
    }
}
```

Por que abrir `JapeSession`/`execWithTX` manualmente por linha, em vez de deixar o `save()` cru do exemplo 1: aqui cada linha tem sua própria unidade de trabalho (`doWithTx`), então uma falha numa linha específica não impede o processamento das demais nem deixa uma alteração parcial daquela linha persistida — o `execWithTX` faz rollback só daquela iteração.

## Passo a passo (empacotamento e registro)
1. Crie um projeto Java na IDE de sua preferência (ex.: Eclipse, versão "for Java EE Developers" caso deseje depurar rodando um servidor de aplicação local).
2. Baixe a biblioteca de extensão do Sankhya-Om disponibilizada na tela de configuração da ação (o botão só aparece quando o tipo escolhido é "Rotina Java") e adicione-a ao build path do projeto.
3. Crie a classe da ação em um pacote próprio (convenção de domínio reverso, ex. `br.com.suaempresa...`, para evitar conflito de nomes) implementando `br.com.sankhya.extensions.actionbutton.AcaoRotinaJava`.
4. Implemente `doAction`, usando o objeto de contexto para ler parâmetros, consultar/alterar dados e definir a mensagem final.
5. Exporte o projeto como JAR contendo a(s) classe(s) da ação.
6. Em Configurações > Avançado > Módulo Java, crie um módulo com um Identificador único (mesma convenção de domínio reverso, pois serve para exportação/importação do módulo) e cadastre o JAR na aba correspondente — é esse identificador que `CustomModuleLoader` usa para carregar a classe em tempo de execução (ver "Cadeia de chamada").
7. Na aba "Ações" da tela, defina o tipo como "Rotina Java", selecione o módulo cadastrado e escolha a classe Java que implementa a ação.

## Chamando outras rotinas a partir do `doAction`

### Disparar uma Ação Agendada (`ScheduledAction`) a partir de um botão

Sim, é possível — via a classe utilitária oficial `br.com.sankhya.acaoagendada.ScheduledActionsUtils` (ou, em nível mais baixo, `org.cuckoo.core.SchedulerRuntime`), usada internamente pelo próprio serviço de controle de jobs do Sankhya (`sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/facades/ControleJobSPBean.java`):

```java
import org.cuckoo.core.SchedulerRuntime;

@Override
public void doAction(ContextoAcao contexto) throws Exception {
    String jobUid = "123"; // NUAAG (PK da tabela TSIAAG) da Ação Agendada já cadastrada na tela

    SchedulerRuntime.resumeJob(jobUid); // dispara a execução agora, via Quartz

    contexto.setMensagemRetorno("Rotina agendada disparada com sucesso.");
}
```

Restrições confirmadas no fonte:
- **Só funciona para jobs "de usuário"** (`JobMetadata.isInternal() == false`) — `resumeJob` lança `"Job interno não pode ser iniciado manualmente."` caso contrário. Ações Agendadas cadastradas pela tela normal já são não-internas por padrão.
- **É assíncrono**: o `doAction` dispara e retorna na hora; a Ação Agendada roda depois, no thread pool do Quartz, com sua própria sessão/transação/usuário-logado (conforme `AUTOTRAN`/`CODUSULOGIN` dela — ver `personalizacao-acao-agendada.md`), totalmente desacoplada da transação do botão. Não dá para capturar erro nem valor de retorno de volta.
- Prefira `ScheduledActionsUtils.startJob(BigDecimal jobUID)` a `SchedulerRuntime.resumeJob` direto em código de módulo de negócio — ele resolve o `SchedulerRuntime` correto considerando cluster (Hazelcast/múltiplos nós).

### Disparar outro Botão de Ação (`AcaoRotinaJava`) a partir de outro

Não existe uma API dedicada "execute o botão X" — mas o próprio framework carrega cada `AcaoRotinaJava` via `CustomModuleLoader.getClass(entityFacade, moduleID, className)` (o mesmo mecanismo de `JavaAction.prepareAndExecute`, ver "Cadeia de chamada"). Um `doAction` pode fazer o mesmo, de forma legítima e suportada:

```java
import br.com.sankhya.modelcore.custommodule.CustomModuleLoader;

AcaoRotinaJava outraAcao = (AcaoRotinaJava) CustomModuleLoader
    .getClass(EntityFacadeFactory.getDWFFacade(), outroModuloID, "br.com.suaempresa.acoes.OutraAcao")
    .newInstance();

outraAcao.doAction(contexto); // reaproveita o MESMO ContextoAcao: mesmo usuário, mesmas linhas selecionadas, mesmos parâmetros
```

Isso funciona porque `ContextoAcao` é apenas uma interface — repassar a mesma instância adiante é seguro. Se as duas classes estiverem no mesmo JAR/módulo, nem é preciso reflection: basta `new OutraAcao().doAction(contexto)` diretamente. Reflection via `CustomModuleLoader` só é necessária quando a ação-alvo está registrada em **outro** módulo Java.

### Disparar um Botão de Ação a partir de uma Ação Agendada (sentido inverso)

Aqui não é prático replicar o mesmo truque: `ContextoAcao` (o que `doAction` espera) é implementado apenas por `ServerSideAction.ExecutionContext`, que depende de estado específico de uma requisição de tela (linhas selecionadas, `EntityFacade` da chamada, `keyMembers` populados via `populateKeyMembers`) — não há como montar um `ContextoAcao` válido de dentro de um `onTime`. As alternativas reais:
1. **Extrair a lógica de negócio comum** para uma classe/método que não dependa de `ContextoAcao`, chamado tanto pelo `onTime` quanto pelo `doAction` — a via recomendada.
2. **Usar `ServiceCaller`** (ver `comunicacao-inter-modulos.md`) para invocar `ActionButtonsSPBean.executeJava` como um serviço completo, replicando o protocolo XML que a tela monta — mais pesado, só compensa se for necessário exatamente o mesmo pipeline (`updateRecords`, mensagens de retorno etc.).

## Boas práticas
- Mantenha o pacote da classe sob um domínio próprio da empresa/projeto para evitar colisão de nomes com classes de terceiros ou da própria Sankhya.
- Feche explicitamente qualquer consulta obtida via contexto assim que não for mais necessária (use `try/finally`).
- Sempre defina uma mensagem de retorno clara ao usuário ao final da execução, especialmente quando a ação cria ou altera registros financeiros ou de negócio.
- **Confira a configuração `txManual` do botão antes de assumir o comportamento transacional** (ver "Transação"). Com "Transação Manual" desmarcada, o `doAction` inteiro já é atômico por conta do framework; marcada, cada escrita é independente — abra `JapeSession`/`execWithTX` explicitamente ao redor do trecho crítico se precisar de tudo-ou-nada.
- **Não há pop-up de seleção de registro nem de anexo de arquivo disponível a partir do `doAction`** — o único client event implementado para botões de ação (`br.com.sankhya.actionbutton.clientconfirm`, em `sankhya-js/src/components/actionbutton/actionbutton.controller.js`) cobre apenas a confirmação (`confirmar`/`confirmarSimNao`). Um seletor de registro só é possível **declarativamente**, configurando um parâmetro do tipo `ENTITY` na tela do botão (abre o seletor antes do `doAction` rodar, não durante).
- Use `getLinhas()` (não assuma uma única linha) sempre que o botão de ação permitir seleção múltipla na tela — trate cada item individualmente, inclusive quanto a erros parciais (ver Exemplo 2).
