# Estoque — Endpoints

## Obter estoque de um produto
`GET https://api.sankhya.com.br/v1/estoque/produtos/{codigoProduto}`
Path param: `codigoProduto` (obrigatório)
Resposta: `codigo`, `tipo`, `mensagem`, array `estoque` com `codigoProduto`, `codigoEmpresa`, `codigoLocal`, `controle` (ex: cor, voltagem, sabor — características de controle do produto), `estoque` (quantidade disponível)
Versão mínima do SankhyaOm exigida: 4.34

## Obter estoque de vários produtos
`GET https://api.sankhya.com.br/v1/estoque/produtos`
Query params: `page` (obrigatório, até 50 registros por página)
Resposta: mesmo formato do endpoint anterior (array `estoque`)

**Importante para ambos:** considera apenas estoque próprio do ERP (não considera WMS, nem produtos de terceiros armazenados na empresa ou vice-versa). Produtos cadastrados mas sem nenhuma movimentação de entrada/saída **não aparecem** na resposta — a ausência não significa estoque zero.

## Listar locais de estoque
`GET https://api.sankhya.com.br/v1/estoque/locais`
Query params: `page` (padrão **0**)
Resposta: array com `codigoLocal`, `codigoLocalPai` (estrutura hierárquica), `descricaoLocal`, `grau`, `analitico` (true = não pode ter filhos), `ativo`

## Local de estoque específico
`GET https://api.sankhya.com.br/v1/estoque/locais/{codigoLocal}`
Path param: `codigoLocal` (obrigatório)
Resposta: mesmo objeto do endpoint de listagem, para um único local

## Códigos de resposta (comum a todos)
`400` requisição/informações inválidas · `401` não autorizado/autenticado · `403` acesso/autenticação proibida · `404` não encontrado · `500/501/502/503/504` erros de servidor/gateway