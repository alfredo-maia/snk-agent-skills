# Estrutura de um .jrxml no SankhyaW

Verificado em exemplos reais: `sankhyaw/MGE-APC/src/.../report/subcomentarios.jrxml`, `MGE-Armazem-VC/.../ROMANEIOENTRADA.jrxml` (+ subreport), `MGE-Contabilidade-VC/.../ApuracaoIrpjCsllLucroReal/*.jrxml`, `MGE-Com-VC/.../services/kardex.jrxml`.

## 1. Esqueleto básico

Os `.jrxml` do repo seguem o DTD antigo do JasperReports (`//JasperReports//DTD Report Design//EN`), com o comentário "Created with iReport" no topo — ou seja, continue desenhando/editando com uma ferramenta compatível com esse DTD (iReport clássico ou Jaspersoft Studio em modo legado), não assuma recursos do schema moderno do JasperReports 6+.

Estrutura de bandas típica:
```xml
<jasperReport ...>
  <field name="..." class="..."/>
  <parameter name="..." class="..."/>
  <queryString><![CDATA[ SELECT ... ]]></queryString>

  <background>...</background>
  <title>...</title>
  <pageHeader>...</pageHeader>
  <columnHeader>...</columnHeader>
  <detail>...</detail>
  <columnFooter>...</columnFooter>
  <pageFooter>...</pageFooter>
  <summary>...</summary>
</jasperReport>
```

## 2. Macros Sankhya nos parâmetros

Parâmetros do tipo `$P{NOME}` dentro da query ou de expressões são resolvidos em runtime por `MacroTranslator` — não são apenas os parâmetros nativos do JasperReports, a Sankhya adiciona suas próprias macros/convenções de resolução (ex.: parâmetros de sistema `SYSPARAM_...`, ver `motor-jasper.md`).

## 3. Subrelatórios

Subreports são ligados pelo motor (`Report.java`) via `key`, não só pela estrutura padrão `JRDesignSubreport` do Jasper — o motor injeta parâmetros adicionais do tipo `SUB_REPORT_<nome>` para cada subreport referenciado. Ao criar um relatório com subrelatório:
1. Crie o `.jrxml` do subreport separadamente (ex.: `ROMANEIOENTRADA_subreport.jrxml`).
2. No relatório principal, declare o elemento de subreport apontando para esse arquivo.
3. Garanta que o `key` do subreport seja consistente, pois é por ele que o `ReportNode` resolve a árvore de dependências.

## 4. Parâmetros de busca/lookup (prompt de execução)

Se o relatório precisa pedir um parâmetro de busca ao usuário antes de gerar (ex.: "escolha o cliente"), declare no `.jrxml` as propriedades customizadas `NOMETABELA`, `NOMECAMPO` e `EXPRESSAO` no parâmetro — é isso que `VisualizadorRelatoriosSPBean` lê para montar a tela de prompt (ver `cadastro-e-execucao.md`).

## 5. Padrão real para parâmetro opcional

Confirmado em relatórios de produção (`PosicaoEstoque.jrxml`, `Curva ABC de Produtos.jrxml`): para tornar um filtro opcional **nunca** se concatena a query dinamicamente — usa-se:
```sql
AND ((CAB.CODEMP = $P{CODEMP}) OR ($P{CODEMP} IS NULL))
AND ((UPPER(TPO.GRUPO) LIKE UPPER($P{GRUPO})) OR ($P{GRUPO} IS NULL))
```
Esse é o idioma padrão Sankhya para "filtro opcional" dentro de um `.jrxml` — replique-o em vez de montar a query em Java condicionalmente.

## 6. Convenções reais de parâmetro

- Nome do parâmetro em CAIXA_ALTA ligado à coluna física quando possível (`CODPROD`, `CODPARC`, `CODEMP`, `CODVEND`, `CODLOCAL`, `PERIODOINI`/`PERIODOFIM`); prefixo `P_` comum quando o parâmetro é alimentado por uma Ação de Botão (`P_CODEMP`, `P_QUANT_ETIQ`).
- Parâmetros puramente técnicos/infraestrutura (`SUBREPORT_DIR`, `PDIR_MODELO`, `LOGODIR`, `NOME_REL`) sempre com `isForPrompting="false"` — não aparecem no prompt de tela para o usuário.
- Para popular um combo de seleção ao solicitar o parâmetro, declare a propriedade `NOMETABELA` (ou `<property name="nomeTabela".../>`) apontando para a tabela física associada (ex. `CODLOCAL` → `TGFLOC`, `CODPROD` → `TGFPRO`, `CODPARC` → `TGFPAR`).
- Tipos sempre totalmente qualificados: `java.lang.String`, `java.math.BigDecimal`, `java.sql.Timestamp`.

## 7. Subrelatório — dois padrões reais de caminho

```xml
<!-- Caminho literal relativo (mesma pasta do relatório pai) -->
<subreportExpression class="java.lang.String"><![CDATA["./danfe_retrato_sub.jasper"]]></subreportExpression>

<!-- Caminho via parâmetro concatenado (sobrescrito pelo diretório real do pacote no servidor) -->
<subreportExpression class="java.lang.String"><![CDATA[$P{SUBREPORT_DIR} + "Head ABC de Produtos.jasper"]]></subreportExpression>
```
Em ambos, o subreport é sempre o `.jasper` **compilado**, nunca o `.jrxml` fonte, e os parâmetros do pai são repassados nominalmente (`$P{LOGODIR}`, `$P{PK_NUNOTA}`, ...) — não foi observado uso de `parametersMapExpression` global.

## 8. Totalizadores e regras de negócio pesadas

- Totalizador simples: `<variable resetType="Group" resetGroup="NOME_GRUPO" calculation="Sum">` dentro de um `<group>`, com destaque visual (`backcolor`) no `groupHeader`.
- Cálculos pesados (curva ABC, acumulado, percentual) frequentemente são empurrados para a própria query Oracle via window functions (`SUM(...) OVER (...)`), não para variáveis do Jasper — reduz processamento no motor de relatório, mas acopla a lógica de negócio ao SQL. Avalie essa divisão de responsabilidade ao desenhar um relatório novo com cálculos complexos.

## 9. Padrões adicionais confirmados numa segunda amostra (kardex, Proforma Invoice, Fluxo de Caixa, Curva ABC Clientes, DANFE)

- **Forçar tipo numérico com `* 1.0`**: ao projetar uma coluna inteira/BigDecimal que o Jasper precisa tratar como decimal, multiplicar por `1.0` na própria query (`PRO.CODGRUPOPROD * 1.0 AS CODGRUPOPROD`) é o truque real usado para garantir o tipo esperado pelo campo do relatório.
- **Resolver opção de campo customizado via TDDOPC/TDDCAM**: quando o relatório precisa exibir o rótulo de uma opção de campo customizado (ex. `MODAL`, `TIPOFRETE` em `AD_PROFCAB`), o padrão é:
  ```sql
  LEFT JOIN TDDOPC MOD ON (CAB.MODAL = MOD.VALOR AND MOD.NUCAMPO =
      (SELECT NUCAMPO FROM TDDCAM WHERE NOMETAB = 'AD_PROFCAB' AND NOMECAMPO = 'MODAL'))
  ```
  Isso evita hardcodar o código da opção — resolve dinamicamente via dicionário de dados.
- **Função de negócio Sankhya na query**: `VOLUMEALT(...)` (conversão de unidade de medida) é um exemplo real de function de domínio chamada direto no `queryString`, em vez de replicar a lógica de conversão manualmente.
- **Estilo condicional via `<style>`/`conditionalStyle`** (alternativa ao caso dashboard): em `Curva ABC de Clientes.jrxml`, a faixa de cor por curva A/B/C é feita com `<style name="Curva"><conditionalStyle>...</conditionalStyle></style>` referenciando `$F{CURVA}` — mecanismo nativo do Jasper, diferente do `<formatter formula="true">` visto nos gadgets de dashboard (são sistemas diferentes, não confundir).
- **Totalizador por múltiplos níveis de agrupamento**: relatórios financeiros reais (Fluxo de Caixa Detalhado) usam grupos aninhados (ANO > MÊS > PARCEIRO) com uma variável `Sum` por par Crédito/Débito e por nível (`resetType="Group" resetGroup="NOME_GRUPO"`) — ao desenhar um relatório com múltiplos subtotais, replique essa estrutura de grupos aninhados em vez de calcular tudo numa única query.
- **Zerar imposto para Simples Nacional**: padrão real em DANFE (`danfe_retrato_itens.jrxml`) — verificar `EMP.SIMPLES = 'S'` e zerar campos de ICMS/IPI condicionalmente na própria query, não no template.

## 11. Boas práticas gerais

- Evite `SELECT *` na `<queryString>` — mesma diretriz de `revisao-fonte-snk` se aplica aqui.
- Ao criar datasource XML customizado, prefira a via `JRDataSource` em Java (ver `motor-jasper.md`) a manter lógica complexa só na query do `.jrxml` — fica mais testável e reutilizável entre relatórios.
- Lembre-se da watermark automática — se o relatório é para impressão fiscal/oficial, confirme se o parâmetro `NO_WATERMARK` é necessário.
