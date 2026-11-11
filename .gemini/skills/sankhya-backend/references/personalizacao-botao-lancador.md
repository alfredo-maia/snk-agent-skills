# Personalização — Botão de Ação: Lançador

> **Nota de proveniência:** confrontado com `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/actionbutton/ActionsButtonLoader.java` (backend — carrega e monta o XML de config do botão) e `sankhyaw/sankhya-js/src/components/actionbutton/actionbutton.controller.js` (frontend — função `launchScreen`, que efetivamente abre a tela de destino). Diferente dos demais tipos de Botão de Ação (`personalizacao-botao-acao.md`, `personalizacao-botao-acao-js.md`), o Lançador **não tem interface Java para implementar** — é 100% configuração declarativa, resolvida no cliente.

## Quando usar
Quando o objetivo é abrir uma tela do sistema a partir de um botão de ação em outra tela, contextualizando o destino com valores da tela de origem (ex.: abrir uma lista de tarefas filtrada pelo pedido selecionado). Não envolve código — se a necessidade for executar lógica de negócio (validações, cálculos, gravações), use Rotina Java/Script (`personalizacao-botao-acao.md`/`personalizacao-botao-acao-js.md`), não Lançador.

## Passo a passo
1. No Dicionário de Dados (ou Construtor de Telas, se a tabela for adicional), localize a tabela de origem e abra a aba "Ações".
2. Clique em "Incluir", informe a Descrição e escolha o tipo "Lançador".
3. Selecione, na cópia do menu do sistema exibida, qual item de menu abre a tela de destino desejada — isso grava o `resourceID` do destino na configuração do botão.
4. Na grade de "Parâmetros", relacione campos da tela de origem com campos da tela de destino — por exemplo, ligar o `NUNOTA` de origem ao `NUNOTA` de destino.

## O que é gravado e como o clique funciona (mecanismo real)

O tipo "Lançador" é identificado internamente pelo código `"LC"` (`ActionsButtonLoader.LAUNCHER`). A configuração do botão é serializada em XML na coluna `CONFIG` da entidade `BotaoAcao`, com uma estrutura própria:

```xml
<action type="LC" description="...">
    <laucher resourceID="algum.recurso.de.tela" />
    <params>
        <param localField="NUNOTA" targetField="NUNOTA" />
        <!-- um <param> por linha configurada na grade de "Parâmetros" -->
    </params>
</action>
```

> Curiosidade encontrada no fonte: a tag é literalmente `<laucher>`, **sem o "n"** — um typo histórico na própria plataforma (`ActionsButtonLoader.java:53`: `XMLUtils.getRequiredChild(configElem, "laucher")`). Só é relevante se você for inspecionar/exportar a configuração XML manualmente (ex.: via API ou script de migração) — não afeta o uso normal pela tela.

No clique, o front-end (`actionbutton.controller.js`, função `launchScreen`) executa, **sem chamada de serviço ao servidor**:
1. Lê `resourceID` da ação.
2. Para cada `param` configurado, lê o valor do campo `localField` na tela de origem (`$scope.context.parameterGetter(resourceID, entityName, localField)`).
3. Monta um objeto `{ [targetField]: valor, ... }` e uma lista `ACTION_PARAMETERS` com todos os pares `fieldName`/`value`.
4. Chama `SkApplication.instance().openApp(resourceID, obj)` — abre a tela de destino já passando esses parâmetros, que a tela usa como filtro de busca inicial.

## Comportamento

- Qualquer campo pode ser referenciado como parâmetro (`localField`/`targetField`), seja ele PK ou não, tanto na origem quanto no destino.
- Se não existir nenhum registro que atenda aos critérios definidos, a tela de destino abre automaticamente em modo de inclusão, com os campos referenciados já preenchidos — comportamento padrão de navegação por filtro das telas Sankhya-W, não algo específico do Lançador.
- **Validação real de campo vazio**: se algum `localField` referenciado estiver vazio na tela de origem no momento do clique, `launchScreen` lança um erro explícito **antes** de tentar abrir a tela — `A ação "<descrição>" não pôde ser executada porque o campo "<rótulo do campo>" está vazio.` (usa o rótulo do campo, via `parameterLabelGetter`, não o nome técnico). Ou seja: o comportamento real é falhar com mensagem clara no clique, não necessariamente desabilitar o botão de antemão na tela.

## Observação
A ação aparece no menu "Ações" da barra superior da tela à qual está vinculada, junto com as ações de outros tipos (Rotina Java, Script, Stored Procedure) carregadas pelo mesmo `ActionsButtonLoader.loadActions`.
