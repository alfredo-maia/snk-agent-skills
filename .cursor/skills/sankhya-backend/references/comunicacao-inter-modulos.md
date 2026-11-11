# Comunicação Inter-Módulos no Sankhya Om

A arquitetura do **Sankhya Om** opera como um **Monólito Modular** composto por múltiplos pacotes `.ear` independentes (`comercial.ear`, `financeiro.ear`, `servico.ear`, `workflow.ear`, etc.) executados sob a mesma JVM no WildFly. Para permitir a comunicação entre esses módulos sem gerar acoplamento rígido de compilação nem falhas em tempo de execução, a plataforma oferece mecanismos dedicados — o único **confirmado no fonte disponível neste repositório** (`sankhyaw/`, incluindo os 633 `.jar` de dependências) é o `ServiceCaller`.

> **Nota de proveniência:** este arquivo consolida `comunicacao-inter-modulos.md` e `modulos-do-sistema-integracao.md` (que descreviam o mesmo tema de forma redundante e parcialmente divergente). Na consolidação, `ServiceCaller` foi checado linha a linha contra `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/servicecaller/ServiceCaller.java` e contra um uso real em produção (`WebServiceInternoTaskListener.java`) — a API documentada nos dois arquivos originais (`br.com.sankhya.ws.ServiceCaller` com `createCall`/`setParam`/`execute`) **não existe neste fonte** e foi substituída pela API real. Já `ModuleConnect`, `ProxyConnect` e `ObjectRegistry` **não foram encontrados em nenhum lugar deste checkout** (nem em `.java`, nem em nenhum dos 633 `.jar`) — segundo o usuário, são recursos de uma versão mais nova do Sankhya Om ainda não presente nesta base de código. Ficam documentados abaixo com aviso explícito de "não confirmado neste fonte" — **confirme a existência e o pacote real antes de usar em produção com esta base de código**.

---

## Visão geral dos mecanismos

| Mecanismo | Status neste fonte | O que faz |
| :--- | :--- | :--- |
| **`ServiceCaller`** (`br.com.sankhya.modelcore.servicecaller.ServiceCaller`) | ✅ Confirmado | Invoca, de dentro do servidor, qualquer serviço cadastrado no Dicionário de Serviços do Sankhya-W (o mesmo motor que atende requisições `service.sbr` vindas da tela/API), sem round-trip HTTP real. |
| **`ModuleConnect`** | ⚠️ Não encontrado neste checkout | Descrito como invocação direta via contrato de interface exportado entre módulos Java no mesmo WildFly. Confirmar em versão mais nova antes de usar. |
| **`ProxyConnect`** | ⚠️ Não encontrado neste checkout | Descrito como proxy dinâmico para chamadas entre `.ear`s isolados, tolerante a undeploy/redeploy do módulo provedor. Confirmar em versão mais nova antes de usar. |
| **`ObjectRegistry`** | ⚠️ Não encontrado neste checkout | Descrito como registro em memória (Singleton JVM) para descoberta dinâmica de implementações por `(Tipo.class, chave)`, padrão SPI/Strategy. Confirmar em versão mais nova antes de usar. |

---

## `ServiceCaller` (confirmado no fonte)

Classe real: `br.com.sankhya.modelcore.servicecaller.ServiceCaller` (`sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/servicecaller/ServiceCaller.java`).

Diferente do que versões antigas desta documentação afirmavam, **não é uma API estática fluente** (`ServiceCaller.createCall(...)`) — é uma classe de **instância**, construída com um `MGEFrontFacade`, que monta a requisição (XML ou JSON) e a despacha internamente via `HttpServiceBroker` (chamada "mock" HTTP, sem sair do processo).

### Construção e chamada

```java
import br.com.sankhya.modelcore.facades.MGEFrontFacade;
import br.com.sankhya.modelcore.servicecaller.ServiceCaller;
import br.com.sankhya.dwf.services.ServiceUtils;

MGEFrontFacade frontFacade = ServiceUtils.getMGEFrontFacade(); // obtém o facade do contexto de serviço atual

ServiceCaller sc = new ServiceCaller(frontFacade);

String body = "<param name=\"NUNOTA\">12345</param><param name=\"TIPO_OPERACAO\">FATURAMENTO</param>";
String modulo = "com.sankhya.comercial"; // identificador do módulo/contexto onde o serviço está registrado
String servico = "CACSP.incluirNota";

sc.callAsXml(servico, modulo, body, new ServiceCaller.ServiceResult() {
    @Override
    public void onSuccess(String responseBody) throws Exception {
        // responseBody: conteúdo de <responseBody> já extraído do XML de retorno
    }

    @Override
    public void onFailure(int status, String statusMessage) throws Exception {
        // status != ServiceCaller.STATUS_OK (1); statusMessage já decodificado (Base64 no protocolo XML)
    }
});
```

Uso real encontrado em produção (`sankhyaw/MGE-Workflow-Model/src/br/com/sankhya/workflow/model/engine/camunda/listener/WebServiceInternoTaskListener.java:109-128`), que invoca um serviço dinamicamente a partir de configuração de um fluxo BPMN:

```java
ServiceCaller sc = new ServiceCaller(WorkflowUtils.getMGEFrontFacade());
sc.call(servico, modulo, req, new ServiceCaller.ServiceResult() {
    @Override
    public void onSuccess(String retorno) throws Exception {
        // trata retorno do serviço
    }

    @Override
    public void onFailure(int status, String statusMessage) throws Exception {
        throw (Exception) SKError.registry(TSLevel.ERROR, "WKF_E00080",
            new Exception("Erro ao chamar serviço: " + statusMessage));
    }
}, isJSON); // sc.call(...) escolhe XML ou JSON pelo último parâmetro booleano
```

### Métodos disponíveis

| Método | Uso |
|---|---|
| `call(serviceName, module, body, ServiceResult, useJson)` | Genérico — o booleano `useJson` decide o formato do payload. |
| `callAsXml(serviceName, module, body, ServiceResult)` | Atalho para XML — monta o envelope `<serviceRequest serviceName="...">`. |
| `callAsJson(serviceName, module, body, ServiceResult)` | Atalho para JSON. |

- `serviceName`: nome do serviço no Dicionário de Serviços (ex.: `CACSP.incluirNota`, `CRUDServiceProvider.saveRecord`).
- `module`: identificador do módulo/contexto onde o `HttpServiceBroker` daquele serviço está registrado (`HttpServiceBroker.serviceProvidersCache`).
- `body`: os `<param name="...">valor</param>` (XML) ou o miolo do objeto JSON — **sem** o envelope externo, que a própria classe monta.
- `ServiceResult`: callback com `onSuccess(String responseBody)` e `onFailure(int status, String statusMessage)`. `ServiceCaller.STATUS_OK == 1`.

### Como descobrir o nome e os parâmetros de um serviço

1. **Consulta SQL no Dicionário de Serviços** (`TDDSVC`/`TDDPAR`):
   ```sql
   SELECT S.NOMESVC, P.NOMEPAR, P.DESCRPAR, P.TIPOPAR, P.OBRIGATORIO
   FROM TDDSVC S
   INNER JOIN TDDPAR P ON S.CODSVC = P.CODSVC
   WHERE S.NOMESVC = 'CACSP.incluirNota'
   ORDER BY P.ORDEM;
   ```
2. **Inspecionar requisições do navegador** (F12 → Network → filtrar por `service.sbr`) — os atributos `name="..."` dentro de `<param>` são exatamente as chaves esperadas no `body`.
3. **Inspecionar a classe Java do serviço** — o nome do serviço é mapeado para a classe no `mge-services.xml`; dentro da classe, os parâmetros são lidos via `requestContext.getParam("NOME")`.
4. **API Gateway/Swagger**, quando o serviço também estiver exposto via REST.

### Regra de ouro
`ServiceCaller` evita HTTP real (chamada "mock" in-process), mas ainda serializa/desserializa XML ou JSON — não é gratuito. Para operações dentro do mesmo módulo/EAR, prefira chamar a classe de serviço diretamente (injeção/instanciação normal) em vez de `ServiceCaller`; reserve-o para cruzar a fronteira entre módulos/EARs distintos onde não há dependência de compilação direta.

---

## ModuleConnect, ProxyConnect e ObjectRegistry (⚠️ não confirmados neste fonte)

Os três mecanismos abaixo **não foram localizados neste checkout** — nem como classe-fonte (`.java`), nem em nenhum dos 633 `.jar` de dependências do repositório (as poucas ocorrências de `ObjectRegistry`/`ProxyConnect` encontradas por busca textual pertencem a bibliotecas de terceiros sem relação com o Sankhya: Apache BSF, GWT e WSDL4J). Segundo indicação do time, são recursos de uma versão mais recente do Sankhya Om. **Antes de usar qualquer trecho abaixo em código real, confirme no ambiente/versão de destino que as classes existem com esses pacotes e essa assinatura** — o conteúdo é mantido aqui como referência não verificada, não como receita pronta.

### `ModuleConnect` (não confirmado)
Descrito como invocação direta via contrato de interface exportado entre módulos Java que compartilham o mesmo WildFly:

```java
// NÃO CONFIRMADO NESTE FONTE — validar existência antes de usar
import br.com.sankhya.module.connect.ModuleConnect;

ServicoFinanceiroConnect servicoFin = ModuleConnect.getService(ServicoFinanceiroConnect.class);
if (servicoFin != null) {
    BigDecimal juros = servicoFin.calcularJuros(vlrNota, diasAtraso);
}
```

### `ProxyConnect` (não confirmado)
Descrito como proxy dinâmico que tolera undeploy/redeploy do módulo provedor sem lançar `ClassNotFoundException`:

```java
// NÃO CONFIRMADO NESTE FONTE — validar existência antes de usar
import br.com.sankhya.module.connect.ProxyConnect;

ServicoEstoqueConnect estoqueService = ProxyConnect.createProxy(ServicoEstoqueConnect.class);
boolean disponivel = estoqueService.verificarDisponibilidade(codProd, qtd);
```

### `ObjectRegistry` (não confirmado)
Descrito como repositório em memória (Singleton JVM) para o padrão Strategy/SPI, com registro via `ObjectRegistryEntrySupplier` (varredura configurada em `registryPackagesToScan`) e limpeza automática no undeploy (`unregisterByContext`):

```java
// NÃO CONFIRMADO NESTE FONTE — validar existência antes de usar
import br.com.sankhya.core.utils.ObjectRegistry;

ValidadorEstrategia validador = ObjectRegistry.getInstanceByKey(ValidadorEstrategia.class, chave);
if (validador != null) {
    validador.validar();
}
```

---

## Regras de ouro da arquitetura modular

1. **Evite dependências circulares entre EARs.** Se `comercial.ear` depende de `financeiro.ear`, o `financeiro.ear` não deve depender diretamente de `comercial.ear` no `jboss-all.xml`.
2. **Trate módulos opcionais.** Sempre verifique `null` ou capture exceções de indisponibilidade ao chamar serviços de outro módulo — `ServiceCaller.onFailure` existe exatamente para isso.
3. **Use DTOs neutros na fronteira entre módulos.** Prefira tipos primitivos, `Map`, `BigDecimal` ou XML/JSON serializado (como faz o próprio `ServiceCaller`) em vez de passar `DynamicVO` diretamente entre `.ear`s com `ClassLoader`s distintos.
