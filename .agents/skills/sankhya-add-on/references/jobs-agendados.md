# Jobs Agendados (`@Job`)

## O que é

A anotação `@Job` substitui o modelo antigo de rotinas agendadas (que exigia um EJB Bean acoplado a um arquivo `mgeschedule.xml` separado) por uma configuração 100% declarativa dentro da própria classe Java. O ganho principal é ter uma única fonte da verdade: a classe do Job define tanto a lógica quanto a frequência de execução, eliminando a desconexão entre código e configuração XML do modelo legado.

Importante: ao adotar `@Job`, os arquivos `mgeschedule.xml` e `mgechedule-cfg.xml` deixam de ser permitidos no projeto — se existirem, a build falha. Jobs antigos precisam ser migrados para o novo formato.

## Como criar um Job

Bastam dois passos: anotar uma classe com `@Job` e implementar a interface `IJob`, que define o método `onSchedule()` (executado a cada disparo do agendador) e, opcionalmente, `getScheduleConfigHook()` (executado uma única vez na inicialização, útil para definir a frequência dinamicamente a partir de um parâmetro do sistema em vez de fixá-la no código).

A anotação `@Job` tem dois atributos obrigatórios: `name` (nome do serviço/bean gerado, que deve sempre terminar em `SP`) e `frequency` (expressão CRON ou intervalo em milissegundos, sempre prefixada com `&`). Opcionalmente, `transactionType` controla o comportamento transacional padrão (por padrão `Supports`, ou seja, o controle da transação fica a cargo do desenvolvedor).

Exemplo — um job que roda de madrugada para conciliar pedidos pendentes com um sistema externo:

```java
import br.com.sankhya.studio.stereotypes.IJob;
import br.com.sankhya.studio.annotations.Job;
import br.com.sankhya.studio.persistence.Transactional;

@Job(
    name = "ConciliadorDePedidosSP",
    frequency = "&0 30 3 * * ?" // todo dia às 03:30
)
public class ConciliadorDePedidosJob implements IJob {

    @Override
    @Transactional
    public void onSchedule() {
        try {
            PedidoConciliacaoService service = new PedidoConciliacaoService();
            service.conciliarPendentes();
        } catch (Exception e) {
            // logar e evitar que a exceção interrompa futuras execuções agendadas
        }
    }
}
```

Para um job que só faz leitura (sem necessidade de transação de escrita), é possível otimizar a performance com `transactionType = TransactionType.NotSupported`.

## Boas práticas

Manter `onSchedule()` enxuto, delegando a lógica de negócio para uma classe de serviço testável separadamente; usar `@Transactional` sempre que o job altera dados, garantindo atomicidade; incluir tratamento de erros robusto dentro da lógica do job, para que uma falha pontual não impeça as próximas execuções agendadas; e preferir configurar a frequência via parâmetro do sistema (lido em `getScheduleConfigHook()`) em vez de deixá-la fixa no código, quando for algo que times de operação possam precisar ajustar sem novo deploy.