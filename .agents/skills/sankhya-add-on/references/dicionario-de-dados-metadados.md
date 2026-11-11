# Dicionário de Dados e Metadados

## Visão geral

O Dicionário de Dados é o núcleo declarativo de um add-on: toda a estrutura de dados (tabelas, extensões de tabelas nativas, menus, formulários, filtros, telas customizadas e dashboards) é definida em arquivos XML dentro de `model/src/main/resources/datadictionary/`. Cada arquivo referencia o `metadados.xsd` do projeto, o que permite que a IDE valide a sintaxe e ofereça autocomplete. A prática recomendada é não concentrar tudo em um único XML "monolito": cada entidade principal (uma tabela, um menu) deve ficar em seu próprio arquivo, o que facilita manutenção e trabalho em equipe.

Dentro da tag raiz `<metadados>`, as principais estruturas suportadas são: `<table>` (tabela nova), `<treeTable>` (tabela hierárquica), `<nativeTable>` (extensão de tabela já existente no Sankhya Om), `<view>` (view de banco), `<dynamicForm>` (tela de cadastro gerada automaticamente), `<menu>` (entrada de navegação), `<ui>` (tela personalizada em HTML5/JSF) e `<filters>` (seção de filtros de um formulário).

Uma convenção transversal a todas essas estruturas é usar sempre um prefixo próprio e exclusivo do add-on nos nomes de tabelas, campos, instâncias e IDs (ex.: `SGT_` para um add-on fictício "Super Gestão"), tanto para evitar colisão com objetos nativos quanto com os de outros add-ons. O prefixo `AD_` nunca deve ser usado, pois é reservado internamente pelo Sankhya Om para campos/tabelas criados via construtor de telas nativo.

## Auto DDL (criação automática de tabelas)

A partir da versão 2.0 do Add-on Studio, é possível deixar de escrever `CREATE TABLE`/`ALTER TABLE` manualmente e habilitar o Auto DDL, que sincroniza automaticamente o banco físico com o que está descrito no XML. Basta adicionar `autoDDL = true` dentro do bloco `addon` do `build.gradle`. A cada `deployAddon`, o Add-on Studio compara o XML com o banco e aplica as diferenças.

Uma tabela é declarada com `<table name="SGT_...">`, contendo `<primaryKey>` e um bloco `<fields>` com um `<field name="..." dataType="...">` por coluna. Os tipos disponíveis no XML (`TEXTO`, `INTEIRO`, `DECIMAL`, `DATA`, `DATA_HORA`, `HORA`, `CHECKBOX`, `CAIXA_TEXTO`, `ARQUIVO`) são mapeados internamente para os tipos equivalentes em Oracle e SQL Server — por exemplo, `TEXTO` vira `VARCHAR2`/`VARCHAR`, e campos `TEXTO` com tamanho acima de 4000 precisam necessariamente usar `CAIXA_TEXTO` (que é armazenado como CLOB). Campos `HORA` são convertidos para `java.time.LocalTime` em Java, então as entidades devem usar esse tipo.

O Auto DDL tem limitações importantes por segurança: ele nunca executa operações destrutivas (não faz `DROP TABLE`/`DROP COLUMN` — remover algo do XML não remove do banco, é preciso fazer manualmente), não suporta renomear colunas/tabelas (isso cria uma coluna nova e mantém a antiga) nem mudanças de tipo de dado arriscadas, e não gerencia índices, foreign keys ou constraints além de chave primária e `NOT NULL` — isso continua sendo responsabilidade de scripts em `dbscripts/`. Por essa razão, a recomendação geral é usar Auto DDL em desenvolvimento/testes e considerar desabilitá-lo em produção, controlando a evolução do schema por scripts de migração revisados por um DBA. Para migrar um projeto que já usa `dbscript` manual, o caminho é: declarar as tabelas existentes no XML, remover os `CREATE`/`ALTER TABLE` correspondentes do dbscript (mantendo apenas índices/constraints), habilitar `autoDDL = true`, fazer o deploy e validar que nada mudou de forma inesperada.

## Formulários dinâmicos (`dynamicForm`)

Formulários dinâmicos geram uma tela de cadastro completa (campos, abas, relacionamentos) sem nenhum código de interface, a partir da definição da tabela. O fluxo tem três partes: definir a `<table>`, declarar uma `<instance>` dentro dela (um "nome lógico" pelo qual o sistema passa a reconhecer a tabela) e, em um arquivo de menu separado, adicionar um `<dynamicForm id="..." instance="..." description="...">` dentro de um `<menu>`. O atributo `instance` é o elo entre o formulário e a tabela: ele precisa bater exatamente com o nome declarado em `<instances><instance name="...">`.

Campos podem ter comportamentos especiais via atributos e expressões: um campo do tipo `PESQUISA` (com `targetInstance`/`targetField`) cria uma busca vinculada a outra instância (por exemplo, buscar um usuário), e a tag `<expression>` (com uma expressão em CDATA) permite preencher automaticamente valores como o usuário logado (`$ctx_usuario_logado`) ou a data/hora atual (`$ctx_dh_atual`), útil para campos somente leitura como data de criação.

Entre os erros comuns a evitar estão declarar um `dynamicForm` apontando para uma `instance` que não existe em nenhuma tabela, colocar tabela e menu no mesmo arquivo (prejudica a organização) e usar nomes de instância/tabela que já existem nativamente no Sankhya (como `Produto` ou `Parceiro`), o que gera erros graves.

## Tabela hierárquica (`treeTable`)

Para cadastros com relação pai/filho (centro de custo, categorias, organogramas), usa-se `<treeTable>` no lugar de `<table>`; a definição é semelhante, podendo incluir um atributo `defaultMask` para formatar visualmente o código hierárquico (ex.: `##.##.##`). Para expor a tela, cria-se um `dynamicTreeView` apontando para a instância, da mesma forma que um `dynamicForm` aponta para uma tabela comum.

A hierarquia depende de campos de controle (quem é o registro pai, se o nó é analítico ou apenas agrupador, e o grau/nível na árvore). Com Auto DDL habilitado esses campos são criados automaticamente e não precisam ser declarados no XML; sem Auto DDL, o `dbscript` de criação da tabela precisa incluí-los manualmente — esquecer isso é o erro mais comum e quebra o funcionamento da tela. Também vale evitar usar `treeTable` para dados que não têm de fato uma relação pai/filho, já que isso só complica o modelo sem necessidade.

## Filtros (`filters`)

Uma seção de filtros pode ser adicionada a uma `<table>` através da tag `<filters>`, contendo um ou mais `<filter field="...">`. Cada filtro pode ter `label` (texto amigável, recomendado em vez de deixar o nome cru da coluna), `type` (`PADRAO`, `PERIODO` para intervalos de data, ou `MULTI_SELECAO`), `useLikeExpression` (para busca parcial em campos de texto) e `required`. A recomendação é ser seletivo: adicionar filtros só para os campos que o usuário realmente usa para buscar (código, descrição, datas), usar `PERIODO` para campos de data (mais intuitivo que um único campo) e criar índices via `dbscript` apenas nos campos de filtro que de fato têm ganho relevante de performance em tabelas grandes — indexar tudo indiscriminadamente piora a performance de escrita.

## Menus (`menu`, `nativeFolder`, `folder`)

Um add-on pode se integrar à navegação do Sankhya Om de duas formas: criando um menu principal próprio com `<menu id="..." description="..." icon="...">`, ideal quando há muitas funcionalidades que justificam um ponto de entrada exclusivo; ou anexando itens a um menu nativo já existente com `<nativeFolder resourceId="...">`, quando a funcionalidade complementa uma área já existente do sistema. Em ambos os casos, a tag `<folder>` cria submenus para organizar formulários e telas dentro da estrutura. Ícones podem ser arquivos locais (colocados em `src/main/webapp/assets`, referenciados como `/$ctx/assets/arquivo.png`) ou uma URL pública.

É importante nunca aninhar `<menu>` dentro de `<menu>` (a tag raiz de navegação é só nível 1; para sub-níveis usa-se `<folder>`), garantir que todos os `id` sejam únicos (IDs duplicados quebram a renderização) e evitar menus/pastas vazias, sem nenhum formulário ou tela associada.

## Telas personalizadas (`ui`)

Quando um formulário dinâmico não é suficiente e é preciso controle total do layout (dashboards customizados, relatórios complexos), o Add-on Studio permite telas próprias em HTML5 (arquivos `.xhtml5`), colocadas normalmente em `src/main/webapp/html5/`. A tela é então vinculada a um item de menu com a tag `<ui id="..." url="/$ctx/caminho/arquivo.xhtml5" description="...">`. O prefixo `/$ctx/` na URL é obrigatório — ele é substituído em tempo de execução pela raiz do add-on, e esquecê-lo resulta em erro 404. Uma boa prática é manter a tela responsável apenas pela apresentação, deixando toda a lógica de negócio em classes Java, não na view.

## Dashboards embarcados

Desde a versão 2.0 do Add-on Studio (exigindo Sankhya Om a partir da versão 4.35b44), um dashboard criado e exportado visualmente no Sankhya Om pode ser embarcado no add-on: o arquivo `dashboardMetadata.xml` gerado na exportação é movido para a pasta `dashboards/` do projeto, e referenciado no dicionário de dados através da tag `<dashboard id="..." file="..." description="...">`, dentro de um `<menu>`, `<folder>` ou `<nativeFolder>`. Um ponto de atenção é que o `id` informado não deve ser alterado depois que o dashboard já estiver instalado em produção no cliente, pois o Sankhya Om passaria a tratá-lo como um item novo, exigindo nova liberação de acesso; a recomendação é usar IDs numéricos incrementais, nunca reaproveitando ou editando os já existentes.

## Boas práticas transversais

Validar sempre contra o `metadados.xsd` (deixar a IDE indicar erros antes do deploy); manter um arquivo por entidade em vez de um XML monolítico; usar um prefixo único e consistente em tabelas, campos, instâncias e IDs de menu; preferir estender uma tabela nativa via `<nativeTable>` em vez de criar tabelas auxiliares apenas para guardar campos extras de uma entidade existente; e nunca usar o prefixo `AD_`, reservado ao Sankhya Om.