# Jape — Conceitos Fundamentais (Sessão e Transação)

O Jape é o framework de persistência de dados da Sankhya: mapeia classes/instâncias em tabelas relacionais e fornece métodos de consulta, inclusão, alteração e remoção de registros, evitando SQL manual na maior parte dos casos (embora consultas nativas via NativeSql também sejam suportadas).

## Sessão

Sessão é o estado de comunicação entre a aplicação e o banco de dados: é ela que representa a conexão ativa usada para ler ou alterar dados em instâncias mapeadas. Um objeto de sessão não deve ficar aberto indefinidamente — o padrão é abrir a sessão só quando necessário e fechá-la logo em seguida.

- **Abertura**: feita com `JapeSession.open()`, que retorna um `SessionHandle` — o objeto que guarda os metadados daquela sessão.
- **Fechamento**: feito com `JapeSession.close(hnd)`, liberando os recursos associados.
- **Padrão obrigatório**: abrir dentro de um bloco `try` e fechar dentro do `finally` correspondente, garantindo que a sessão seja sempre encerrada mesmo se ocorrer uma exceção.

```java
SessionHandle hnd = null; // identifica o início de uma sessão

try {
    hnd = JapeSession.open(); // abertura da sessão

    hnd.execWithTX(new JapeSession.TXBlock() {
        public void doWithTx() throws Exception {
            // operações em entidades ou NativeSQL
        }
    });
} finally {
    JapeSession.close(hnd); // fechamento da sessão, sempre executado
}
```

### Timeout de sessão
Toda sessão tem um limite de tempo para evitar deadlocks ou conflitos prolongados no banco. Para operações que sabidamente demoram mais que o limite padrão, é possível desativar esse comportamento com `hnd.setCanTimeout(false)`, chamado logo após a abertura da sessão.

## Transação

Uma transação é uma sequência de operações no banco tratada como uma unidade indivisível: ou todas as operações são aplicadas, ou nenhuma é. Toda transação está associada a uma sessão e existe para garantir dois objetivos: manter a integridade dos dados mesmo diante de falhas, e isolar operações concorrentes sobre o banco.

- **Commit**: quando todas as operações da transação terminam com sucesso, as alterações são persistidas em definitivo.
- **Rollback**: se qualquer operação falhar, todas as alterações da transação são desfeitas, como se nada tivesse acontecido.

> **Base tecnológica confirmada no fonte (`sankhyaw/JAPE/src/br/com/sankhya/jape/core/JapeSession.java`):** o Jape é construído sobre **EJB 2.x (Stateless Session Beans, `javax.ejb.SessionBean`) gerado via XDoclet** e **JTA** (`javax.transaction.TransactionManager`/`Transaction`, obtido por `TXManagerUtil.lookup()`), rodando sobre o WildFly/JBoss. A tag `@ejb.transaction type="Required"` **não é uma anotação Java real** — é um comentário Javadoc processado em build-time pelo XDoclet, que gera o descritor de EJB (atributo de transação do container) a partir dele. Confirmado em dezenas de SPBeans reais, ex. `sankhyaw/MGE-Armazem-Model/src/br/com/sankhya/armazem/model/services/PesagemSPBean.java`, sempre em conjunto com `@ejb.interface-method`.

### Transação automática
É o modelo padrão, usado para qualquer tipo de operação no banco dentro de um serviço/componente gerenciado pelo container de aplicação (SPBean). Basta anotar o método de serviço com a tag XDoclet de transação obrigatória do EJB:

```java
/**
 * @ejb.interface-method tview-type="remote"
 * @ejb.transaction type="Required"
 */
public void meuMetodoDeServico(ServiceContext ctx) throws MGEModelException {
    // ...
}
```

Nesse modelo, o **container EJB** (não o `JapeSession` diretamente) controla abertura, commit e rollback via JTA — o desenvolvedor não gerencia `SessionHandle` manualmente dentro do método de serviço. Internamente, quando o Jape detecta uma transação JTA já ativa no contexto da thread (`bindToCurrentTransaction()`), ele apenas se vincula a ela (`hasTransaction = true`) em vez de abrir uma nova.

Outros valores comuns de `type` usados no ecossistema (herdados do modelo de atributos de transação do EJB 2.x): `Required` (usa a TX ativa ou cria uma nova — o mais comum), `Supports` (participa da TX se já existir uma, mas não exige — comum em métodos só de leitura, ver `PesagemSPBean`), `RequiresNew` (sempre inicia uma nova TX, suspendendo a atual, se houver), `Mandatory` (exige TX ativa, falha se não houver), `NotSupported`/`Never` (executa fora de contexto transacional).

### Transação manual
É usada em operações pontuais e curtas, fora do ciclo de vida de um serviço gerenciado — por exemplo, um trecho isolado de código onde cada interação com o banco é independente das demais. Segue exatamente o mesmo padrão de sessão mostrado acima: abrir com `JapeSession.open()` dentro de um `try`, executar as operações dentro de `execWithTX`, e fechar com `JapeSession.close(hnd)` no `finally`.

Também é possível associar propriedades de contexto à sessão manual, úteis para regras de negócio ou listeners que precisem desses dados durante a transação:

```java
JapeSession.putProperty("usuario_logado", CODUSU);
JapeSession.putProperty("emp_usu_logado", usuVO.getCODEMP());
JapeSession.putProperty("dh_atual", new Timestamp(System.currentTimeMillis()));
```

Por baixo dos panos, `hnd.execWithTX(TXBlock)` (`JapeSession.java:1772`) segue este ciclo:
1. Falha rápido se a sessão já tem uma transação em andamento (`hasTransaction`).
2. `beginTransaction()` — suspende qualquer TX residual da thread e inicia uma nova via `TransactionManager` (JTA).
3. Executa `blk.doWithTx()`.
4. Sucesso → `tx.commit()`. Exceção → `tx.rollback()` (erros de rollback são silenciados propositalmente, pois o que importa é propagar a exceção original).
5. `finally`: libera locks pendentes (`clean(false)`) e limpa o contexto transacional da thread (`cleanContextTransaction()`).

**Retry automático em deadlock:** se o `TXBlock` implementar a subinterface `TXBlockRedoable` (em vez de `TXBlock`), o Jape reexecuta a transação automaticamente em caso de deadlock de banco (`TXLock.isDatabaseDeadLockException`), respeitando o limite de tentativas da system property `jape.manual-tx.deadlock.max-retry` (default `0`, ou seja, sem retry) e o intervalo `jape.tx.sleep.between.retry` (default `1000` ms).

### Variantes de execução de transação (métodos utilitários estáticos do `JapeSession`)
Além do par manual `open`/`execWithTX`/`close`, o `JapeSession` expõe atalhos estáticos que abrem sessão, executam e fecham tudo internamente — úteis quando não se quer gerenciar o `SessionHandle` manualmente:

| Método | Comportamento |
|---|---|
| `JapeSession.execEnsuringTX(TXBlock)` | Se já existe uma TX ativa no handle atual, apenas executa o bloco nela; caso contrário, abre uma nova TX (`execWithTX`). Útil em código utilitário chamado tanto de dentro quanto de fora de um contexto transacional. |
| `JapeSession.execWithNoTX(NoTXBody)` | Suspende a sessão/TX atual da thread, abre uma sessão nova **sem transação**, executa o bloco e restaura a sessão original ao final. Usado quando é preciso ler dados fora do isolamento da transação corrente. |
| `JapeSession.execWithAutonomousTX(NewTXBody)` | Suspende a sessão atual, abre uma sessão nova e independente **com sua própria transação** (commit/rollback isolados da TX que chamou), e restaura a sessão original ao final. Equivale a uma transação "autônoma" — o resultado é persistido mesmo que a TX externa faça rollback depois. Usa `DistributedTransaction.doWithNonDistributedTransaction` e desliga os transaction listeners da sub-sessão (`transactionListenersActive = false`) para evitar deadlock com a TX principal. |
| `JapeSession.execWithAutonomousFakeTX(NewTXBody)` | Igual à anterior, mas a sub-transação sempre é revertida ao final (ver "fake transaction" abaixo) — útil para simulações/dry-run que não podem afetar o banco. |
| `hnd.execWithFakeTX(TXBlock)` | Executa o bloco dentro de uma transação real (para aproveitar validações/listeners que dependem de TX), mas força `rollback()` mesmo em caso de sucesso (`fakeTransaction = true`). Útil para validar uma operação sem persisti-la de fato. |

#### Exemplos de uso

**`execEnsuringTX`** — código utilitário chamado tanto de dentro de um serviço transacional quanto isoladamente:

```java
public void atualizaSaldo(DynamicVO contaVO) throws Exception {
    JapeSession.execEnsuringTX(new JapeSession.TXBlock() {
        public void doWithTx() throws Exception {
            EntityFacade facade = EntityFacadeFactory.getDWFFacade();
            facade.setValueObject(contaVO);
        }
    });
}
```

**`execWithNoTX`** — leitura que precisa enxergar o estado já commitado no banco, ignorando o isolamento da transação corrente (ex.: checar um valor que outra sessão possa ter alterado):

```java
BigDecimal saldoAtual = (BigDecimal) JapeSession.execWithNoTX(new JapeSession.NoTXBody() {
    public Object run() throws Exception {
        return NativeSql.getBigDecimal("SALDO", "TGFCON", "CODCONTA = ?", codConta);
    }
});
```

**`execWithAutonomousTX`** — log de auditoria que deve ser persistido mesmo que a operação principal sofra rollback depois:

```java
JapeSession.execWithAutonomousTX(new JapeSession.NewTXBody() {
    public Object run() throws Exception {
        EntityFacade facade = EntityFacadeFactory.getDWFFacade();
        DynamicVO logVO = facade.getDefaultValueObjectInstance("LogAuditoria");
        logVO.setProperty("DESCRICAO", "Tentativa de alteração de limite de crédito");
        facade.createEntity("LogAuditoria", logVO);
        return null;
    }
});
```

**`execWithAutonomousFakeTX`** — simulação isolada que dispara listeners/validações de uma entidade sem persistir nada, mesmo em paralelo a uma TX principal em andamento:

```java
JapeSession.execWithAutonomousFakeTX(new JapeSession.NewTXBody() {
    public Object run() throws Exception {
        EntityFacade facade = EntityFacadeFactory.getDWFFacade();
        DynamicVO vo = facade.getDefaultValueObjectInstance("Beneficio");
        vo.setProperty("CODEVENTO", codEvento);
        facade.createEntity("Beneficio", vo); // dispara beforeInsert do listener, mas nunca é commitado
        return null;
    }
});
```

**`hnd.execWithFakeTX`** — validar uma inclusão (aproveitando os listeners da entidade) sem gravar de fato, dentro de uma sessão já aberta manualmente:

```java
SessionHandle hnd = null;
try {
    hnd = JapeSession.open();
    hnd.execWithFakeTX(new JapeSession.TXBlock() {
        public void doWithTx() throws Exception {
            EntityFacade facade = EntityFacadeFactory.getDWFFacade();
            DynamicVO vo = facade.getDefaultValueObjectInstance("Beneficio");
            vo.setProperty("CODEVENTO", codEvento);
            facade.createEntity("Beneficio", vo); // valida via listener; rollback garantido ao final
        }
    });
} finally {
    JapeSession.close(hnd);
}
```

### Quando usar cada uma
- **Transação automática** (`@ejb.transaction type="Required"`): sempre que o código estiver dentro de um método de serviço (SPBean) já gerenciado pelo container — é o caso mais comum.
- **Transação manual** (`JapeSession.open`/`execWithTX`/`close`): trechos de código fora desse ciclo de vida — rotinas utilitárias, jobs ou snippets isolados — onde cada execução é curta e independente.
- **`execEnsuringTX`**: código utilitário/compartilhado que pode ser chamado tanto dentro quanto fora de uma TX já aberta, e não deve abrir uma segunda TX por engano.
- **`execWithAutonomousTX`**: quando uma operação precisa ser persistida de forma independente da TX corrente (ex.: log de auditoria que deve sobreviver mesmo se a operação principal der rollback).
- **`execWithFakeTX` / `execWithAutonomousFakeTX`**: validações ou simulações que precisam rodar dentro do pipeline transacional (para dispararem listeners/regras) mas cujo resultado não pode ser persistido.

## Referência completa dos métodos de `JapeSession`

Levantamento feito diretamente em `sankhyaw/JAPE/src/br/com/sankhya/jape/core/JapeSession.java` (2285 linhas). Organizado por categoria de uso — a maioria dos métodos abaixo nunca precisa ser chamada em código de aplicação (é infraestrutura interna do Jape), mas conhecer sua existência ajuda a entender o comportamento observado em produção (deadlocks, timeouts, reuso de conexão).

### Ciclo de vida da sessão
| Método | Utilidade |
|---|---|
| `JapeSession.open()` / `open(userID)` / `openWithGlobalID(id)` / `open(OpenProperties)` | Abrem uma sessão (ou um novo `SessionHandle` empilhado, se já existir uma sessão na thread). É o único ponto de entrada para operações Jape — sempre a primeira chamada de um bloco de persistência. `OpenProperties` permite fixar `userID`, `globalID` (para permitir interromper a sessão remotamente por esse ID) e tradução de datasource. |
| `JapeSession.close(SessionHandle hnd)` | Fecha o handle passado — se for o último da pilha, encerra a sessão de fato (libera locks, fecha conexões, desregistra do `SessionManager`). Uso obrigatório em `finally`. |
| `JapeSession.closeNow()` | Fecha à força a sessão da thread atual, mesmo com handles empilhados — dispositivo de emergência/limpeza, não uso normal de aplicação. |
| `getCurrentSession()` | Recupera a `JapeSession` vinculada à thread atual; lança erro se não houver sessão aberta, se ela expirou (`hasTimedout`) ou foi interrompida (`isInterrupted`). É o que toda API estática do Jape usa internamente para "achar" a sessão corrente. |
| `hasCurrentSession()` | Verifica sem lançar exceção se a thread atual já tem sessão aberta — útil para código utilitário que precisa decidir se abre uma sessão própria ou reaproveita a existente (é a base do `execEnsuringTX`). |
| `getTopMostHandle()` | Retorna o handle no topo da pilha da sessão (o mais recentemente aberto) — usado internamente para decidir qual handle "possui" a conexão JDBC corrente. |
| `interrupt()` / `interrupt(type)` / `isInterrupted()` / `getInterruptionType()` | Permitem marcar uma sessão em andamento como interrompida (ex.: usuário cancelou a operação na UI, ou um admin encerrou a sessão remotamente por `globalID`). A próxima chamada a `getCurrentSession()` nessa thread lança `JapeSessionInterruptedError`. |
| `markAsTimedout()` / `hasTimedout()` | Suporte ao mecanismo de timeout de sessão (ver seção "Timeout de sessão" acima) — o `SessionManager` marca a sessão como expirada em background; `getCurrentSession()` propaga o erro na próxima chamada. |
| `canTimeout()` / `hnd.setCanTimeout(boolean)` | Consulta/desliga o timeout padrão da sessão para operações sabidamente longas. |

### Transação
| Método | Utilidade |
|---|---|
| `hnd.execWithTX(TXBlock)` | Núcleo da transação manual — abre TX JTA, executa o bloco, commit/rollback automático (ver seção anterior). |
| `hnd.execWithFakeTX(TXBlock)` | Mesma mecânica, mas sempre faz rollback ao final (validação sem persistir). |
| `JapeSession.execEnsuringTX(TXBlock)` | Executa no handle atual reaproveitando a TX se já existir, ou abre uma nova caso contrário — evita erro de "transação já em andamento" em código chamado de contextos variados. |
| `JapeSession.execWithNoTX(NoTXBody)` | Suspende a sessão atual, roda um bloco numa sessão nova sem transação, e restaura a sessão original — usado para leituras fora do isolamento da TX corrente. |
| `JapeSession.execWithAutonomousTX(NewTXBody)` / `execWithAutonomousFakeTX(NewTXBody)` | Transação independente/autônoma, isolada da TX chamadora (ver seção anterior). |
| `beginTransaction()` (instância e `hnd`) | Inicia a transação JTA de fato (`tm.suspend()` + `tm.begin()` + `bindToCurrentTransaction()`). Chamado internamente por `execWithTX`; raramente usado diretamente pela aplicação. |
| `suspendCurrentTransaction()` / `cleanContextTransaction()` | Suspendem/limpam a transação JTA associada à thread no `TransactionManager`, sem mexer no estado da `JapeSession`. Suporte interno a `execWithNoTX`/`execWithAutonomousTX`. |
| `JapeSession.suspend()` → `SuspendHandle.resume()` | Par de baixo nível que tira a sessão (e a TX, se houver) da thread e devolve depois — é o mecanismo usado por `execWithNoTX`/`execWithAutonomousTX` para isolar a sub-execução. |
| `hasTransaction()` | Informa se a sessão tem transação ativa no momento — usado por `execEnsuringTX` e por várias validações internas (`addTxProperty` etc. falham sem TX ativa). |
| `isFakeTransaction()` | Indica se a transação atual será revertida propositalmente ao final (ver `execWithFakeTX`). |

### Propriedades de sessão e de transação
| Método | Utilidade |
|---|---|
| `JapeSession.putProperty(name, value)` / `getProperty(name[, default])` / `getPropertyAsString/Boolean/BigDecimal` / `getRequiredProperty*` / `removeProperty(name)` | Contexto arbitrário de **sessão** (sobrevive à sessão inteira, não só a uma TX) — ex.: usuário logado, empresa, data/hora de referência, consumido por regras de negócio e listeners. `getRequiredProperty*` lança exceção se a chave não existir (uso para pré-condições). |
| `getProperties()` | Retorna uma cópia (snapshot) de todas as propriedades da sessão atual. |
| `addTxProperty(name, value)` / `getTxProperty(name)` | Como as anteriores, mas escopadas à **transação** atual — exigem `hasTransaction == true`, e são limpas automaticamente quando a TX termina (`TXListener.afterCompletion`). Útil para estado que não deve vazar entre transações da mesma sessão. |
| `JapeSession.putOnTXCache(key, value)` / `getFromTXCache(key)` | Cache de conveniência amarrado à transação (via `TXCacheEntry`), só ativo se houver TX corrente — evita recomputar valores dentro do mesmo commit/rollback. |
| `getRuntimeConfig(entityName, propName, def)` / `setRuntimeConfig(...)` | Configurações de runtime por entidade dentro da sessão (ex.: ligado a `turnOffCalculatedFieldByGroup`) — permitem desligar comportamento padrão (como campos calculados) pontualmente para aquela sessão. |
| `turnOffCalculatedFieldByGroup(entityName, groupName)` / `getTurnOffCalculatedFields(entityName)` | Desliga grupos de campos calculados (BeanShell/SQL) de uma entidade durante a sessão — otimização para rotinas em lote que não precisam desses valores. |

### Rastreamento de VOs carregados (sincronização automática)
| Método | Utilidade |
|---|---|
| `registryVOLoad(entityName, vo)` | Registra (com `WeakReference`, para não vazar memória) todo `DynamicVO` carregado durante uma transação ativa, para que possa ser sincronizado automaticamente se a mesma entidade sofrer `setValueObject` em outro ponto da mesma sessão. Só registra se `PROPAGATE_UPDATE_TO_LOADED_VOS` estiver habilitado (default `true`) e o VO não estiver "desplugado". |
| `getVOsLoadedOnThisSession(entityName, pk)` | Recupera os VOs já carregados daquela entidade/PK nesta sessão — usado para propagar updates a todas as referências em memória. |
| `registryAsUnpluggedVO(entityName, vo)` | Remove um VO da sincronização automática — para quando a aplicação quer manter deliberadamente uma cópia "congelada" de um registro. |
| `registryUpdateForEntity` / `getUpdateCounterForEntity` | Contador de updates por entidade/PK na sessão — evita usar uma versão desatualizada do VO num novo update. |
| `incrementRowVersionOnSession` / `getRowVersionOnSession` | Controle de versão de linha por sessão: uma vez carregada, uma linha só é recarregada do banco se sofrer update — otimização de leitura repetida. |
| `addToLoadOnFindCache(entity, data)` / `getFromLoadOnFindCache(entity)` | Cache de resultados de `find` com a opção `load-on-find="true"` do mapeamento XML da entidade (ver exemplo do `Beneficio` mais abaixo). |

### Conexão JDBC
| Método | Utilidade |
|---|---|
| `openJDBCConnection(dsName, ds[, bindNewConnectionToSession])` | Obtém uma `Connection`, reaproveitando a conexão já vinculada ao handle "dono" da TX/sessão quando possível (evita abrir uma conexão nova por operação). Base de todo acesso JDBC do Jape, incluindo `NativeSql`. |
| `canReuseJDBCConnection()` | Informa se o handle atual permite reaproveitar conexões JDBC entre chamadas aninhadas. |
| `ConnectionRepositoy` (classe interna) | Mantém as conexões abertas indexadas por transação + datasource, fechando-as no encerramento do handle ou da TX (`closeConnectionsOfThisTX`). Não é para uso direto — é o que garante que uma sessão não vaze conexões. |

### Locks, deadlock e diagnóstico
| Método | Utilidade |
|---|---|
| `enlist(pk, container)` / `isEnlisted(pk, container)` | Registram/consultam entidades "travadas" (lock otimista/pessimista) pela sessão durante a transação. |
| `addPessimisticLockEntity(fullEntityName)` / `usePessimisticLock(fullEntityName)` | Marcam uma entidade para usar lock pessimista nesta sessão. |
| `thisSessionIsWaitingFor(...)` / `checkForDeadLock(...)` | Implementam a detecção de deadlock **em memória, entre sessões Jape da mesma JVM** (distinta de deadlock de banco) — quando duas sessões esperam recursos uma da outra, a de menor prioridade/mais nova é abortada com `DeadLockError`. Não é para chamar diretamente; é o mecanismo por trás de mensagens de log "Deadlock detectado". |
| `getPriorityLevel()` / `setPriorityLevel(int)` | Prioridade da sessão (`LOW_PRIORITY`/`NORMAL_PRIORITY`/`HIGH_PRIORITY`) usada para decidir qual sessão "morre" em caso de deadlock em memória. |
| `dumpSession(buf)` | Gera um relatório de diagnóstico completo da sessão (tempo aberto, stacktrace de abertura, locks, estado de espera) — usado em logs de troubleshooting de sessões travadas/lentas. |
| `releaseLocksForcibly()` / `doAfterCloseDelayed()` | Mecanismos de segurança acionados pelo `SessionManager` para liberar locks de sessões que travaram (deadlock/timeout) e não terminaram corretamente. |
| `getCurrentStackTrace()` / `generateStackTraceInfo(thread)` | Suporte a diagnóstico — capturam o stacktrace da sessão para os logs de deadlock/timeout. |

### Callbacks e listeners de transação
| Método | Utilidade |
|---|---|
| `addCloseListener(Runnable)` | Registra callback disparado quando o handle é fechado — para liberar recursos vinculados à sessão. |
| `registryTXLockUnlocker(Runnable)` | Callback específico para liberar locks quando a sessão é encerrada forçadamente. |
| `hnd.addOnFailureTXTask(Runnable)` / `hnd.addOnSucessTXTask(Runnable)` | Registram ações a executar apenas se a transação falhar ou tiver sucesso, respectivamente (via `TXManagerUtil`) — ideal para efeitos colaterais condicionais (ex.: só enviar notificação se o commit realmente ocorrer). |
| `setTxBeforeRedoAction(Runnable)` | Ação executada antes de cada nova tentativa de retry em caso de deadlock (`TXBlockRedoable`). |
| Classe interna `TXListener` (`beforeCompletion`/`afterCompletion`) | Sincronização JTA que limpa propriedades de TX, libera locks e opcionalmente chama uma stored procedure "before commit" configurada via a system property `jape.ds.call.before.commit.proc` — mecanismo de validação de último nível antes do commit, fora do alcance de triggers de banco. |

### Identificação e metadados da sessão
| Método | Utilidade |
|---|---|
| `getUid()` | Identificador único da sessão (prefixado pelo `userID`, quando houver) — aparece nos logs de diagnóstico e deadlock. |
| `getSessionGlobalID()` | Retorna o `globalID` opcional definido na abertura (`openWithGlobalID`), usado para permitir que outra parte do sistema localize e interrompa essa sessão remotamente. |
| `getStartTime()` / `getCloseTime()` | Timestamps de abertura/fechamento, usados em diagnóstico de performance. |
| `getOwnerThread()` | Thread dona da sessão — o Jape é **thread-affine**: uma sessão pertence a uma única thread por vez (daí `ThreadLocal currentSession`). |

## Acesso a dados

Depois de aberta a sessão, o acesso aos dados é feito através de um `EntityFacade` (obtido via `EntityFacadeFactory.getDWFFacade()`), que trabalha em cima do mapeamento definido no Dicionário de Dados. Os principais métodos são:

- **getDefaultValueObjectInstance(instancia)**: cria um `DynamicVO` vazio (valores padrão) para a instância informada — ponto de partida para uma inclusão.
- **findEntityByPrimaryKeyAsVO(instancia, pk[])**: busca um registro pela chave primária, retornando um `DynamicVO`. A ordem dos valores do array deve seguir exatamente a ordem da PK da tabela.
- **findByDynamicFinderAsVO(finder)**: busca uma coleção de registros por critério customizado (via `FinderWrapper`, com uma expressão SQL parametrizada e o array de parâmetros na mesma ordem da expressão).
- **createEntity(instancia, vo)**: inclui um novo registro a partir de um `DynamicVO` preenchido. Exige uma transação ativa (automática ou manual).
- **setValueObject(vo)**, chamado a partir de uma entidade já carregada (`PersistentLocalEntity`): altera um registro existente. Também exige transação ativa.
- **removeEntity(instancia, pk[])**: remove um registro pela PK. Exige transação ativa.
- **removeByCriteria(finder)**: remove registros que atendam a um critério customizado, retornando a quantidade removida. Exige transação ativa.

Como alternativas ao `EntityFacade` diretamente, existem: o **JapeWrapper** (DAO genérico obtido via `JapeFactory.dao(instancia)`, com métodos simplificados como `findByPK`) e o **NativeSql**, para quando é necessário executar SQL nativo parametrizado dentro da mesma sessão/transação.

## Entity Listener

Listeners são regras de negócio associadas a uma entidade no Dicionário de Dados, disparadas automaticamente pelo Jape em eventos de inclusão, alteração ou remoção de registro. Diferente de uma regra chamada manualmente, o listener roda dentro do controle de sessão/transação do próprio Jape.

Os eventos disponíveis (interface `PersistenceEventListener`) são: `beforeInsert`, `afterInsert`, `beforeUpdate`, `afterUpdate`, `beforeDelete`, `afterDelete`, `afterRetrieveValueObject` e `afterLoadValueObject` (este último executado uma vez por registro e por transação, no caso de entidades somente leitura).

Para implementar um listener: crie uma classe que estenda `PersistenceEventAdapter` (que já implementa a interface), sobrescreva os métodos de evento desejados, e registre a classe no XML de mapeamento da entidade correspondente no Dicionário de Dados, através da tag `event-listener`, informando o nome completo da classe.

```java
public class BeneficioListener extends PersistenceEventAdapter {

    @Override
    public void beforeInsert(PersistenceEvent event) throws Exception {
        validaBeneficio((DynamicVO) event.getVo());
    }

    @Override
    public void beforeUpdate(PersistenceEvent event) throws Exception {
        validaBeneficio((DynamicVO) event.getVo());
    }

    private void validaBeneficio(DynamicVO benVO) throws Exception {
        if (benVO.asInt("CODEVENTO") == benVO.asInt("CODEVENTOEMP")) {
            throw SKError.registry(TSLevel.ERROR, "BEN_E00001",
                new Exception("O código do evento do benefício não pode ser igual ao código do evento da empresa."));
        }
    }
}
```

```xml
<entity name="Beneficio" main-object="Beneficio" commit-type="D">
    <runtime max-results="50000" timeout="20" load-on-find="true" />
    <event-listener class="br.com.sankhya.beneficio.model.entitylisteners.BeneficioListener" />
</entity>
```

## Comunicação até o banco de dados

Levantado em `sankhyaw/JAPE/src/br/com/sankhya/jape/{core/JapeSession.java, util/DataSourceWrapper.java, dao/ConnectionProxy.java, dao/ReusedConnectionProxy.java}`.

```
Código de aplicação (SPBean / Regra / Listener / snippet)
        │
        ├─ EntityFacade / JapeWrapper (DAO)   → objetos mapeados (DynamicVO)
        └─ NativeSql                          → SQL nativo parametrizado
        │
        ▼
JapeSession.openJDBCConnection(dsName, ds)     [JapeSession.java:1034]
        │  procura conexão já vinculada ao handle "dono" da TX/sessão
        │  (ConnectionRepositoy, indexado por txID + datasource)
        ▼
DataSourceWrapper (implements javax.sql.DataSource)
        │  faz JNDI lookup (InitialContext.doLookup) do DataSource
        │  configurado no WildFly, com cache do lookup por nome
        ▼
DataSource gerenciado do WildFly (IronJacamar / pool JCA)
        │  entrega uma Connection física do pool
        ▼
ConnectionProxy.wrapConnection(...)
        │  proxy que NÃO fecha a conexão física no close() lógico —
        │  só a devolve de fato quando o handle/TX "dono" é encerrado
        ▼
ReusedConnectionProxy.wrapProxy(...)
        │  segundo proxy: intercepta close() e faz apenas um "reset"
        │  (ResourceResetPoint), permitindo que a MESMA conexão seja
        │  emprestada várias vezes dentro do mesmo handle sem
        │  round-trip ao pool
        ▼
java.sql.Connection real → PreparedStatement/CallableStatement → banco
```

A transação em si (commit/rollback) é coordenada por fora disso, via **JTA** (`TransactionManager` do WildFly, ver seção "Transação" acima) — a conexão JDBC apenas participa como recurso enlistado nessa transação.

## O que o Jape tem de melhor para performance

1. **Reuso agressivo de conexão JDBC dentro da sessão/transação.** `openJDBCConnection` desce a pilha de `SessionHandle`s procurando um handle que já tenha uma conexão aberta para aquele datasource+transação (`connectionHolder`), e só abre conexão nova se realmente não existir uma — uma sessão inteira pode rodar dezenas de operações numa única conexão física.

2. **Double-proxy de conexão (`ConnectionProxy` + `ReusedConnectionProxy`).** O `close()` lógico chamado pelo código de aplicação não fecha a conexão de verdade — só sinaliza "terminei de usar por agora". A conexão real só volta ao pool quando o handle dono é fechado. Reduz drasticamente idas ao pool do WildFly em rotinas que abrem/fecham vários `NativeSql`/finders em sequência.

3. **Cache de `PreparedStatement` por handle (`sessionStatmentCache`).** `registryStatementCacheTo(entityName)` + `cacheStatement`/`getStatementFromCache` reaproveitam o mesmo `Statement` preparado entre chamadas repetidas na mesma sessão, evitando reparsear/replanejar o SQL no banco a cada execução. `NativeSql.setReuseStatements(true)` / `setIdStatementFromCache(id)` expõem esse cache para SQL nativo.

4. **Rastreamento de VOs carregados (`registryVOLoad` / `getVOsLoadedOnThisSession`).** Evita releituras redundantes: se o mesmo registro já foi carregado nesta sessão, updates subsequentes propagam para as referências em memória em vez de forçar um novo SELECT.

5. **Cache de row-version por sessão (`incrementRowVersionOnSession`/`getRowVersionOnSession`).** Uma linha só é recarregada do banco se sofreu update dentro da própria sessão — leituras repetidas da mesma PK sem alteração não geram round-trip novo.

6. **`load-on-find` cache (`addToLoadOnFindCache`).** Para entidades mapeadas com `<runtime load-on-find="true">` (como no exemplo `Beneficio` acima), os resultados de find ficam em cache por sessão — otimização para entidades de referência/lookup consultadas repetidamente.

7. **Batch de escrita real (`NativeSql.addBatch()` / `flushBatchTail()`).** Suporte nativo a JDBC batch (`PreparedStatement.addBatch`) para inserções/atualizações em massa, evitando um round-trip de rede por linha.

8. **Transações autônomas/fake sem reabrir sessão do zero.** `execWithAutonomousTX`/`execWithNoTX` reaproveitam a infraestrutura de conexão (`DistributedTransaction.doWithNonDistributedTransaction`) em vez de forçar uma sessão completamente nova e cara, e desligam listeners de transação da sub-sessão (`transactionListenersActive = false`) para evitar deadlock/overhead desnecessário.

9. **Retry de deadlock em vez de falha imediata.** `TXBlockRedoable` reexecuta a transação automaticamente em deadlock de banco (com backoff via `jape.tx.sleep.between.retry`) — evita que o cliente reimplemente essa lógica, e reduz falhas transientes sob concorrência.

10. **Controle de volume de dados no `NativeSql`.** `findersMaxRows`, `setFetchSize` e `setMaxRows` limitam o volume trafegado quando não é necessário o resultado completo — controla memória e tempo de resposta em consultas potencialmente grandes.