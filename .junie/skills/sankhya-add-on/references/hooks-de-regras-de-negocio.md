# Hooks de Regras de Negócio

O Add-on Studio (a partir da versão 2.0) oferece quatro anotações para reagir a eventos do sistema: `@ActionButton`, `@Listener`, `@BusinessRule` e `@Callback`. Cada uma tem um escopo de atuação diferente, e escolher a errada é uma fonte comum de acoplamento e problemas de performance.

## Visão comparativa

| Hook | Disparo | Escopo | Quando usar |
|---|---|---|---|
| `@ActionButton` | Manual, pelo usuário, em um botão de menu | Qualquer tela/entidade | O usuário precisa disparar uma rotina sob demanda (integração manual, exportação, ação em lote) |
| `@Listener` | Automático, em eventos de persistência (CRUD) | Qualquer entidade JAPE | Lógica genérica de CRUD (auditoria, validação, sincronização de dados) aplicável a várias entidades |
| `@BusinessRule` | Automático, no ciclo de confirmação/faturamento | Notas de saída e movimentação interna (vendas, remessas) | Lógica que precisa interagir com o barramento de regras, como solicitar liberação de limite |
| `@Callback` | Automático, em eventos de negócio específicos | Todos os documentos comerciais, incluindo notas de entrada (compras) | Reagir a eventos como confirmação/faturamento de forma mais simples, inclusive em compras, onde `@BusinessRule` não atua |

Um resumo prático usado na própria documentação: lógica que roda no `beforeInsert` de Produto, Parceiro e Nota ao mesmo tempo pede um `@Listener`; solicitar liberação de limite ao confirmar uma venda pede uma `@BusinessRule`; e algo como enviar um e-mail após a confirmação de uma nota de compra pede um `@Callback`.

## `@ActionButton`

Serve para adicionar um botão personalizado ao menu "Ações" de uma tela nativa, associando-o a uma classe Java que implementa a interface `AcaoRotinaJava` e seu método `doAction(ContextoAcao contexto)`. É a ferramenta certa quando a ação depende de o usuário disparar manualmente algo — envio para um sistema externo, geração de relatório, aprovação em lote — nunca para lógica que deveria rodar automaticamente ao salvar/confirmar (nesse caso o hook correto é `@BusinessRule`/`@Listener`).

Os atributos mais relevantes da anotação são `description` (texto do botão), `instanceName` (entidade associada), `form` (um formulário opcional exibido antes de executar a ação, com campos tipados), `resourceId` (restringe o botão a uma tela específica, evitando poluir o menu de ações de outras telas que usam a mesma entidade) e `accessControlled` (respeita permissões de acesso, habilitado por padrão). Dentro de `doAction`, o `ContextoAcao` dá acesso aos registros selecionados (`getLinhas()`), aos parâmetros do formulário (`getParam()`) e permite definir a mensagem de retorno ao usuário (`setMensagemRetorno()`).

Boas práticas: manter a classe do botão enxuta e delegar a lógica real para uma classe `@Service`; sempre usar `resourceId` para restringir onde o botão aparece; e sempre dar feedback claro ao usuário sobre o resultado da ação. Evitar nomes genéricos de botão ("Processar", "Executar") e nunca implementar ali validações ou gatilhos automáticos — isso é papel de `@BusinessRule`/`@Listener`.

## `@Listener`

Opera na camada de persistência (JAPE), reagindo a eventos de CRUD de qualquer entidade. A classe estende `PersistenceEventAdapter` e é anotada com `@Listener(instanceNames = {"Entidade1", "Entidade2"})`, sobrescrevendo métodos como `beforeInsert`, `afterInsert`, `beforeUpdate`, `afterUpdate`, `beforeDelete` e `afterDelete`. O parâmetro `PersistenceEvent` dá acesso ao VO atual (`getVo()`), ao VO anterior em updates/deletes (`getOldVO()`) e, muito importante, ao `JdbcWrapper` da transação corrente (`getJdbcWrapper()`) — que deve sempre ser reaproveitado para qualquer operação extra de banco dentro do listener, garantindo que rode na mesma transação.

É a ferramenta indicada para lógica transversal: auditoria genérica de qualquer tabela, validações que se aplicam a várias entidades (ex.: formato de CNPJ em Parceiro e Empresa), sincronização de campos denormalizados, ou disparo de integrações assíncronas. Para bloquear uma operação, basta lançar uma exceção dentro de um método `before...`, cuja mensagem é exibida ao usuário.

Boas práticas: obter sempre o JDBC a partir do próprio evento (nunca via `EntityFacadeFactory`, que pode retornar conexão fora da transação); nunca fechar manualmente esse `JdbcWrapper` (o framework gerencia o ciclo de vida); manter a lógica enxuta, delegando regras complexas a um `@Service`; e usar mecanismos assíncronos (`CompletableFuture`, fila JMS) para qualquer chamada externa, nunca síncrona dentro do listener. Não usar `@Listener` para lógica que só faz sentido no contexto de confirmação de um documento comercial — nesse caso ele dispararia em qualquer update, de forma indesejada.

## `@BusinessRule`

Focado no ciclo de vida comercial — principalmente confirmação e faturamento de notas de saída/movimentação interna. A classe implementa a interface `Regra` e é anotada com `@BusinessRule`. Seu grande diferencial é o `ContextoRegra`, que dá acesso ao estado da entidade (`getPrePersistEntityState().getNewVO()`/`getOldVO()`) e, principalmente, ao barramento de regras (`getBarramentoRegra()`), usado para exibir avisos não bloqueantes (`addMensagem`) ou, o caso de uso mais característico, solicitar liberação de limites (`addLiberacaoSolicitada`) — por exemplo, pedir aprovação quando um pedido tem desconto acima de determinado percentual.

Boas práticas centrais: uma `@BusinessRule` roda dentro da mesma transação da confirmação da nota, então precisa ser extremamente rápida; qualquer integração externa deve ser assíncrona, nunca uma chamada de rede síncrona ali dentro; e, para bloquear a operação, basta lançar uma exceção. Não deve ser usada para validações simples de CRUD (isso é papel do `@Listener`) nem para manipular interface.

## `@Callback`

Também reage a eventos de negócio de alto nível, mas com escopo mais amplo que `@BusinessRule`: cobre todos os documentos comerciais, incluindo notas de entrada (compras), onde `@BusinessRule` não atua. A classe implementa `ICustomCallBack` e seu método `call(String id, Map<String, Object> data)`; a anotação `@Callback` define `when` (`BEFORE`/`AFTER`) e `event` (por exemplo `INSERTION`, `CONFIRMATION`/`PROCESS_CONFIRMATION` ou `PROCESS_BILLING`), cada um entregando um mapa `data` com conteúdo específico (número da nota, barramento de regras, coleção de notas sendo faturadas, exceção em caso de erro, etc.).

É a opção mais direta quando não é necessário interagir com o barramento de regras (isso continua sendo exclusividade da `@BusinessRule`, por exemplo para liberação de limites) e quando a lógica precisa cobrir compras além de vendas. Boas práticas: validar sempre se as chaves esperadas existem no mapa `data` antes de usá-las; manter a lógica simples e rápida, delegando o pesado para um `@Service` assíncrono; e nunca bloquear a thread principal com I/O síncrono dentro do `call`.

## Critério rápido de decisão

Se a ação depende de o usuário clicar em algo: `@ActionButton`. Se a lógica é genérica e deve valer para qualquer entidade em qualquer operação de CRUD: `@Listener`. Se a lógica é específica do ciclo comercial de vendas/movimentação interna e precisa do barramento de regras (ex.: liberação de limite): `@BusinessRule`. Se é uma lógica de negócio em documentos comerciais (incluindo compras) sem necessidade do barramento de regras: `@Callback`.

## Exemplos funcionais

Um resumo prático: lógica que roda no `beforeInsert` de Produto, Parceiro e Nota ao mesmo tempo pede um `@Listener`; solicitar liberação de limite ao confirmar uma venda pede uma `@BusinessRule`; e algo como enviar um e-mail após a confirmação de uma nota de compra pede um `@Callback`.

## `@ActionButton`

Serve para adicionar um botão personalizado ao menu "Ações" de uma tela nativa, associando-o a uma classe Java que implementa a interface `AcaoRotinaJava` e seu método `doAction(ContextoAcao contexto)`. É a ferramenta certa quando a ação depende de o usuário disparar manualmente algo — envio para um sistema externo, geração de relatório, aprovação em lote — nunca para lógica que deveria rodar automaticamente ao salvar/confirmar (nesse caso o hook correto é `@BusinessRule`/`@Listener`).

Os atributos mais relevantes da anotação são `description` (texto do botão), `instanceName` (entidade associada), `form` (um formulário opcional exibido antes de executar a ação, com campos tipados), `resourceId` (restringe o botão a uma tela específica, evitando poluir o menu de ações de outras telas que usam a mesma entidade) e `accessControlled` (respeita permissões de acesso, habilitado por padrão). Dentro de `doAction`, o `ContextoAcao` dá acesso aos registros selecionados (`getLinhas()`), aos parâmetros do formulário (`getParam()`) e permite definir a mensagem de retorno ao usuário (`setMensagemRetorno()`).

Exemplo — botão que envia o pedido selecionado para a transportadora, pedindo antes o código do serviço de frete:

```java
@ActionButton(
    description = "Enviar para Transportadora",
    instanceName = "CabecalhoNota",
    resourceId = "br.com.sankhya.core.ped.pedidos",
    form = @Form(
        fields = {
            @Field(name = "COD_SERVICO", label = "Serviço de Frete", type = FieldType.TEXT, required = true)
        }
    )
)
public class EnviarTransportadoraAction implements AcaoRotinaJava {

    @Override
    public void doAction(ContextoAcao contexto) throws Exception {
        String codServico = (String) contexto.getParam("COD_SERVICO");

        for (DynamicVO nota : contexto.getLinhas()) {
            // transportadoraService.enviar(nota, codServico);
        }

        contexto.setMensagemRetorno("Pedido(s) enviado(s) para a transportadora.");
    }
}
```

Boas práticas: manter a classe do botão enxuta e delegar a lógica real para uma classe `@Service`; sempre usar `resourceId` para restringir onde o botão aparece; e sempre dar feedback claro ao usuário sobre o resultado da ação. Evitar nomes genéricos de botão ("Processar", "Executar") e nunca implementar ali validações ou gatilhos automáticos — isso é papel de `@BusinessRule`/`@Listener`.

## `@Listener`

Opera na camada de persistência (JAPE), reagindo a eventos de CRUD de qualquer entidade. A classe estende `PersistenceEventAdapter` e é anotada com `@Listener(instanceNames = {"Entidade1", "Entidade2"})`, sobrescrevendo métodos como `beforeInsert`, `afterInsert`, `beforeUpdate`, `afterUpdate`, `beforeDelete` e `afterDelete`. O parâmetro `PersistenceEvent` dá acesso ao VO atual (`getVo()`), ao VO anterior em updates/deletes (`getOldVO()`) e, muito importante, ao `JdbcWrapper` da transação corrente (`getJdbcWrapper()`) — que deve sempre ser reaproveitado para qualquer operação extra de banco dentro do listener, garantindo que rode na mesma transação.

Exemplo — bloquear a exclusão de um produto que está sendo usado como referência em outra tabela do add-on:

```java
@Listener(instanceNames = {"Produto"})
public class ProdutoEmUsoListener extends PersistenceEventAdapter {

    @Override
    public void beforeDelete(PersistenceEvent event) throws Exception {
        BigDecimal codProd = event.getVo().asBigDecimal("CODPROD");

        JapeWrapper dao = JapeFactory.dao("SGT_ITEMKIT", event.getJdbcWrapper());
        long usos = dao.createCriteria()
                .andEquals("CODPROD_COMPONENTE", codProd)
                .getResultCount();

        if (usos > 0) {
            throw new Exception("Este produto está sendo usado em um kit e não pode ser excluído.");
        }
    }
}
```

Boas práticas: obter sempre o JDBC a partir do próprio evento (nunca via `EntityFacadeFactory`, que pode retornar conexão fora da transação); nunca fechar manualmente esse `JdbcWrapper` (o framework gerencia o ciclo de vida); manter a lógica enxuta, delegando regras complexas a um `@Service`; e usar mecanismos assíncronos (`CompletableFuture`, fila JMS) para qualquer chamada externa, nunca síncrona dentro do listener. Não usar `@Listener` para lógica que só faz sentido no contexto de confirmação de um documento comercial — nesse caso ele dispararia em qualquer update, de forma indesejada.

## `@BusinessRule`

Focado no ciclo de vida comercial — principalmente confirmação e faturamento de notas de saída/movimentação interna. A classe implementa a interface `Regra` e é anotada com `@BusinessRule`. Seu grande diferencial é o `ContextoRegra`, que dá acesso ao estado da entidade (`getPrePersistEntityState().getNewVO()`/`getOldVO()`) e, principalmente, ao barramento de regras (`getBarramentoRegra()`), usado para exibir avisos não bloqueantes (`addMensagem`) ou, o caso de uso mais característico, solicitar liberação de limites (`addLiberacaoSolicitada`).

Exemplo — solicitar liberação quando o prazo de pagamento da venda ultrapassa 90 dias:

```java
@BusinessRule(description = "Solicita liberação para prazo de pagamento estendido")
public class PrazoEstendidoRegra implements Regra {

    private static final int ID_EVENTO_LIBERACAO_PRAZO = 2100;

    @Override
    public void beforeUpdate(ContextoRegra ctx) throws Exception {
        DynamicVO notaVO = (DynamicVO) ctx.getPrePersistEntityState().getNewVO();

        Integer prazoDias = notaVO.asInteger("QTDDIASPRAZO");
        if (prazoDias != null && prazoDias > 90) {
            LiberacaoSolicitada liberacao = new LiberacaoSolicitada(
                    notaVO.asBigDecimal("NUNOTA"), "TGFCAB",
                    ID_EVENTO_LIBERACAO_PRAZO, BigDecimal.ONE);
            liberacao.setPendente(true);

            ctx.getBarramentoRegra().addLiberacaoSolicitada(liberacao);
            ctx.getBarramentoRegra().addMensagem("Prazo acima de 90 dias enviado para liberação.");
        }
    }
}
```

Boas práticas centrais: uma `@BusinessRule` roda dentro da mesma transação da confirmação da nota, então precisa ser extremamente rápida; qualquer integração externa deve ser assíncrona, nunca uma chamada de rede síncrona ali dentro; e, para bloquear a operação, basta lançar uma exceção. Não deve ser usada para validações simples de CRUD (isso é papel do `@Listener`) nem para manipular interface.

## `@Callback`

Também reage a eventos de negócio de alto nível, mas com escopo mais amplo que `@BusinessRule`: cobre todos os documentos comerciais, incluindo notas de entrada (compras), onde `@BusinessRule` não atua. A classe implementa `ICustomCallBack` e seu método `call(String id, Map<String, Object> data)`; a anotação `@Callback` define `when` (`BEFORE`/`AFTER`) e `event` (por exemplo `INSERTION`, `CONFIRMATION`/`PROCESS_CONFIRMATION` ou `PROCESS_BILLING`), cada um entregando um mapa `data` com conteúdo específico.

Exemplo — validar, antes da confirmação de uma nota de compra, se o fornecedor está com cadastro bloqueado:

```java
@Callback(
    when = CallbackWhen.BEFORE,
    event = CallbackEvent.CONFIRMATION,
    description = "Bloqueia confirmação se fornecedor estiver inativo"
)
public class FornecedorInativoCallback implements ICustomCallBack {

    @Override
    public Object call(String id, Map<String, Object> data) throws Exception {
        BigDecimal nunota = (BigDecimal) data.get("nunota");
        if (nunota == null) {
            throw new Exception("NUNOTA não encontrado no contexto de confirmação.");
        }

        // boolean bloqueado = fornecedorService.isInativo(nunota);
        // if (bloqueado) throw new Exception("Fornecedor inativo. Confirmação bloqueada.");

        return null;
    }
}
```

É a opção mais direta quando não é necessário interagir com o barramento de regras (isso continua sendo exclusividade da `@BusinessRule`, por exemplo para liberação de limites) e quando a lógica precisa cobrir compras além de vendas. Boas práticas: validar sempre se as chaves esperadas existem no mapa `data` antes de usá-las; manter a lógica simples e rápida, delegando o pesado para um `@Service` assíncrono; e nunca bloquear a thread principal com I/O síncrono dentro do `call`.

## Critério rápido de decisão

Se a ação depende de o usuário clicar em algo: `@ActionButton`. Se a lógica é genérica e deve valer para qualquer entidade em qualquer operação de CRUD: `@Listener`. Se a lógica é específica do ciclo comercial de vendas/movimentação interna e precisa do barramento de regras (ex.: liberação de limite): `@BusinessRule`. Se é uma lógica de negócio em documentos comerciais (incluindo compras) sem necessidade do barramento de regras: `@Callback`.