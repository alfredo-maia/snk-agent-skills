# Produtos — Endpoints

Serviços de consulta ao cadastro de Produtos do SankhyaOm: lista/produto específico, componentes, volumes, produtos alternativos, grupos de produto e volumes (unidades de medida).

## Padrão comum

- Base URL: `https://api.sankhya.com.br/v1`
- Listagens usam `page` (integer, padrão 0, sempre inicia em ZERO).
- Algumas listagens aceitam `modifiedSince` (string, formato `DD/MM/AAAA HH:MM`) para retornar apenas registros alterados a partir da data/hora informada — depende do Log de Alterações estar habilitado no ambiente do cliente.
- Erros comuns: 400 (requisição inválida), 401 (não autorizado), 403 (acesso proibido), 404 (recurso não encontrado), 500/501/502/503/504 (erros de servidor).

## Lista de Produtos

`GET /v1/produtos`

**Query params:** `page` (integer, padrão 0); `modifiedSince` (string, opcional).

**Resposta 200:** `produtos[]`, cada um com: `dataAltercao`, `codigoProduto`, `nome`, `complemento`, `caracteristicas`, `referencia`, `codigoGrupoProduto`, `nomeGrupoProduto`, `volume` (unidade padrão), `marca`, `decimaisValor`, `decimaisQuantidade`, `pesoBruto`, `agrupamentoMinimo`, `quantidadeEmbalagem`, `tipoControleEstoque` (enum: 1-Série, 2-Grade, 3-Livre, 4-Data de validade, 5-Sem controle adicional, 6-Parceiro, 7-Lista, 8-Lote), `ativo`, `estoqueMaximo`, `estoqueMinimo`, `homepage`, `grupoDesconto`, `referenciaFornecedor`, `usadoComo` (enum: 1-Subproduto, 2-Produto intermediário, 3-Demonstração, 4-Brinde, 5-Consumo, 6-Revenda por fórmula, 7-Embalagem, 8-Brinde NF, 9-Imobilizado, 10-Matéria-prima, 11-Outros insumos, 12-Em processo, 13-Revenda, 14-Terceiros, 15-Produto Intermediário), `cnae`, `metroCubico`, `altura`, `largura`, `espessura`, `unidadeMedida` (enum: CM, MM, M), `utilizaBalanca`, `codigoPais`, `ncm`, `cest`.

## Produto específico

`GET /v1/produtos/{codigoProduto}`

**Path params:** `codigoProduto` (integer, obrigatório).

**Resposta 200:** mesmo objeto do produto descrito acima (sem wrapper `produtos[]`).

## Componentes de um respectivo Produto

`GET /v1/produtos/{codigoProduto}/componentes`

**Path params:** `codigoProduto` (integer, obrigatório).
**Query params:** `page` (integer, padrão 0).

**Resposta 200:** `componentes[]` com `codigoProduto` (produto componente), `unidade` (ex: UN, KG), `quantidade` (float).

## Volumes de um respectivo Produto

`GET /v1/produtos/{codigoProduto}/volumes`

**Path params:** `codigoProduto` (integer, obrigatório).
**Query params:** `page` (integer, padrão 0).

**Resposta 200:** `volumesProduto[]` com `unidade`, `controle`, `operacao` (enum: 1-Multiplica, 2-Divide), `multiplicadorValor` (float), `quantidade` (float), `codigoBarra`, `ativo`.

## Produtos Alternativos de um respectivo Produto

`GET /v1/produtos/{codigoProduto}/alternativos`

**Path params:** `codigoProduto` (integer, obrigatório).
**Query params:** `page` (integer, padrão 0).

**Resposta 200:** `produtos[]` com `codigoProduto` (produto alternativo), `ordemPrioridade`, `quantidade` (quanto o alternativo substitui do produto principal).

## Lista de Grupos de Produto

`GET /v1/grupos-produto`

**Query params:** `page` (integer, padrão 0); `modifiedSince` (string, opcional).

**Resposta 200:** `grupos[]` com `codigoGrupoProduto`, `nome`, `codigoGrupoProdutoPai`, `grau` (hierarquia), `grupoIcms`, `analitico` (boolean), `ativo` (boolean).

## Grupo de Produto específico

`GET /v1/grupos-produto/{codigoGrupoProduto}`

**Path params:** `codigoGrupoProduto` (integer, obrigatório).

**Resposta 200:** mesmo objeto do grupo descrito acima.

## Lista de Volumes de Produto

`GET /v1/volumes-produtos`

**Query params:** `page` (integer, padrão 0).

**Resposta 200:** `volumes[]` com `codigoVolume` (string, sigla da unidade), `nome` (descrição completa).

## Volume específico

`GET /v1/volumes-produtos/{codigoVolume}`

**Path params:** `codigoVolume` (string, obrigatório).

**Resposta 200:** `codigoVolume`, `nome`.

## Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Operação bem sucedida |
| 400 | Requisição inválida |
| 401 | Não autorizado |
| 403 | Acesso proibido |
| 404 | Recurso não encontrado |
| 500 | Erro interno do servidor |
| 501 | Não implementado |
| 502 | Erro de gateway |
| 503 | Serviço indisponível |
| 504 | Tempo limite excedido |