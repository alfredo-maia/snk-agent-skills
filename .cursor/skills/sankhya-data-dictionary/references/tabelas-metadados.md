# Tabelas do Dicionário de Dados

O Dicionário de Dados é o conjunto de tabelas que armazena os metadados que descrevem a estrutura do banco (tabelas, campos, ligações, entidades, propriedades e regras de domínio), usado tanto como documentação quanto como entrada para os frameworks Jape (gera SQL dinamicamente) e Dynaform (monta telas em tempo de execução sem código de front/back-end).

## TDDTAB — mapeamento de tabelas
Chave natural: NOMETAB. Principais campos: NOMETAB (nome da tabela), DESCRTAB (descrição), TIPONUMERACAO (A-Automática, M-Manual, T-Tabela auxiliar), NUCAMPONUMERACAO (campo usado para numeração automática) e ADICIONAL (indica se é tabela adicional/customizada).

## TDDCAM — mapeamento de campos
Chave natural: NOMETAB + NOMECAMPO. Principais campos: DESCRCAMPO (descrição), TIPCAMPO (B-Blob, C-Clob, D-Date, F-Float, I-Integer, H-DateTime, S-String, T-Time), EXPRESSAO (define campo calculado via SQL ou BeanShell, ou valor padrão), PERMITEPESQUISA, CALCULADO (campo não persistido fisicamente), PERMITEPADRAO, APRESENTACAO (campo usado como rótulo em pesquisas/abas), ORDEM, VISIVELGRIDPESQUISA, TIPOAPRESENTACAO (A-Arquivo, C-Checkbox, H-HTML, I-Imagem, M-Múltiplos arquivos, O-Lista de opções, P-Padrão, T-Caixa de texto) e TAMANHO.

## TDDOPC — opções de campo
Define valores possíveis para um campo (ligado a TDDCAM por NUCAMPO): OPCAO (descrição), VALOR, PADRAO (opção default) e ORDEM.

## TDDPCO — propriedades de campo
Ligada a TDDCAM por NUCAMPO. Cada linha é um par NOME/VALOR de propriedade (ver `propriedades-de-campo.md` para o catálogo completo: readOnly, requerido, visivel, UITabName, UIGroupName, UIType, useSelectDistinct, nuCasasDecimais, dateOnly, encodedtransport, metadataInterceptor, gridFooterOper, filter*, rmp*, APP_PROFILE).

## TDDINS — instâncias
Chave natural e única: NOMEINSTANCIA. Principais campos: NOMETAB, DESCRINSTANCIA, RAIZ (indica se é a instância principal; pode haver instância filha de outra), ATIVO, EXPRESSAO (filtro da consulta da instância) e RESOURCEID (identificador único de tela, usado por exemplo para lançadores).

## TDDLIG — ligações entre instâncias
Mapeia FKs para virarem campo de pesquisa nas telas. Principais campos: TIPLIGACAO (I-INNER JOIN, L-LEFT JOIN; LEFT JOIN é sempre opcional a menos que OBRIGATORIA force o contrário), EXPRESSAO (condição SQL adicional da ligação, e também usada para parâmetros especiais como show-on-ui, description, force-one-to-one, include-in-deep-copy, merge-on-root, add.tables, link.expression), INSERIR/ALTERAR/EXCLUIR (definem cascade da ligação para INSERT/UPDATE/DELETE), OBRIGATORIA e CONDICAO (expressão BeanShell adicional).

## TDDLGC — campos de ligação
Detalha, por ligação, quais campos de origem (NUINSTORIG/NUCAMPOORIG) se relacionam a quais campos de destino (NUINSTDEST/NUCAMPODEST), incluindo se o campo de origem é obrigatório para completar a ligação (ORIG_OBRIGATORIA).

## TRDCON — controles de menu/tela
Principais campos: DESCRCONTROLE, TIPOCONTROLE (controles ativos: FB-Frame Builder, MN-Item de Menu, DS-Tela, PL-Painel; há também tipos obsoletos como CA, BT, GR, LK, FS, PG, AB, CP, TV) e NOME (identificador único; para telas, geralmente igual ao resourceID).

## TRDPCO — propriedades de controle
Ligada a TRDCON por NUCONTROLE. Propriedades comuns: resourceID, resourceIDAcessos, entityName (nome da instância principal, usada em Dynaform para disponibilizar botões de ação/relatórios), contexto (módulo, ex.: mge, mgecom, mgefin), paramMenuAtivo, showMenu (inativar item de menu/tela), accessValidator (validador de acesso customizado), icon-info, onlyHtml5, hideCrudOperations.

## TRDFCO — ligação entre controles (hierarquia)
Relaciona um controle pai (NUCONTROLE) a um controle filho (NUCONTROLEFILHO), com ORDEM e ATIVO.

## TRDEVE — eventos de controle
Principal campo: ONCLICK, que define o lançador da tela — para telas 100% Dynaform, no formato `${dynaform:NomeDaInstancia}`; para as demais, um caminho como `/contexto/NomeDaTela.xhtml5?mgeSession=${mge.session.id}&resourceID=${resourceID}`.

## TDDIAC — acessos especiais de controle
Principais campos: IDACESSO (resourceID da tela), SIGLA (identificador do acesso, único dentro do IDACESSO) e DESCRICAO (rótulo exibido na tela de Acessos).

## Tabelas de internacionalização (*I18N)
TDDTABI18N, TDDCAMI18N, TDDOPCI18N, TDDINSI18N, TRDCONI18N e TDDI18N armazenam, respectivamente, as traduções de descrição de tabela, campo, opção, instância, controle, e uma tabela genérica (TDDI18N, identificada por CHAVE) para abas, agrupadores e outros textos não cobertos pelas demais — todas seguindo o padrão LOCALE + TEXTO.

## Consultando o dicionário
Pode-se consultar diretamente via SQL (`SELECT * FROM TDDTAB`) ou pelo DWF Designer, em Tabelas > Abrir Tabela, pesquisando o nome da tabela desejada.

**Atenção**: alterar diretamente os dados dessas tabelas pode comprometer a integridade e o desempenho do banco — prefira as telas oficiais (Construtor de Telas, Dicionário de Dados, DWF Designer) a UPDATE/INSERT manual.