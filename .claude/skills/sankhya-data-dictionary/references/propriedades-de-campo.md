# Propriedades de Campo e de Controle

As propriedades (TDDPCO para campos, TRDPCO para controles/telas) são pares NOME/VALOR que ajustam o comportamento visual e funcional de um campo ou tela sem alterar a estrutura física da tabela.

## Organização e layout
- **UITabName**: envia o campo para uma aba específica do formulário (ou de volta ao formulário principal, se necessário).
- **UIGroupName**: agrupa campos sob um título comum dentro do formulário.
- **ORDEM** (em TDDCAM): define a posição do campo em grades e formulários.

## Visibilidade e edição
- **visivel**: `S`/`N` — oculta ou exibe o campo para o usuário final.
- **APP_PROFILE**: mesmo efeito visual de `visivel`, mas condicionado à licença/profile do cliente.
- **readOnly**: `true`/`false` — torna o campo somente leitura.
- **requerido**: `true`/`false` — torna o campo obrigatório.

## Tipos de componente especiais
- **UIType**: força um componente específico de entrada — valores possíveis incluem senha (PASSWORD), CEP, telefone (Phone) e CNPJ/CPF (CGC_CPF).
- **useSelectDistinct**: transforma o campo em uma pesquisa que busca valores distintos na própria tabela de origem (equivalente a um `SELECT DISTINCT campo FROM tabela`).
- **cantrim**: `true`/`false` — define se um campo String nulo deve ser tratado como vazio.
- **cleanOnCopy**: define se o campo é copiado ao duplicar um registro do dataset.

## Formatação de dados
- **nuCasasDecimais**: define a quantidade de casas decimais de um campo numérico (Float).
- **dateOnly**: força o tratamento de um campo Data sem componente de hora, evitando problemas de horário de verão na gravação/leitura.
- **encodedtransport**: encripta o conteúdo do campo antes de apresentá-lo ao usuário.

## Extensibilidade via Java
- **metadataInterceptor**: define uma classe Java, implementando a interface `FieldMetadataInterceptor`, que intercepta e pode alterar os metadados do campo em tempo de execução.
- **rmp** (e variantes como `rm_precision`, `rm_controle`): define um provedor de metadados adicionais (row_metadata), que deve implementar `RowMetadataProvider` — usado, por exemplo, para casas decimais de valor/quantidade de item de nota conforme configuração do produto.

## Totalizadores de grade
- **gridFooterOper**: adiciona um rodapé de totalização à coluna em grades. Valores possíveis: `count` (contador de linhas), `first` (valor da primeira linha), `last` (valor da última linha), `sum` (soma da coluna). Aplicável a campos numéricos (Integer/Float).

## Propriedades de controle/tela (TRDPCO)
- **resourceID**: identificador único da tela.
- **resourceIDAcessos**: permite um resourceID exclusivo para controle de acessos, diferente do resourceID de navegação.
- **entityName**: nome da instância principal da tela — em telas Dynaform, habilita botões de ação e relatórios personalizados.
- **contexto**: módulo ao qual a tela pertence (ex.: mge, mgecom, mgefin, mgecontab, mgecot, mgectbz).
- **paramMenuAtivo**: condiciona a ativação da tela/menu a um parâmetro do sistema.
- **showMenu**: `true`/`false` — inativa um item de menu ou tela (útil para telas descontinuadas ou que só devem ser abertas por outra tela).
- **accessValidator**: define uma classe Java validadora de acesso customizada.
- **onlyHtml5**: restringe a tela ao layout HTML5.
- **hideCrudOperations**: oculta as configurações de acesso de CRUD na tela de Acessos.

## Filtros rápidos (telas Dynaform)
- **filterType**: tipo do filtro — `period` (intervalo de datas), `mult-list` (seleção múltipla) ou `default` (usa os metadados do próprio campo).
- **filterOrder**: ordem de exibição do filtro no painel.
- **filterRequired**: torna o filtro obrigatório.
- **filterLabel**: rótulo do filtro (tem prioridade sobre a descrição derivada de `filterType`).
- **filterSql**: expressão SQL customizada para o filtro.
- **filterGroup**: agrupa filtros relacionados.
- **filterDefaultValue**: valor padrão do filtro.