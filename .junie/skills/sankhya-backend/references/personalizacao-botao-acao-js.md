# Personalização — Botão de Ação: Rotina JavaScript (Script)

> **Nota de proveniência:** confrontado linha a linha com `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/actionbutton/ScriptAction.java` (que monta e executa o script) e `ActionButtonsSPBean.executeScript` (cadeia de chamada). Compartilha toda a infraestrutura de `personalizacao-botao-acao.md` (Rotina Java) — mesma `ContextoAcao`, mesmo `Registro`/`QueryExecutor`, mesma tela de cadastro de botão — a diferença é só a linguagem do corpo da ação.

## Quando usar
Alternativa às Stored Procedures e à Rotina Java: mesma finalidade (customizar o comportamento de uma tela via ação), mas escrita em JavaScript, sem precisar empacotar JAR nem cadastrar Módulo Java — o código fica direto no campo de configuração do botão. Permite acessar campos calculados da tela que não existem fisicamente no banco, e não exige calcular manualmente a próxima PK de campos auto-numerados (o `Registro` cuida disso).

## Motor de execução real: Mozilla Rhino, não V8/Nashorn

`ScriptAction.prepareAndExecute` roda o script com `org.mozilla.javascript.Context`/`Scriptable` (**Rhino**, não o V8 do Node.js nem o Nashorn do JDK). Isso importa porque:
- Roda **no servidor**, não no navegador — `alert()`, `window`, `document`, `fetch` etc. não existem.
- Sintaxe é ES5 (Rhino não suporta `let`/`const`/arrow functions/template literals de versões mais recentes do ECMAScript de forma confiável — prefira `var` e funções tradicionais).
- Objetos Java (`Registro`, `QueryExecutor`, o próprio `contexto`) aparecem automaticamente como objetos JS via LiveConnect do Rhino — chamar `registro.setCampo(...)`/`registro.save()` funciona porque Rhino expõe métodos públicos Java diretamente.

## Como o script do desenvolvedor é executado (achado do fonte)

O texto digitado na tela **não roda sozinho** — `ScriptAction` o envolve num wrapper gerado dinamicamente, que declara as funções globais e variáveis antes do seu código, e um `try/catch` ao redor dele:

```javascript
function novaLinha(entidade) { /* delega para contexto.novaLinha([entidade]) */ }
function getParam(nome) { return contexto.getParam(nome); }
function getParametroSistema(nome) { return contexto.getParametroSistema(nome); }
function confirmarSimNao(titulo, texto, indice) { return contexto.confirmarSimNao(titulo, texto, indice); }
function confirmar(titulo, texto, indice) { return contexto.confirmar(titulo, texto, indice); }
function email(titulo, mensagem, destinatarios) { return contexto.eMail(titulo, mensagem, destinatarios); }
function newJava(classname) { return contexto.newJava(classname); }
function javaClass(classname) { return contexto.javaClass(classname); }
function javaStaticMethod(clazz, methodName, types, args) { return contexto.javaStaticMethod(clazz, methodName, types, args); }
function getQuery() { return contexto.getQuery(); }
function getUsuarioLogado() { return contexto.getUsuarioLogado(); }
function mostraErro(msg) { throw new Error(msg); }

var linhas = contexto.getLinhas();
var linhaPai = contexto.getLinhaPai();
var mensagem = null;
var mensagemErro = null;
var errorLine = null;

try {
    // >>> SEU CÓDIGO ENTRA AQUI <<<
} catch (err) {
    // captura erro, popula mensagemErro/errorLine (ver seção "Tratamento de erro" abaixo)
}
```

`contexto` (o objeto global injetado via `ScriptableObject.putProperty(scope, "contexto", executionCtx)`) é a **mesma** instância de `ContextoAcao`/`ExecutionContext` documentada em `personalizacao-botao-acao.md` — ou seja, tudo que vale para `ContextoAcao` em Java vale aqui, só acessado por outros nomes de função.

## Funções globais reais (nome usado no script → método Java por trás)

| Função no script | Delega para | Observação |
|---|---|---|
| `novaLinha([entidade])` | `contexto.novaLinha()` / `contexto.novaLinha(entidade)` | Sem argumento usa a entidade principal da tela; com argumento (string), cria em outra entidade. |
| `getParam(nome)` | `contexto.getParam(nome)` | Devolve o valor já no tipo JS correspondente (Rhino converte automaticamente tipos Java simples). |
| `getParametroSistema(nome)` | `contexto.getParametroSistema(nome)` | Parâmetro de sistema do Sankhya. |
| `confirmarSimNao(titulo, texto, indice)` | `contexto.confirmarSimNao(...)` | Devolve `boolean` — permite ramificar conforme a resposta. |
| `confirmar(titulo, texto, indice)` | `contexto.confirmar(...)` | Sem retorno — cancelar aborta a execução inteira. **Ver gotcha abaixo sobre try/catch.** |
| `email(titulo, mensagem, destinatarios)` | `contexto.eMail(...)` | Nome da função no script é `email` (minúsculo), não `eMail`. |
| `newJava(classname)` | `contexto.newJava(classname)` | Instancia uma classe Java arbitrária — para usos não cobertos pela API de script. |
| `javaClass(classname)` | `contexto.javaClass(classname)` | Referência estática a uma classe Java (para chamar métodos/constantes estáticos). |
| `javaStaticMethod(clazz, methodName, types, args)` | `contexto.javaStaticMethod(...)` | Invoca um método estático Java sem precisar de `javaClass` + reflexão manual. |
| `getQuery()` | `contexto.getQuery()` | Devolve o mesmo `QueryExecutor` documentado em `personalizacao-botao-acao.md`. |
| `getUsuarioLogado()` | `contexto.getUsuarioLogado()` | `BigDecimal` do usuário que clicou no botão. |
| `mostraErro(msg)` | **não chama `contexto.mostraErro`** — faz `throw new Error(msg)` local | Interrompe a execução do script; a mensagem chega ao usuário pelo mesmo caminho de qualquer outro erro não tratado (ver "Tratamento de erro"). |

## Variáveis globais reais

| Variável | Conteúdo |
|---|---|
| `linhas` | Array com todos os `Registro` selecionados na tela (`contexto.getLinhas()`) — suporte a multi-seleção, igual à Rotina Java. |
| `linhaPai` | `Registro` da linha mestre, quando a ação está numa grade de detalhe (`contexto.getLinhaPai()`). |
| `mensagem` | Se receber um valor (string) até o fim do script, é usada como `contexto.setMensagemRetorno(...)` — mensagem de sucesso exibida ao usuário. |
| `mensagemErro` / `errorLine` | **Uso interno do wrapper** — populadas automaticamente pelo `catch` gerado quando algo lança erro. Não defina essas variáveis manualmente no seu código; leia a seção "Tratamento de erro" para entender o papel delas. |

## Tratamento de erro — como `confirmar`/`mostraErro` realmente se comunicam com a tela

Todo o script do desenvolvedor roda dentro de um único `try/catch` gerado pelo wrapper. Isso tem uma implicação prática importante:

1. Se seu código (ou uma chamada como `confirmar(...)`/`mostraErro(...)`) lançar um erro, ele é capturado pelo `catch (err)` do wrapper, que popula `mensagemErro` (e `errorLine`, se disponível) — o script **não** propaga a exceção diretamente.
2. De volta em `ScriptAction.prepareAndExecute` (Java), se `mensagemErro` estiver preenchida após a execução, uma **nova exceção** é lançada com essa mesma mensagem (`SKError.registry(..., new Exception(errorMessage))`), agora sim se propagando para `ActionButtonsSPBean.executeAction`.
3. É só nesse ponto que o padrão especial de mensagem (`__TITULO__...__TEXTO__...__SEQUENCIA__...__OPCAON__`, usado por `confirmar`/`confirmarSimNao` para abrir o pop-up de confirmação no cliente) é detectado por regex e convertido no client event `clientconfirm` (ver `personalizacao-botao-acao.md`).

**Gotcha real**: como `confirmar`/`confirmarSimNao` funcionam lançando uma exceção especial que precisa "escapar" até `executeAction`, **envolver essas chamadas no seu próprio `try/catch` dentro do script, sem relançar, quebra o mecanismo de pop-up** — a exceção especial é capturada e tratada como um erro comum (ou silenciada), em vez de abrir a confirmação no cliente. Se precisar de `try/catch` ao redor de outras operações no mesmo trecho, isole apenas a operação que pode falhar de verdade, deixando a chamada a `confirmar`/`confirmarSimNao` fora do bloco protegido — ou relance (`throw err`) dentro do `catch` se precisar tratar algo antes.

## Transação — mesmo mecanismo de `txManual`, sem retry de deadlock

Assim como a Rotina Java (`personalizacao-botao-acao.md`), `ActionButtonsSPBean.executeScript` também lê um atributo `txManual` da configuração do botão e decide:
- **`txManual = false` (automática)**: todo o script roda dentro de `hnd.execWithTX(new JapeSession.TXBlock() {...})` — escritas são tudo-ou-nada.
- **`txManual = true` (manual)**: sem transação ambiente; cada `Registro.save()`/escrita é isolada.

**Diferença real em relação à Rotina Java**: aqui o framework usa `JapeSession.TXBlock` simples, **não** `TXBlockRedoable` — ou seja, **não há retry automático em deadlock de banco** para botões do tipo Script (só para os do tipo Rotina Java). Se a rotina em JS for sensível a deadlock sob concorrência, considere migrar para Rotina Java ou tratar o retry manualmente.

## `Registro` e `QueryExecutor` — mesmas interfaces, acessadas via LiveConnect

Não repetidos aqui em detalhe — são exatamente as interfaces `br.com.sankhya.extensions.actionbutton.Registro` e `QueryExecutor` documentadas em `personalizacao-botao-acao.md` (`getCampo`/`setCampo`/`save`/`remove`; `nativeSelect`/`setParam`/`next`/`getBigDecimal`/etc.), só que chamadas com sintaxe JS (`registro.setCampo("CAMPO", valor)`) em vez de Java. Os placeholders `{NOME}` em `nativeSelect` funcionam do mesmo jeito.

## Exemplo (corrigido e verificado contra o wrapper real)

```javascript
var codVeiculo = getParam("CODVEICULO");

var query = getQuery();
var totalReembolso = 0;
try {
    query.setParam("CODVEICULO", codVeiculo);
    query.nativeSelect("SELECT * FROM AD_TADCKM WHERE CODVEICULO = {CODVEICULO}");

    while (query.next()) {
        var reembolso = query.getDouble("REEMBOLSO");
        if (reembolso <= 0) {
            mostraErro("Existe lançamento sem reembolso calculado.");
        }
        totalReembolso += reembolso;
    }
} finally {
    query.close();
}

if (totalReembolso === 0) {
    if (!confirmarSimNao("Valor zerado", "Não há reembolso a lançar. Deseja continuar?", 1)) {
        mensagem = "Operação cancelada pelo usuário.";
    } else {
        gerarLancamento(totalReembolso, codVeiculo);
    }
} else {
    gerarLancamento(totalReembolso, codVeiculo);
}

function gerarLancamento(valor, codVeiculo) {
    var financeiro = novaLinha("TGFFIN");
    financeiro.setCampo("VLRDESDOB", valor);
    financeiro.setCampo("HISTORICO", "Reembolso de KM - veículo " + codVeiculo);
    financeiro.save();

    mensagem = "Título " + financeiro.getCampo("NUFIN") + " gerado com sucesso.";
}
```

Note que `confirmarSimNao` **não** está dentro de um `try/catch` do próprio desenvolvedor — é chamado direto no fluxo principal, deixando o wrapper externo lidar com qualquer exceção especial de confirmação (ver gotcha acima).

## Boas práticas
- Prefira usar o objeto `Registro` para criar/alterar dados em vez de `QueryExecutor.update(...)` manual sempre que a tabela tiver campos auto-numerados ou triggers de negócio — o comportamento nativo do sistema é preservado.
- Sempre feche explicitamente (`query.close()`) as consultas que não serão mais usadas dentro da mesma execução — em `finally`, como no exemplo.
- Use `confirmarSimNao` (não `confirmar`) sempre que as duas respostas do usuário levarem a caminhos de código diferentes; nunca envolva a chamada num `try/catch` seu que não relance o erro (ver gotcha em "Tratamento de erro").
- Confira a configuração `txManual` do botão antes de assumir atomicidade entre múltiplas escritas (ver "Transação") — e lembre que, diferente da Rotina Java, não há retry automático de deadlock aqui.
- Evite sintaxe ES6+ (`let`, `const`, arrow functions, template strings) — o motor é Rhino (~ES5), não V8/Node.
