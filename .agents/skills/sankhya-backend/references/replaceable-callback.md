# ReplaceableCallBack — Gerenciamento de Callbacks com Hot-Swap / Redeploy no Sankhya Om

O `ReplaceableCallBack` (`br.com.sankhya.util.ReplaceableCallBack`) é a classe utilitária do ecossistema Sankhya para gerenciar *listeners* e *callbacks* Java que precisam ser substituídos em tempo de execução (*hot-swap*) durante o *redeploy* de módulos no servidor WildFly.

---

## 💡 O Problema que ele Resolve

Em arquiteturas modulares do Sankhya Om, quando um módulo A se registra como *listener* em um módulo B (que permanece ativo na JVM), o *redeploy* do módulo A causa dois problemas graves:

1. **Vazamento de ClassLoader (`OutOfMemoryError`):** O módulo B continua segurando uma referência ao *listener* da versão antiga do módulo A, impedindo que o Garbage Collector colete o `ClassLoader` antigo.
2. **Exceções de Carga (`ClassCastException` / `NoClassDefFoundError`):** O módulo B tenta invocar métodos no *listener* antigo que aponta para classes já descarregadas.

---

## 🏛️ A Solução: Proxy Dinâmico Permanente

O `ReplaceableCallBack` cria um **Proxy Dinâmico Java (`java.lang.reflect.Proxy`)** que fica registrado permanentemente no Módulo B. O Proxy nunca muda de referência na JVM. O que muda a cada *redeploy* do Módulo A é apenas a implementação interna delegada (`delegator`).

```text
Módulo B (Gerador de Eventos) ──► Proxy Dinâmico (Permanente na JVM) ──► Módulo A (Delegator Atualizável)
```

---

## 🛠️ Como Utilizar (`ReplaceableCallBack.addOrUpdate`)

### Assinatura do Método
```java
public static <T> void addOrUpdate(
    String id,
    String domainName,
    T delegator,
    Class<T> type,
    Consumer<T> addFnc,
    Consumer<T> delFnc
)
```

### Parâmetros:
* **`id`:** Identificador único do callback dentro do domínio (ex.: `"NotificacaoVendasListener"`).
* **`domainName`:** Nome do contexto do módulo (ex.: `"modulo-faturamento"`).
* **`delegator`:** A instância da sua classe que implementa a interface do callback.
* **`type`:** A `Class<T>` da interface Java do listener (ex.: `VendaListener.class`).
* **`addFnc`:** `Consumer<T>` que registra o Proxy no módulo ou barramento gerador de eventos.
* **`delFnc`:** `Consumer<T>` executado para remover o listener quando o domínio/módulo for desinstalado.

---

## 💻 Exemplo Prático de Código

```java
import br.com.sankhya.util.ReplaceableCallBack;
import br.com.sankhya.model.listeners.VendaListener;
import br.com.sankhya.model.barramento.BarramentoVendas;

public class CustomVendaListener implements VendaListener {

    public void registrarListener() {
        ReplaceableCallBack.addOrUpdate(
            "CustomVendaListener",                      // id único
            "modulo-faturamento-social",               // domainName
            this,                                       // delegator (instância atual)
            VendaListener.class,                        // interface do listener
            proxy -> BarramentoVendas.get().addListener(proxy),   // addFnc (registra o proxy)
            proxy -> BarramentoVendas.get().removeListener(proxy) // delFnc (remove no undeploy)
        );
    }

    @Override
    public void onVendaFaturada(Long nuNota) {
        // Lógica executada quando a venda é faturada
    }
}
```

---

## ⚙️ Regras de Ouro para Uso no Sankhya Om

1. **Use `domainName` Único:** Prefira sempre o nome do contexto web ou identificador oficial do módulo para isolamento correto.
2. **Interfaces Obrigatórias:** O `ReplaceableCallBack` funciona apenas com **interfaces Java** (restrição do `java.lang.reflect.Proxy`). Não passe classes abstratas ou concretas no parâmetro `type`.
3. **Limpeza Automática:** No *undeploy* do módulo, invoque `ReplaceableCallBack.removeDomain("modulo-faturamento-social")` para desregistrar todos os proxies e liberar memória de forma 100% limpa.
