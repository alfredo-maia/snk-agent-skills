xom# SankhyaLogger (`br.com.sankhya.util.log.SankhyaLogger`)

O `SankhyaLogger` é a API oficial de logging do ecossistema Sankhya (módulo `SankhyaUtil`). Ele substitui a classe legada `LogUtils` (agora `@Deprecated`) e o uso de `System.out.println`, entregando a ergonomia e os níveis semânticos do **Log4j** (`TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR`, `FATAL`) construídos sobre a infraestrutura nativa do servidor (JUL / JBoss LogManager), com suporte a **logging lazy com lambdas** e **alteração de nível em runtime sem restart**.

---

## 1. Níveis de Log e Semântica

| Nível | Uso Recomendado | Nome no Log | Valor Interno | Default |
| :--- | :--- | :--- | :--- | :--- |
| **`TRACE`** | Rastreamento minucioso de fluxo de execução em hot path. | `TRACE` | 400 | Desligado |
| **`DEBUG`** | Depuração em desenvolvimento ou investigação de falhas. | `DEBUG` | 500 (FINE) | Desligado |
| **`INFO`** | Marcos de progresso geral e eventos operacionais relevantes. | `INFO` | 800 | **ATIVO** |
| **`WARN`** | Situações inesperadas que não impedem a execução. | `WARN` | 900 (WARNING) | **ATIVO** |
| **`ERROR`** | Falha de uma operação específica; aplicação continua rodando. | `ERROR` | 1000 (SEVERE) | **ATIVO** |
| **`FATAL`** | Erro crítico com paralisação de serviço ou parada da JVM. | `FATAL` | 1100 | **ATIVO** |

> 📌 **Piso Padrão:** Por padrão (`INFO`), mensagens `INFO`, `WARN`, `ERROR` e `FATAL` são sempre gravadas. Chamadas `DEBUG` e `TRACE` ficam completamente silenciosas até a habilitação do nível.

---

## 2. Padrão Recomendado de Implementação (Quick Start)

```java
package br.com.meu.modulo;

import br.com.sankhya.util.log.SankhyaLogger;

public class ServicoFaturamento {

    // 1. OBRIGATÓRIO: Instância static final para evitar liberação pelo LogManager
    private static final SankhyaLogger LOGGER = SankhyaLogger.getLogger(ServicoFaturamento.class);

    public void processarFaturamento(String nuNota) {
        LOGGER.info("Processamento de faturamento iniciado para a nota: " + nuNota);

        // 2. Logging Lazy: a interpolação só executa se o nível DEBUG estiver ativado
        LOGGER.debug(() -> "Montando contexto completo para nota '" + nuNota + "': " + carregarDadosCustosos());

        try {
            executarRegraFaturamento(nuNota);
        } catch (Exception e) {
            // 3. Exceção SEMPRE no segundo parâmetro para preservar a stacktrace completa
            LOGGER.error("Falha ao faturar nota '" + nuNota + "'.", e);
        }
    }

    private String carregarDadosCustosos() {
        // Método pesado
        return "{...}";
    }
}
```

---

## 3. 3 Regras de Bolso Obrigatórias

1. **Sempre declare como `private static final SankhyaLogger LOGGER`**:
   O `LogManager` do Java mantém referências fracas (*weak references*) dos loggers. Sem uma referência forte estática, a configuração de nível dinâmica pode ser perdida na coleta de lixo.
2. **Utilize sobrecarga com Lambda (`Supplier<String>`) em mensagens custosas**:
   Para logs `DEBUG` e `TRACE` que concatenam strings ou chamam métodos auxiliares, use `LOGGER.debug(() -> "msg " + dados)` para garantir **custo zero de CPU/Memória** quando o nível estiver desligado.
3. **Passe o `Throwable` como segundo parâmetro**:
   Nunca concatene `e.getMessage()` na String da mensagem de erro. Passar o objeto `e` no segundo parâmetro (`LOGGER.error("msg", e)`) garante a gravação da **stacktrace completa** nos arquivos de log.

---

## 4. Substituição do Legado (`System.out.println` e `LogUtils`)

* ❌ **PROIBIDO `System.out.println`**: Polui o *stdout* do servidor, não aceita filtro de nível e gera gargalo de I/O em produção.
* ⚠️ **`LogUtils` DEPRECATED**: Substitua chamadas antigas para a nova API:

```java
// ANTES (Deprecated)
LogUtils.getLogger(MinhaClasse.class).log(Level.FINE, "msg");

// DEPOIS (SankhyaLogger)
private static final SankhyaLogger LOGGER = SankhyaLogger.getLogger(MinhaClasse.class);
LOGGER.debug(() -> "msg");
```

---

## 5. Configuração Dinâmica em Runtime (Sem Restart)

### 5.1 Via System Property (JVM)
É possível ajustar o nível por classe, por pacote hierárquico ou globalmente:

```bash
# Nível DEBUG para uma classe específica
-Dsankhya.log.level.br.com.meu.modulo.ServicoFaturamento=DEBUG

# Nível DEBUG para todo um pacote (Herança de Pacote)
-Dsankhya.log.level.br.com.meu.modulo=DEBUG

# Nível DEBUG Global para a aplicação inteira
-Dsankhya.log.level=DEBUG
```

### 5.2 Via Parâmetro de Sistema `SANKHYALOGLEVEL` (Tela de Parâmetros / TSIPAR)
Permite alterar o nível de log **com o sistema no ar em produção**, disparando broadcast para todos os nós do cluster sem reiniciar a aplicação.

Formato do valor do parâmetro:
```text
# Exemplo 1: Nível global em DEBUG
DEBUG

# Exemplo 2: Específico por pacote/classe
sankhya.log.level.br.com.meu.modulo=DEBUG;sankhya.log.level.com.sankhya.util=WARN

# Exemplo 3: Sintaxe resumida
INFO;br.com.meu.modulo=DEBUG
```
