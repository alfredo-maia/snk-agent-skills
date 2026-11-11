# Tabelas de Operações Comerciais (Compras/Vendas)

Estrutura física de tabelas usada nos processos de compra e venda do Sankhya-Om. Compras e vendas compartilham a maior parte das instâncias — a diferenciação principal está na parametrização de TGFTOP e no uso de tabelas de preço distintas: TGFTAB/TGFEXC para vendas, TGFCUS/TGFCUSITE para compras.

## Tabela central: TGFCAB (cabeçalho da nota)
Recebe a maior parte das FKs do processo e se liga a TGFITE pela PK `NUNOTA`, permitindo visão comercial, financeira e gerencial da mesma nota.

Campos-chave: `NUNOTA` (PK), `CODEMP` (FK empresa), `CODPARC` (FK parceiro), `CODTIPOPER`/`DHTIPOPER` (FK composta para TGFTOP), `CODTIPVENDA`/`DHTIPVENDA` (FK composta para TGFTPV), `CODVEND`, `TIPMOV`, `STATUSNOTA`, `VLRNOTA`, `VLRDESCTOT`, `VLRFRETE`.

Três campos de data merecem atenção, pois têm significados diferentes conforme o processo:
- `DTNEG`: em vendas, data de negociação da saída; em compras, data de emissão da nota pelo fornecedor. É o campo recomendado para filtros de relatórios de vendas.
- `DTENTSAI`: em compras, data em que a nota foi lançada no ERP.
- `DTMOV`: usado com o mesmo propósito de `DTENTSAI`, mais voltado a registros contábeis e atualização de estoque.

## TGFTOP (parametrização do tipo de operação)
Define se a operação gera financeiro, comissão e atualização de estoque (`ATUALFIN`, `ATUALCOM`, `ATUALEST`), entre outras regras de negócio. É uma tabela histórica: cada alteração de parametrização gera uma nova linha, identificada pela PK composta `CODTIPOPER` + `DHALTER`. A nota (TGFCAB) guarda em `DHTIPOPER` a data da parametrização vigente no momento em que foi criada — por isso o JOIN correto sempre usa as duas chaves:

```sql
FROM TGFCAB CAB
INNER JOIN TGFTOP TPO
    ON CAB.CODTIPOPER = TPO.CODTIPOPER
   AND CAB.DHTIPOPER = TPO.DHALTER
```

Isso garante que uma nota antiga continue refletindo a regra vigente quando ela foi criada, mesmo que a TOP tenha sido reparametrizada depois.

## TGFITE (itens da nota)
Ligada a TGFCAB por `NUNOTA`. Guarda quantidade negociada (`QTDNEG`), valor unitário (`VLRUNIT`) e valor total (`VLRTOT`) por item, identificado pela PK composta `NUNOTA` + `SEQUENCIA`. Use sempre `VLRTOT` para o valor total do item (em vez de recalcular `QTDNEG * VLRUNIT`), e `VLRTOT - VLRDESC` para o valor líquido com desconto.

## TGFPRO (produtos) e TGFGRU (grupo de produto)
`TGFPRO` centraliza o cadastro de produtos (`CODPROD` como PK, `DESCRPROD`, `REFERENCIA`, `MARCA`, `CODGRUPOPROD` como FK). `TGFGRU` traz a descrição do grupo ao qual o produto pertence (`CODGRUPOPROD` como PK, `DESCRGRUPOPROD`, `CODGRUPAI` para hierarquia de grupos).

## TGFVEN (vendedores) e TGFPAR (parceiros)
`TGFVEN` traz o nome do vendedor (`APELIDO`) a partir do `CODVEND` de TGFCAB. `TGFPAR` traz os dados cadastrais do parceiro (cliente/fornecedor) a partir do `CODPARC` de TGFCAB — inclui campos como `NOMEPARC`, `CGC_CPF`, `CLIENTE`/`FORNECEDOR` (flags) e `LIMCRED`.

## Tabelas de preço
- **TGFTAB / TGFEXC** (vendas): `TGFTAB` define tabelas de preço vigentes por data (`DTVIGOR`), e `TGFEXC` guarda o preço de venda por produto/local dentro de uma tabela (`VLRVENDA`).
- **TGFCUS / TGFCUSITE** (compras): `TGFCUS` acumula o histórico de custos (médio, com/sem ICMS, de reposição) por empresa/local/data; `TGFCUSITE` traz o mesmo tipo de informação, mas por item de nota específico (PK `NUNOTA` + `SEQUENCIA` + `CODPROD`).

## TGFTPV (tipos de negociação/condição de pagamento)
Também é histórica (PK composta `CODTIPVENDA` + `DHALTER`, análoga à TGFTOP). Por isso, para alterar o tipo de negociação de uma nota em aberto, a prática recomendada é excluir e recriar a nota, já que `DHTIPVENDA` em TGFCAB fixa a parametrização vigente no momento da criação.

## TGFLOC (locais de estoque) e TGFEST (saldo de estoque)
`TGFLOC` cadastra locais físicos (armazéns, depósitos) ou gerenciais (avaria, separação, site) onde produtos podem ser armazenados. `TGFEST` guarda a quantidade em estoque por combinação de empresa, local, produto, controle, parceiro e tipo (`CODEMP`+`CODLOCAL`+`CODPROD`+`CONTROLE`+`TIPO`+`CODPARC` como PK composta).

## TGFVAR (vínculo entre orçamento/pedido/nota/devolução)
Relaciona documentos de origem e destino ao longo do fluxo comercial (ex.: pedido de venda faturado parcialmente em várias notas), usando `NUNOTAORIG`/`SEQUENCIAORIG` (origem) e `NUNOTA`/`SEQUENCIA` (destino), além de `QTDATENDIDA` para acompanhar o quanto já foi faturado de cada item de origem.

## Padrão de JOIN completo (relatório de vendas por produto)

```sql
FROM TGFCAB CAB
INNER JOIN TGFTOP TPO ON CAB.CODTIPOPER = TPO.CODTIPOPER AND CAB.DHTIPOPER = TPO.DHALTER
INNER JOIN TGFITE ITE ON CAB.NUNOTA = ITE.NUNOTA
INNER JOIN TGFPRO PRO ON ITE.CODPROD = PRO.CODPROD
INNER JOIN TGFGRU GRU ON PRO.CODGRUPOPROD = GRU.CODGRUPOPROD
INNER JOIN TGFVEN VEN ON CAB.CODVEND = VEN.CODVEND
INNER JOIN TGFPAR PAR ON CAB.CODPARC = PAR.CODPARC
```

## Boas práticas para relatórios comerciais

- Filtre por `CAB.DTNEG` para o período de análise em vendas.
- Filtros de vendedor, parceiro e grupo de produto geralmente não devem ser obrigatórios — trate cada um como opcional, combinando igualdade com checagem de nulo do próprio parâmetro, sempre entre parênteses por causa do `OR`:

```sql
WHERE CAB.DTNEG BETWEEN :PERIODOINI AND :PERIODOFIN
  AND (CAB.CODVEND = :CODVEND OR :CODVEND IS NULL)
  AND (CAB.CODPARC = :CODPARC OR :CODPARC IS NULL)
  AND (PRO.CODGRUPOPROD = :CODGRUPOPROD OR :CODGRUPOPROD IS NULL)
```

- Relatórios comerciais raramente são 100% reaproveitáveis entre clientes Sankhya — antes de generalizar uma query, levante com o usuário final as regras específicas do negócio dele.