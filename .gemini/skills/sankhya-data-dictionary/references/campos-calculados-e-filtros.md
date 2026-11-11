# Campos Calculados, Filtros Rápidos e Totalizadores

## Campos calculados
Um campo calculado existe apenas no Dicionário de Dados — não é persistido fisicamente na tabela. Marque `CALCULADO = S` em TDDCAM e defina a expressão em `EXPRESSAO`, escolhendo um dos dois tipos:

- **BeanShell**: um script Java simplificado que resolve o valor do campo — pode ser desde uma soma simples até a chamada de um método com lógica mais elaborada.
- **SQL**: uma consulta que deve retornar uma única linha com uma única coluna; essa consulta é injetada como sub-select na query principal da entidade.

Use BeanShell quando a lógica depender de múltiplas condições ou chamadas de método; use SQL quando o valor puder ser obtido diretamente de uma consulta ao banco.

## Filtros rápidos
Em telas Dynaform, as propriedades `filterType`, `filterOrder`, `filterRequired`, `filterLabel`, `filterSql` e `filterGroup` (ver `propriedades-de-campo.md`) permitem gerar automaticamente um painel de filtros rápidos sem código de tela. Escolha `filterType = period` para intervalos de data, `mult-list` para seleção múltipla, ou `default` para deixar o próprio tipo do campo definir o componente.

## Totalizadores de coluna
Para exibir um total, contador, primeiro ou último valor no rodapé de uma coluna de grade, adicione a propriedade `gridFooterOper` ao campo (numérico), com um dos valores `sum`, `count`, `first` ou `last`.