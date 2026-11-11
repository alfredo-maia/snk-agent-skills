# EntityFacade — Acesso a Entidades Mapeadas

Levantado em `sankhyaw/JAPE/src/br/com/sankhya/jape/EntityFacade.java` e `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/util/EntityFacadeFactory.java`, confrontado com uso real em dezenas de listeners/SPBeans do fonte (`DWF/`, `MGE-Armazem-Model/`, `MGE-Ctbz-Model/`, etc.).

## O padrão de obtenção

```java
EntityFacade dwfFacade = EntityFacadeFactory.getDWFFacade();
```

`EntityFacadeFactory` é uma fábrica simples com dois métodos estáticos, cada um vinculado a um **provider de metadados** diferente:

```java
public class EntityFacadeFactory {
    public static EntityFacade getCoreFacade() {
        return EntityFacade.getInstance("mge-core");
    }

    public static EntityFacade getDWFFacade() {
        return EntityFacade.getInstance("mge-dwf");
    }
}
```

- **`getDWFFacade()`** (`provider = "mge-dwf"`) — é o facade usado na esmagadora maioria do código de aplicação (listeners, SPBeans, helpers). É o ponto de acesso padrão para entidades de negócio do Sankhya-W.
- **`getCoreFacade()`** (`provider = "mge-core"`) — usado apenas em pontos pontuais do core (raro em código de módulo de negócio; a maioria das ocorrências encontradas no fonte de `getCoreFacade()` estava, inclusive, comentada). Só usar quando a entidade em questão for registrada explicitamente sob o provider `mge-core`.

> Cada `EntityFacade` é uma instância **nova** por chamada (`EntityFacade.getInstance(provider)` sempre cria `new EntityFacade(provider)`), não um singleton compartilhado — é uma classe leve (`Serializable`, guarda só o nome do provider), então obter um facade novo a cada método de serviço não tem custo relevante. Existe também `EntityFacade.getSingleton()`, que devolve uma instância sem provider (`provider = null`), mas ela **não** é o que `getDWFFacade()`/`getCoreFacade()` usam — evite confundir os dois.

## Papel do `EntityFacade`

É a camada de fachada que evita lidar diretamente com os EJBs de entidade gerados (Home/Remote de `PersistentLocalEntity`) — encapsula lookup, invocação reflexiva do método do EJB (`Reflector.invokeMethod`) e conversão para `DynamicVO`. Por baixo, cada chamada resolve o `EntityDAO` da entidade (via `EntityDAOLocator`, cacheado por `provider:entityName`) e invoca o método correspondente do bean gerado.

## Métodos mais usados (com exemplos reais do fonte)

### Buscar por chave primária
```java
DynamicVO notaVO = (DynamicVO) dwfFacade.findEntityByPrimaryKeyAsVO(
    DynamicEntityNames.CABECALHO_NOTA, new Object[] { nunota });
```
`findEntityByPrimaryKeyAsVO(entityName, pk[])` — variante mais usada no fonte; devolve o `EntityVO` (tipicamente um `DynamicVO`) já carregado. Internamente chama `findEntityByPrimaryKey(...).getValueObject()`. A ordem dos valores em `pk[]` precisa seguir exatamente a ordem da PK definida no Dicionário de Dados. Existe também a variante que devolve o `PersistentLocalEntity` (`findEntityByPrimaryKey`, sem `AsVO`) quando é preciso chamar `setValueObject`/`remove` na entidade carregada, não só ler valores.

### Criar um novo registro
```java
DynamicVO vo = (DynamicVO) dwfFacade.getDefaultValueObjectInstance("HistoricoTransPro");
vo.setProperty("CAMPO", valor);
dwfFacade.createEntity("HistoricoTransPro", (EntityVO) vo);
```
`getDefaultValueObjectInstance(entityName)` monta um VO vazio com os valores-padrão da entidade — ponto de partida obrigatório para uma inclusão. `createEntity(entityName, vo)` persiste; **exige transação ativa** (automática via `@ejb.transaction` ou manual via `execWithTX`/variantes — ver `jape-conceitos.md`).

### Remover um registro
```java
dwfFacade.removeEntity(DynamicEntityNames.CABECALHO_NOTA, new Object[] { nNota });
```
Atalho que internamente faz `findEntityByPrimaryKey` + `entity.remove()`. Também exige transação ativa.

### Upsert (criar OU atualizar)
```java
PersistentLocalEntity ple = dwfFacade.saveEntity(entityName, vo);
```
`saveEntity` tenta localizar o registro pela PK extraída do próprio VO; se encontrar, copia os valores para o VO existente e faz `setValueObject`; se não encontrar (`FinderException`), cai em `createEntity`. Útil quando o mesmo trecho de código precisa lidar com inclusão e alteração sem duplicar lógica — mas tem o custo de sempre tentar um find primeiro, então evite em laços de alto volume onde já se sabe de antemão se é insert ou update.

### Busca customizada (finder dinâmico)
```java
Collection<DynamicVO> lista = dwfFacade.findByDynamicFinderAsVO(finder);
```
Recebe um `FinderWrapper` (expressão SQL parametrizada + array de parâmetros, na mesma ordem da expressão) e devolve uma coleção de VOs. É a via recomendada para critérios de busca que não sejam só a PK — evita montar `NativeSql` manual quando o resultado é uma coleção de entidades mapeadas.

### Remoção em massa por critério
```java
int removidos = dwfFacade.removeByCriteria(finder);
```
Executa o finder ignorando limite de resultados (evita exclusão parcial silenciosa) e remove cada registro encontrado, retornando a contagem.

### Acesso a JDBC "cru" a partir do facade
```java
JdbcWrapper jdbc = dwfFacade.getJdbcWrapper();
jdbc.openSession();
NativeSql sql = new NativeSql(jdbc);
sql.appendSql("SELECT SERIE, SMARTCARD FROM VGFSER WHERE ...");
ResultSet rset = sql.executeQuery();
```
Padrão real usado em `DWF/src/br/com/sankhya/dwf/listeners/SerieProdutoListener.java` para consultas que não valem a pena modelar como finder de entidade (ex.: relatório/pesquisa customizada). `getJdbcWrapper()` (sem argumento) usa o datasource do provider do facade; `getJdbcWrapper(entityName)` usa o datasource específico daquela entidade, útil quando entidades do mesmo provider apontam para datasources diferentes.

### DAO direto (quando o facade não é suficiente)
```java
EntityDAO dao = dwfFacade.getDAOInstance("SerieProduto");
DynamicVO vo = (DynamicVO) dao.getDefaultValueObjectInstance();
```
`getDAOInstance` expõe o `EntityDAO` subjacente da entidade — usado quando é preciso algo que o facade não expõe diretamente (ex.: montar VOs em loop de resultado de `NativeSql`, como no exemplo do `SerieProdutoListener`).

## Referência completa dos métodos de `EntityFacade`

Levantamento método a método de `EntityFacade.java` (409 linhas). Os já detalhados com exemplo acima não são repetidos em profundidade aqui — só recolocados na tabela para o índice ficar completo.

### Obtenção da instância
| Método | Utilidade |
|---|---|
| `EntityFacade.getInstance(provider)` | Cria uma instância nova vinculada a um provider de metadados (`"mge-dwf"`, `"mge-core"`, etc.). É o que `EntityFacadeFactory.getDWFFacade()`/`getCoreFacade()` usam por baixo. |
| `EntityFacade.getSingleton()` | Devolve uma instância compartilhada **sem provider** (`provider = null`). Não é o caminho usado pelo `EntityFacadeFactory` — evite misturar com `getDWFFacade()`/`getCoreFacade()`, pois um facade sem provider resolve entidades de forma diferente (ver `getDao`, abaixo). |
| `new EntityFacade()` / `new EntityFacade(provider)` | Construtores diretos — chamam `Jape.initialize()`. Normalmente não usados diretamente; prefira sempre `EntityFacadeFactory`. |

### Leitura
| Método | Utilidade |
|---|---|
| `findEntityByPrimaryKeyAsVO(entityName, pk[] \| EntityPrimaryKey \| Object)` | Já detalhado acima — variante mais usada no fonte. Existem 3 overloads (array de valores, `EntityPrimaryKey` pronto, ou valor único para PK simples). |
| `findEntityByPrimaryKeyAsVO(entityName, pk, voClass)` | Como a anterior, mas devolve o VO já "vestido" (`wrapInterface`) numa interface tipada específica, em vez de um `DynamicVO` cru — útil quando o módulo define uma interface Java para a entidade (ex.: `NotaVO`) e quer acesso por getters tipados em vez de `vo.asBigDecimal("CAMPO")`. |
| `findEntityByPrimaryKey(entityName, pk)` | Como `findEntityByPrimaryKeyAsVO`, mas devolve o `PersistentLocalEntity` (o "handle" da entidade, não só o VO) — necessário quando o próximo passo é `setValueObject(...)` ou `.remove()` na própria entidade carregada, e não apenas ler valores. Se a entidade veio de EntityBean e está inválida, força um reload antes de lançar `ObjectNotFoundException`. |
| `findByDynamicFilter(entityName, filter)` | Busca por uma **string de filtro** livre (sintaxe de filtro do Jape, não SQL), sem precisar montar um `FinderWrapper`. Menos comum que o finder dinâmico; útil para filtros simples vindos como texto (ex.: campo de busca da UI). |
| `findByDynamicFinder(FinderWrapper)` / `findByDynamicFinder(entityName, FinderWrapper)` | Variante "crua" do finder — devolve a coleção de entidades (`PersistentLocalEntity`/EJB), **não** VOs. Base interna de `findByDynamicFinderAsVO`. Use diretamente só se precisar chamar `.remove()`/`.setValueObject()` nos resultados, senão prefira a versão `AsVO`. |
| `findByDynamicFinderAsVO(FinderWrapper[, wrapperInterface])` | Já detalhado acima. O parâmetro `wrapperInterface` opcional "veste" cada VO da coleção numa interface tipada, como em `findEntityByPrimaryKeyAsVO(..., voClass)`. |

### Escrita
| Método | Utilidade |
|---|---|
| `getDefaultValueObjectInstance(entityName[, wrapperInterface])` | Já detalhado acima — ponto de partida para inclusão. A variante com `wrapperInterface` devolve o VO já tipado. |
| `createEntity(entityName, vo)` | Já detalhado acima. |
| `saveEntity(entityName, vo)` | Já detalhado acima (upsert). |
| `removeEntity(entityName, pk[] \| EntityPrimaryKey)` | Já detalhado acima. |
| `removeByCriteria(FinderWrapper)` | Já detalhado acima. |
| `transferDataToValueObject(entityName, vo, Map data)` | Copia os pares chave/valor de um `Map` genérico para dentro de um VO existente, delegando ao `EntityDAO` da entidade — usado para popular um VO a partir de dados vindos de fora do Jape (ex.: linha de um `NativeSql`, payload JSON já convertido em `Map`) sem escrever `vo.setProperty(...)` campo a campo. |

### Metadados e ciclo de vida de entidade (uso avançado/infraestrutura)
Estes métodos mexem no **registro da entidade no provider**, não em dados de negócio — normalmente usados por infraestrutura do Jape/DWF (ex.: reload de metadados após alteração no Dicionário de Dados), raramente por código de aplicação comum.

| Método | Utilidade |
|---|---|
| `registryEntity(EntityMetaData[, EntityContainer])` | Registra (ou re-registra) uma entidade no provider de metadados associado ao facade — cria/associa o `EntityDAO` correspondente. |
| `unregistryEntity(entityName)` | Remove o registro de uma entidade do provider — o `EntityDAO` correspondente é desvinculado do `EntityDAOLocator`. |
| `restartEntity(entityName)` | Descarrega e recarrega os metadados de uma entidade a partir do provider (requer que o provider tenha um `listener` configurado, senão é no-op) — usado para aplicar em runtime uma alteração de estrutura sem reiniciar o servidor. |
| `clearSessionCache(entityName)` | Limpa o cache de sessão do container daquela entidade (`EntityContainer.cleanSessionCache()`) — força releitura de dados já cacheados em memória pelo EJB container. |

### Baixo nível (JDBC, DAO, chave primária)
| Método | Utilidade |
|---|---|
| `getJdbcWrapper()` / `getJdbcWrapper(entityName)` | Já detalhados acima. |
| `EntityFacade.getJdbcWrapperFromOtherDataSource(dsName)` | Método **estático** que monta um `JdbcWrapper` para um datasource arbitrário (fora do provider do facade), assumindo dialeto Oracle por padrão. Útil para acessar uma base externa/auxiliar sem precisar de um `EntityFacade` inteiro para ela. |
| `getDAOInstance(entityName)` | Já detalhado acima. |
| `getDSDescriptor()` | Devolve o `DataSourceDescriptor` (datasource + dialeto) configurado para o provider do facade — exige que `providerName` esteja definido (lança `IllegalStateException` em facades sem provider, como o de `getSingleton()`). |
| `getPrimaryKeyFromXMLElement(entityName, Element)` | Monta um `EntityPrimaryKey` a partir de um elemento XML (formato usado nas requisições de serviço do Sankhya-W) — ponte entre o protocolo XML de serviços e a API Java do Jape. |
| `getPrimaryKeyFromMap(entityName, Map data)` | Mesma ideia, mas a partir de um `Map` de dados — útil ao processar payload JSON já convertido. |

## Exemplos de uso (métodos da referência completa)

**`findEntityByPrimaryKeyAsVO` + `wrapInterface` manual** — padrão real usado para obter o usuário logado com acesso tipado (`sankhyaw/MGE-Checkout-Model/src/br/com/sankhya/checkout/util/JapeContext.java:23-24`). Note que aqui o wrap é feito manualmente em vez de usar o overload `(..., voClass)` — ambos chegam ao mesmo resultado:

```java
UsuarioVO usuVO = (UsuarioVO) ((DynamicVO) EntityFacadeFactory.getDWFFacade()
        .findEntityByPrimaryKeyAsVO(DynamicEntityNames.USUARIO, new Object[] { authInfo.getUserID() }))
        .wrapInterface(UsuarioVO.class);

// equivalente usando o overload dedicado:
UsuarioVO usuVO2 = (UsuarioVO) dwfFacade.findEntityByPrimaryKeyAsVO(
        DynamicEntityNames.USUARIO, new Object[] { authInfo.getUserID() }, UsuarioVO.class);
```

**`findEntityByPrimaryKey` (sem `AsVO`)** — quando o próximo passo é alterar a própria entidade carregada, não só ler valores:

```java
PersistentLocalEntity notaEntity = dwfFacade.findEntityByPrimaryKey(
        DynamicEntityNames.CABECALHO_NOTA, new Object[] { nunota });

DynamicVO notaVO = (DynamicVO) notaEntity.getValueObject();
notaVO.setProperty("STATUSNOTA", "L");

notaEntity.setValueObject(notaVO); // grava a alteração — exige transação ativa
```

**`findByDynamicFilter`** — busca por string de filtro livre, sem montar `FinderWrapper`:

```java
Collection<DynamicVO> notasAbertas = dwfFacade.findByDynamicFilter(
        DynamicEntityNames.CABECALHO_NOTA, "this.STATUSNOTA = 'A' AND this.CODEMP = 1");
```

**`findByDynamicFinder` (cru, sem `AsVO`)** — quando é preciso chamar `.remove()`/`.setValueObject()` direto nos resultados, evitando um segundo find:

```java
FinderWrapper finder = new FinderWrapper(DynamicEntityNames.ITEM_NOTA, "NUNOTA = ?", new Object[] { nunota });

Collection<PersistentLocalEntity> itens = dwfFacade.findByDynamicFinder(finder);
for (PersistentLocalEntity item : itens) {
    item.remove(); // não precisaria de um novo findEntityByPrimaryKey para remover
}
```

**`transferDataToValueObject`** — populando um VO a partir de um `Map` (ex.: linha já lida via `NativeSql.getColumnsAsMap`, ou payload JSON convertido):

```java
Map<String, Object> dadosLinha = sql.getColumnsAsMap(rset); // ver native-sql.md

DynamicVO vo = (DynamicVO) dwfFacade.getDefaultValueObjectInstance("SerieProduto");
dwfFacade.transferDataToValueObject("SerieProduto", vo, dadosLinha);
```

**`clearSessionCache`** — forçar releitura de uma entidade cacheada pelo container, depois de uma alteração feita fora do fluxo normal do Jape (ex.: um `UPDATE` via `NativeSql` direto na tabela):

```java
sql.executeUpdate("UPDATE TGFCAB SET STATUSNOTA = 'L' WHERE NUNOTA = ?", Arrays.asList(nunota));
dwfFacade.clearSessionCache(DynamicEntityNames.CABECALHO_NOTA); // evita servir a versão antiga do cache
```

**`restartEntity`** — recarregar metadados de uma entidade em runtime após alteração estrutural no Dicionário de Dados (uso de infraestrutura/administração, não em regra de negócio comum):

```java
EntityFacadeFactory.getDWFFacade().restartEntity("MinhaEntidadeCustomizada");
```

**`EntityFacade.getJdbcWrapperFromOtherDataSource`** — acessar uma base auxiliar/externa sem montar um `EntityFacade` completo para ela:

```java
JdbcWrapper jdbcExterno = EntityFacade.getJdbcWrapperFromOtherDataSource("OutroDataSource");
jdbcExterno.openSession();

NativeSql sql = new NativeSql(jdbcExterno);
sql.appendSql("SELECT * FROM TABELA_EXTERNA WHERE COD = ?");
sql.addParameter(codigo);
ResultSet rset = sql.executeQuery();
```

**`getPrimaryKeyFromXMLElement` / `getPrimaryKeyFromMap`** — montar a PK a partir do protocolo de serviço do Sankhya-W (XML de requisição) ou de um `Map` já convertido:

```java
// a partir do XML de uma requisição de serviço
EntityPrimaryKey pk = dwfFacade.getPrimaryKeyFromXMLElement("CabecalhoNota", pkElement);

// a partir de um Map (ex.: payload JSON já convertido)
Map<String, Object> chave = Collections.singletonMap("NUNOTA", nunota);
EntityPrimaryKey pk2 = dwfFacade.getPrimaryKeyFromMap("CabecalhoNota", chave);

PersistentLocalEntity nota = dwfFacade.findEntityByPrimaryKey("CabecalhoNota", pk);
```

## Quando usar `EntityFacade` vs. alternativas

| Cenário | Ferramenta |
|---|---|
| CRUD simples por PK, criação, remoção, upsert de uma entidade mapeada | `EntityFacade` (`getDWFFacade()`) |
| Busca por critério customizado que ainda retorna entidades mapeadas | `EntityFacade.findByDynamicFinderAsVO(FinderWrapper)` |
| DAO genérico mais simples/direto para uma única entidade (sem passar pelo facade) | `JapeWrapper` (`JapeFactory.dao(instancia)`) — ver `japewrapper.md` |
| SQL nativo parametrizado (relatórios, joins complexos, agregações) | `NativeSql`, obtido via `dwfFacade.getJdbcWrapper()` ou `dwfFacade.getJdbcWrapper(entityName)` — ver `native-sql.md` |

## Erro comum a evitar
Chamar `createEntity`/`setValueObject`/`removeEntity`/`removeByCriteria` **fora de uma transação ativa** lança erro do Jape — essas operações de escrita sempre dependem de uma `JapeSession` com transação (automática via `@ejb.transaction type="Required"` no método de serviço, ou manual via `execWithTX`/variantes). Leituras (`findEntityByPrimaryKeyAsVO`, `findByDynamicFinderAsVO`) não exigem transação explícita, mas ainda precisam de uma `JapeSession` aberta.
