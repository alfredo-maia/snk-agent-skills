# Threading & Concorrência em Módulos (`br.com.sankhya.module.thread`)

No ecossistema Sankhya Om, a criação e gerenciamento de Threads, Pools e Executores Assíncronos deve seguir rigorosamente as abstrações do pacote `br.com.sankhya.module.thread`. **O uso de `new Thread()` ou `Executors.*` direto em código de produção é proibido**, pois gera vazamento de memória e impede o encerramento gracioso no descarregamento/hot-deploy de módulos pelo bootloader.

---

## 1. `SnkThread` (Threads Avulsas Monitoradas)

A classe `SnkThread` extende `java.lang.Thread` e associa automaticamente a thread criada ao `ClassLoader` do módulo correspondente em um mapa de rastreamento.

### 1.1 Por que usar `SnkThread` em vez de `Thread` nativa?
* **Prevenção de Vazamento de ClassLoader:** Durante a atualização de pacotes (hot-deploy pelo bootloader), o sistema executa `SnkThread.stopThreadByModule()`, interrompendo de forma controlada todas as threads ativas do módulo descarregado.
* **Diagnóstico e Rastreabilidade:** Permite a inspeção de threads ativas e geração de thread dumps identificados por módulo.

### 1.2 Exemplo Recomendado (Worker com Interrupção Cooperativa)

```java
import br.com.sankhya.module.thread.SnkThread;

public class ProcessadorFaturamentoWorker {

    public void iniciarProcessamentoAssincrono() {
        SnkThread worker = new SnkThread(() -> {
            try {
                // Loop de processamento respeitando interrupção cooperativa
                while (!Thread.currentThread().isInterrupted()) {
                    processarProximoLote();
                }
            } catch (Throwable e) {
                // Tratar ou logar erro via SankhyaLogger
            } finally {
                liberarEstadoRecursos();
            }
        }, "FaturamentoWorker_Proc1");

        // 1. Callback opcional de limpeza no momento do interrupt()
        worker.setOnInterrupt(() -> {
            fecharConexoesAbertas();
        });

        // 2. Definir daemon para não bloquear shutdown da JVM
        worker.setDaemon(true);

        // 3. auto-registra no ClassLoader do módulo e inicia
        worker.start();
    }

    private void processarProximoLote() { /* ... */ }
    private void fecharConexoesAbertas() { /* ... */ }
    private void liberarEstadoRecursos() { /* ... */ }
}
```

> ⚠️ **`isSnkThreadInterrupted()` vs `Thread.isInterrupted()`**: Prefira `worker.isSnkThreadInterrupted()` para verificar cancelamento em loops, pois a flag permanece `true` mesmo se o código interno capturar uma `InterruptedException`.

---

## 2. `ThreadPoolFactory` (Pools de Threads por Módulo)

Quando um módulo necessita de um pool de executores (`ExecutorService`), a criação **deve ser delegada ao `ThreadPoolFactory`**.

### 2.1 Por que usar `ThreadPoolFactory` em vez de `Executors.*`?
`ThreadPoolFactory.createExecutor(...)` registra o pool com uma **referência forte** vinculada ao `ClassLoader` do módulo. No descarregamento do módulo, `ThreadPoolFactory.shutdownPool(thread)` executa `shutdownNow()` em todos os pools do módulo, cancelando as tarefas pendentes.

### 2.2 Exemplo Recomendado (Pool de Threads com Factory Nomeada)

```java
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import br.com.sankhya.module.thread.ThreadPoolFactory;

public class ServicePoolManager {

    // Registra o ExecutorService vinculado ao ClassLoader do módulo
    private static final ExecutorService EXECUTOR = ThreadPoolFactory.createExecutor(
        new ThreadPoolFactory.Creator<ExecutorService>() {
            @Override
            public ExecutorService create() {
                return Executors.newFixedThreadPool(5, new MinhaThreadFactory("ModuloFaturamentoPool"));
            }
        }
    );

    // Sintaxe curta via Lambda / Method Reference (Java 8+)
    private static final ExecutorService SINGLE_EXECUTOR = ThreadPoolFactory.createExecutor(
        Executors::newSingleThreadExecutor
    );

    public void submeterTarefa(Runnable tarefa) {
        EXECUTOR.submit(tarefa);
    }
}
```

---

## 3. `ThreadLocalExecutor` (Execução Serial FIFO Assíncrona)

O `ThreadLocalExecutor` é utilizado quando uma thread precisa delegar tarefas para serem executadas de forma **assíncrona e estritamente sequencial (FIFO)** sem bloquear a thread principal e sem exigir sincronização manual entre as tarefas.

### 3.1 Ciclo de Vida em 3 Passos
1. **`bindExecutorToCurrentThread(nome)`**: Vincular o executor à thread corrente (armazenado em `ThreadLocal`).
2. **`submitToExecutor(nome, runnable)`**: Enfileirar tarefas para execução em série.
3. **`closeExecutorInThread(nome)`**: Drenar a fila pendente e encerrar a thread interna.

### 3.2 Exemplo Prático

```java
import br.com.sankhya.module.thread.ThreadLocalExecutor;

public class PipelineStatusService {

    private static final String EXECUTOR_NAME = "STATUS_PIPELINE_EXECUTOR";

    public void executarPipelineSerial() {
        try {
            // 1. Vincular o executor na thread chamadora
            ThreadLocalExecutor.bindExecutorToCurrentThread(EXECUTOR_NAME);

            // 2. Submeter tarefas (executarão em série, na ordem FIFO exata)
            ThreadLocalExecutor.submitToExecutor(EXECUTOR_NAME, () -> atualizarStatusEtapa1());
            ThreadLocalExecutor.submitToExecutor(EXECUTOR_NAME, () -> atualizarStatusEtapa2());
            ThreadLocalExecutor.submitToExecutor(EXECUTOR_NAME, () -> notificarConclusao());

        } finally {
            // 3. Fechar: drena a fila com as tarefas pendentes e encerra a thread
            ThreadLocalExecutor.closeExecutorInThread(EXECUTOR_NAME);
        }
    }

    private void atualizarStatusEtapa1() {}
    private void atualizarStatusEtapa2() {}
    private void notificarConclusao() {}
}
```

> ⚠️ **Regra Fundamental:** `bindExecutorToCurrentThread`, `submitToExecutor` e `closeExecutorInThread` **devem obrigatoriamente executar na mesma thread** chamadora (pois o vínculo é `ThreadLocal`). Chamadas `submitToExecutor` sem um `bind` prévio na mesma thread serão tratadas como **no-op silencioso** (a tarefa é descartada sem erro).

---

## 🛡️ Resumo de Boas Práticas e Regras de Ouro

| Abstração | Caso de Uso | Como Criar | Cuidados & Shutdown |
| :--- | :--- | :--- | :--- |
| **`SnkThread`** | Thread avulsa background. | `new SnkThread(runnable, "NomeThread")` | Usar `setDaemon(true)`; checar `isSnkThreadInterrupted()`. |
| **`ThreadPoolFactory`** | Pool de Threads (`ExecutorService`). | `ThreadPoolFactory.createExecutor(...)` | Proibido `Executors.*` direto; desligado via `shutdownPool`. |
| **`ThreadLocalExecutor`** | Fila serial FIFO vinculada à thread. | `ThreadLocalExecutor.bindExecutorToCurrentThread(...)` | Sempre chamar `closeExecutorInThread` ao final; `submit` sem `bind` é no-op. |
