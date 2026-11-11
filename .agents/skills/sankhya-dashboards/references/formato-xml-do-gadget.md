# Formato real do XML de definição do Gadget/Dashboard

Verificado em arquivos reais exportados de clientes: `257_component.xml`, `CONSULTA DE OS/121_component.xml`, `RAZAO POR PARCEIRO - BMC/RAZAO_POR_PARCEIRO.xml`. Nome de arquivo padrão quando exportado automaticamente: `<id>_component.xml` (id numérico do gadget no banco).

Isto complementa (e detalha) o mecanismo teórico do `GadgetResolver` descrito em `arquitetura-dashboard.md` — aqui está o schema XML real.

## 1. Estrutura raiz

```xml
<gadget>
  <prompt-parameters>
    <parameter id="CODEMP" description="Empresa" metadata="entity:Empresa@CODEMP" required="true" keep-last="true" .../>
    <parameter id="PERIODO" metadata="datePeriod" .../>
    <parameter id="STATUS" metadata="multiList:Text listType="entityField" entity="AD_OSINTERNA" field="Status">
       <expression type="SQL"><![CDATA[ SELECT VALOR AS VALUE, OPCAO AS LABEL FROM TDDOPC WHERE NUCAMPO=... ]]></expression>
    </parameter>
  </prompt-parameters>

  <level id="lvl_0" description="Visão principal">
     <container orientacao="H" tamanhoRelativo="N">
        <!-- componentes -->
     </container>
  </level>

  <level id="lvl_detalhe" description="Drill-down">
     <args><arg id="NUNOTA" type="integer"/></args>
     <!-- ... -->
  </level>
</gadget>
```

## 2. Parâmetros de prompt (`<prompt-parameters>`)

Cada `<parameter>` declara `id`, `description`, `metadata` (tipifica o parâmetro), `required`, `keep-last` (lembra o último valor escolhido), `keep-date`, `order`. Valores de `metadata` observados:
- `entity:Empresa@CODEMP` — lookup de entidade (combo vinculado a uma entidade Jape).
- `datePeriod` — seletor de período (gera `:PERIODO.INI`/`:PERIODO.FIN` para uso na query).
- `singleList:Text` / `multiList:Text` com filhos `<item value="" label=""/>` — lista estática.
- `multiList:Text listType="entityField" entity="AD_OSINTERNA" field="Status"` com uma sub-`<expression type="SQL">` — lista **dinâmica**, populada por uma subquery embutida no próprio parâmetro (não só metadata estático).

## 3. Níveis e drill-down (`<level>`)

Cada `<level>` é uma "tela" do dashboard. O nível raiz não recebe argumentos; níveis de destino de drill-down declaram `<args><arg id="" type="integer"/></args>` para receber valores enviados por um `on-click`.

Dois mecanismos de navegação:
```xml
<!-- Navegação interna entre levels do mesmo gadget -->
<on-click navigate-to="lvl_detalhe"><param id="TIPO">:TIPO</param></on-click>

<!-- Drill-through: abre uma tela/rotina nativa do Sankhya passando o valor da linha clicada -->
<on-click-launcher resource-id="br.com.sankhya.menu.adicional.AD_OSINTERNA"><NUMOS>$NUMOS</NUMOS></on-click-launcher>
```

## 4. Layout

`<container orientacao="H|V" tamanhoRelativo="N">` aninhados — grade de posicionamento **percentual**, não CSS/flexbox. Componentes reais observados: `<grid>`, `<pivot-table>`, `<simple-value>`.

## 5. Query SQL embutida em cada componente

```xml
<expression type="sql" data-source="MGEDS"><![CDATA[
  SELECT ... FROM TGFCAB WHERE TIPMOV=:TIPMOV AND DTNEG BETWEEN :PERIODO.INI AND :PERIODO.FIN
]]></expression>
```
Bind via `:NOME`, inclusive sub-propriedades de parâmetro composto (`:PERIODO.INI`/`:PERIODO.FIN` do `datePeriod`). **Observação real**: em arquivos exportados pelo editor de dashboard, o SQL às vezes aparece minificado sem espaço entre cláusulas (ex. `FROM TGFCABWHERE TIPMOV='C'AND...`) — não é erro de digitação do dev, é artefato do editor; não "corrija" isso ao copiar, apenas confirme que o SQL ainda é válido.

## 6. Metadados de coluna e máscara

```xml
<metadata>
  <field name="VLRNOTA" label="Valor" type="D" visible="true" useFooter="SUM" mask="R$ #.##0,00"/>
</metadata>
```
`type`: `I` (inteiro), `S`/`C` (string/char), `D` (decimal), `T` (data/hora), `F` (?). `useFooter="SUM"` soma a coluna no rodapé do grid.

## 7. Formatação condicional — dois mecanismos reais (diferente da teoria)

A formatação condicional **não** é sempre uma classe `ConditionalFormatterRule` declarativa separada — na prática aparecem dois padrões:

1. **Fórmula + template HTML no XML:**
```xml
<formatter formula="true">
  <formula><![CDATA[$CODTIPOPER==999]]></formula>
  <![CDATA[<span style="color:#000000"><b><i>$VALUE</i></b></span>]]>
</formatter>
```
Uma expressão booleana referenciando `$CAMPO` decide se aplica um template HTML cru com `$VALUE` interpolado.

2. **Cor calculada direto no SQL** (mais comum nos exemplos reais):
```sql
CASE WHEN STATUS='P' THEN '#CFB53B' WHEN STATUS='C' THEN '#00AA00' ELSE '#CCCCCC' END AS FGCOLOR
```
A query já retorna a cor como coluna, e o componente só usa esse valor — mistura lógica de apresentação dentro da query (não ideal arquiteturalmente, mas é o padrão dominante observado).

## 8. `<simple-value>` com HTML livre

`<simple-value>` aceita um `value-expression` com CDATA de **HTML/CSS/JS arbitrário**, incluindo CDN externo (ex. Bootstrap), combinado com a `<expression type="sql">` cujos campos retornados são interpolados via `$CAMPO` dentro do próprio HTML. Isso dá flexibilidade total de apresentação, mas também é uma superfície real de risco se dados vindos de input do usuário forem interpolados sem escape — trate como você trataria XSS em qualquer outra tela (ver `revisao-fonte-snk`).

## 9. Padrões adicionais confirmados numa segunda amostra (BALANCETE DINÂMICO - BMC, DASH - MAPA DE SOLICITAÇÕES - COPRA, CONSULTA DE IMPOSTOS - COPRA)

- **Lista dinâmica via SQL** (`listType="sql"`): além do `listType="entityField"` já documentado, parâmetros também podem ter uma lista populada por uma query SQL arbitrária (não só busca em outra entidade).
- **Cascata de grids relacionados**: `refresh-details ui-list="..."` propaga `args` de um grid para outro(s) grid(s) na mesma tela (ex.: clicar numa linha de "Solicitações" atualiza automaticamente os grids de "Cotações" e "Detalhe" relacionados), sem precisar de `on-click navigate-to` para cada nível.
- **`on-click-launcher` para menu adicional, não só tela nativa**: `resource-id="br.com.sankhya.menu.adicional.nuDsb.112.1"` abre um menu adicional customizado (não só telas nativas como `CentralNotas`).
- **Período opcional em Oracle**: `DTNEG BETWEEN NVL(:P_DTNEG.INI,'01/01/2000') AND NVL(:P_DTNEG.FIN, SYSDATE)` — padrão real para tratar um `datePeriod` quando o usuário não preenche (equivalente ao `(COL = $P{X}) OR ($P{X} IS NULL)` dos relatórios `.jrxml`, mas usando `NVL`).
- **Chamada de function PL/SQL direto num `simple-value`**: `<expression type="sql">SELECT FCT_SALDOCOMPRAS_COP(...) FROM DUAL</expression>` — um indicador numérico simples pode ser o retorno direto de uma function de negócio já existente no banco, em vez de uma query de agregação.
- **Totalizador monetário em grid**: colunas `type="C"` (não `F`) com `mask="R$ #.##0,00"` e `useFooter="SUM"` também aparecem em grids fiscais/tributários (BC ICMS, VLR ICMS, BC ST, VLR ST, BC/VLR IPI, PIS/COFINS) — confirma que `useFooter="SUM"` funciona independente do `type` declarado.

## 11. Padrões adicionais confirmados em gadgets de orçamentário/BI (MOVIMINAS)

- **Divisão segura via função nativa `SNK_DIVIDIR_ORC`**: em vez de `CASE WHEN divisor = 0 THEN 0 ELSE num/divisor END` manual, use a função nativa de divisão protegida contra zero direto na query do componente: `ROUND(SNK_DIVIDIR_ORC((ORC.SETE + REL.SETE), ORC.SETE), 2) * 100 AS PERC`.
- **Rateio por centro de custo/natureza via `TGFRAT`**: gadgets de orçado x realizado somam `(RAT.PERCRATEIO/100) * valor` juntando em `TGFRAT`, com fallback via `NOT EXISTS` para lançamentos sem rateio configurado — padrão real para orçamentário departamental.
- **`<simple-value>` como banner HTML decorativo** (não valor numérico): o componente pode renderizar um cabeçalho inteiro em HTML/CSS com CDN externo em vez de um indicador:
  ```xml
  <value-expression><![CDATA[<!DOCTYPE html><html><head>
  <link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/4.5.0/css/bootstrap.min.css">
  </head><body><div style="background-color:#000080;border-radius:25px;">TÍTULO DO DASHBOARD</div></body></html>]]></value-expression>
  ```
  Mesma observação de risco de XSS da seção 8 se algum dado de usuário for interpolado nesse HTML.

## 12. Sem README/documentação textual

Nenhuma pasta de dashboard de cliente trazia README ou doc textual — só os `.xml` de definição, backups `.zip`/`.rar` e, em uma pasta, `.jsp` soltos usados fora do mecanismo de gadget (scripts de alerta, ex. `alerta_compras.jsp`, `follow_up_pedido.jsp` — mecanismo distinto, não documentado aqui).
