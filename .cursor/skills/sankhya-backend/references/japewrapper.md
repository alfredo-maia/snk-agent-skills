# JapeWrapper — DAO Genérico do Jape

Levantado em `sankhyaw/JAPE/src/br/com/sankhya/jape/wrapper/{JapeWrapper.java, JapeFactory.java, JapeWrapperImpl.java, fluid/*}`. `JapeWrapper` é um **DAO genérico** — uma interface simplificada que, por baixo dos panos, delega tudo para `EntityFacade`/`FinderWrapper`. Ele existe para reduzir boilerplate: sem ele, as mesmas operações via `EntityFacade` exigem mais código para montar `FinderWrapper`, `EntityPrimaryKey`, tratar `ObjectNotFoundException`, etc.

## Como obter o DAO

```java
JapeWrapper empresaDAO = JapeFactory.dao(DynamicEntityNames.EMPRESA); // ou o nome da entidade como String, ex.: "Empresa"
```

`JapeFactory.dao(entityName)` cria uma nova `JapeWrapperImpl(entityName)` a cada chamada — é uma classe leve, sem estado além do nome da entidade, então não há problema em pedir um novo DAO por operação.

> **Importante — provider usado internamente:** ao contrário do padrão visto em `entity-facade.md` (`EntityFacadeFactory.getDWFFacade()`, provider fixo `"mge-dwf"`), o `JapeWrapper` resolve seu `EntityFacade` internamente via `JapeFactory.getEntityFacade()`, que usa **o provider default da instância** (`Jape.getSingleton().getParameter("default.provider.name")`), não necessariamente `mge-dwf`. Na prática costuma ser o mesmo provider na maioria dos ambientes Sankhya-W, mas é uma diferença real de mecanismo — se uma entidade estiver registrada só sob um provider não-default, o `JapeWrapper` pode não enxergá-la mesmo que `EntityFacadeFactory.getDWFFacade()` enxergue (ou vice-versa). Em caso de comportamento inesperado de "entidade não encontrada" via `JapeWrapper` mas encontrada via `EntityFacade`, essa é a primeira hipótese a checar.

`JapeFactory.setFactory(JapeFactory)` permite substituir a fábrica padrão por uma customizada (ex.: para retornar DAOs mockados em testes) — mecanismo de extensão pouco usado no dia a dia, mas existe.

## Interface completa (`JapeWrapper`)

| Método | Devolve | Comportamento |
|---|---|---|
| `findByPK(Object... pk)` | `DynamicVO` ou **`null`** | Busca por PK. **Diferença importante em relação a `EntityFacade.findEntityByPrimaryKeyAsVO`**: aqui, se o registro não existir, o `JapeWrapperImpl` captura o `ObjectNotFoundException` internamente e devolve `null` em vez de propagar a exceção. Sempre cheque `null` depois de um `findByPK`. |
| `find(String where)` | `Collection<DynamicVO>` | Busca sem parâmetros — a condição `where` já vem com valores embutidos na string (cuidado: risco de SQL/OGNL injection se `where` incluir entrada do usuário sem sanitização; prefira a versão parametrizada). |
| `find(String where, Object... paramValue)` | `Collection<DynamicVO>` | Busca parametrizada — forma recomendada; os `?` na cláusula `where` são substituídos na ordem pelos valores de `paramValue`. |
| `findAndOrderBy(String where, String orderBy, Object... paramValue)` | `Collection<DynamicVO>` | Como `find(where, params)`, mas aplica `finder.setOrderBy(orderBy)` antes de buscar — evita ordenar a coleção manualmente em memória depois. |
| `findOne(String where)` | `DynamicVO` ou `null` | Busca com `maxResults = 1`; devolve o primeiro resultado ou `null` se a coleção vier vazia (não lança exceção de "não encontrado"). Condição sem parâmetros (valores embutidos na string). |
| `findOne(String where, Object... paramValue)` | `DynamicVO` ou `null` | Igual à anterior, mas parametrizada — forma recomendada. |
| `create()` | `FluidCreateVO` | Inicia a construção fluente de um novo registro (ver seção Fluid VO). |
| `prepareToUpdate(DynamicVO vo)` | `FluidUpdateVO` | Prepara atualização a partir de um VO **já carregado** — internamente extrai a PK do próprio VO (`vo.getPrimaryKey()`) e delega para `prepareToUpdateByPK`. Útil quando você já tem o VO em mãos (ex.: veio de um `find`) e não quer remontar a PK manualmente. |
| `prepareToUpdateByPK(Object... primaryKey)` | `FluidUpdateVO` | Prepara atualização só a partir dos valores da PK, sem precisar carregar o VO primeiro — mais eficiente quando você já sabe a PK e só vai setar campos (evita um SELECT prévio). |
| `delete(Object... keyValue)` | **`boolean`** | Remove pela PK. **Também não lança exceção se não encontrar** — captura `ObjectNotFoundException` e devolve `false`; devolve `true` se removeu de fato. |
| `deleteByCriteria(String where, Object... keyValue)` | `int` | Remove por critério (não PK); delega para `EntityFacade.removeByCriteria`. Devolve a quantidade de registros removidos. |
| `getEntityName()` | `String` | Devolve o nome da entidade associada a este DAO — útil em código genérico que recebe um `JapeWrapper` já pronto e precisa saber a qual entidade ele se refere (ex.: para logging). |

**Padrão geral de comportamento a memorizar:** operações de **leitura/remoção por chave** no `JapeWrapper` (`findByPK`, `findOne`, `delete`) tratam "não encontrado" como caso normal (`null`/`false`), não como exceção — ao contrário do `EntityFacade` cru, que propaga `ObjectNotFoundException`. Isso poupa `try/catch` no código de aplicação, mas exige checagem explícita de `null`/`false` no lugar.

## Fluid VO — API fluente de criação e atualização

`create()` devolve um `FluidCreateVO` e `prepareToUpdateByPK`/`prepareToUpdate` devolvem um `FluidUpdateVO`. Ambos compartilham a interface base `FluidVO<T>`:

```java
public interface FluidVO<T extends FluidVO<?>> {
    T set(String propertie, Object value); // encadeável, devolve o próprio tipo (this)
}

public interface FluidCreateVO extends FluidVO<FluidCreateVO> {
    DynamicVO save() throws Exception; // persiste a inclusão e devolve o VO criado (com PK gerada, se aplicável)
}

public interface FluidUpdateVO extends FluidVO<FluidUpdateVO> {
    void update() throws Exception; // persiste a alteração — não devolve VO
}
```

Cada `set(campo, valor)` só acumula o valor num `Map` interno — a gravação real só acontece em `save()`/`update()`, que aplicam todos os valores acumulados no VO de uma vez (`setPropertiesIntoVo`) e então persistem via `EntityFacade` (`createEntity`/`setValueObject`, por trás dos panos). **Ambas exigem transação ativa**, como qualquer escrita no Jape.

### Fluid VO Mock — construir/testar sem tocar o banco

Existe uma implementação paralela em `br.com.sankhya.jape.wrapper.fluid.mock` (`FluidCreateVOMock`, `FluidUpdateVOMock`) que implementa a **mesma interface** `FluidVO`/`FluidCreateVO`/`FluidUpdateVO`, mas em vez de persistir via `EntityFacade`, só aplica os `set(...)` acumulados diretamente num `EntityVO` já em memória — `save()`/`update()` não tocam o banco, apenas retornam/alteram o VO local:

```java
DynamicVO vo = ...; // um DynamicVO já construído em memória, sem persistir
FluidCreateVO mock = new FluidCreateVOMock(vo);
mock.set("RAZAOSOCIAL", "Empresa Teste").set("ATIVO", "S");
DynamicVO resultado = mock.save(); // mesmo VO, com os campos aplicados — nenhum INSERT foi feito
```

**Uso recomendado para projetos futuros:** como o mock implementa a mesma interface (`FluidCreateVO`/`FluidUpdateVO`), código de regra de negócio que recebe esses tipos como parâmetro (em vez de chamar `JapeFactory.dao(...).create()` diretamente dentro do método) pode ser testado unitariamente sem sessão Jape/banco real — basta injetar a versão mock no teste. Vale considerar esse padrão de injeção ao escrever lógica nova que crie/atualize registros, se testabilidade for uma preocupação.

## Perguntas frequentes / gotchas

### "Tem como retornar só a primeira linha?"
Sim — `findOne(where[, params...])`. Internamente ele monta o mesmo `FinderWrapper` do `find`, mas chama `finder.setMaxResults(1)` antes de buscar, então o banco já devolve no máximo 1 linha (não é um `find` completo com corte em memória). Devolve `null` se não houver resultado.

### "Tem como saber quantas linhas foram atualizadas?"
Depende de qual operação:
- **`deleteByCriteria(where, params...)`** já devolve `int` com a quantidade removida — isso já existe e está documentado acima.
- **`update()` (via `prepareToUpdate`/`prepareToUpdateByPK`) NÃO tem contagem** — a assinatura é `void update()`. Isso faz sentido porque essa operação sempre atualiza **exatamente um registro, localizado por PK** — não existe um "update em massa por critério" na interface `JapeWrapper` (só existe para delete). Se você precisa atualizar vários registros por critério e saber quantos foram, as opções são:
  1. **Fazer o loop você mesmo**, contando manualmente (ver receita "Update em massa por critério" abaixo);
  2. **Usar `NativeSql.executeUpdate(sql, params)`**, que executa um `UPDATE` SQL direto e você lê o rowcount via `getLastUpdateCount()` — mas isso **pula os listeners de entidade** (`beforeUpdate`/`afterUpdate`) e o Dicionário de Dados, então só use se tiver certeza de que não há regra de negócio dependente desses eventos para aquela entidade.

> ⚠️ **Gotcha real encontrado no fonte**: `prepareToUpdateByPK(pk).update()` **lança `ObjectNotFoundException`** se a PK não existir — diferente de `findByPK`/`delete`, que devolvem `null`/`false` nesse caso. Isso acontece porque `FluidUpdateVOImpl.update()` chama `EntityFacade.findEntityByPrimaryKey(...)` diretamente, sem o mesmo tratamento de exceção que `JapeWrapperImpl` aplica em `findByPK`/`delete`. **Sempre envolva `update()` em `try/catch` (ou confirme a existência do registro antes com `findByPK`) se houver chance de a PK não existir** — não assuma que o comportamento "silencioso" de `findByPK`/`delete` se repete aqui.

### "Tem como persistir um VO direto, sem passar por `create().set(...)`?"
Não existe esse método na interface `JapeWrapper` — ela só oferece o caminho fluente (`set` acumulando campo a campo). Se você já tem um `DynamicVO` inteiramente montado em outro lugar (ex.: copiado de outra entidade, resultado de `ValueObjectManager.copyValueObject`, ou populado via `transferDataToValueObject`), o caminho é usar o `EntityFacade` por baixo do próprio wrapper como *escape hatch*, reaproveitando o nome da entidade via `getEntityName()`:

```java
JapeWrapper dao = JapeFactory.dao(DynamicEntityNames.EMPRESA);
DynamicVO voJaMontado = ...; // já populado por outro processo

// escape hatch: usa o mesmo EntityFacade que o JapeWrapper usaria por baixo
JapeFactory.getEntityFacade().createEntity(dao.getEntityName(), voJaMontado); // inclusão
// ou, para upsert:
JapeFactory.getEntityFacade().saveEntity(dao.getEntityName(), voJaMontado);
```

`JapeFactory.getEntityFacade()` é `public static` justamente para permitir esse tipo de combinação — usar `JapeWrapper` para o que ele cobre bem (find/delete/update por PK) e cair para `EntityFacade` só nos pontos que faltam, sem perder a referência ao nome da entidade.

## Mais receitas práticas

### Update em massa por critério (contando quantos foram alterados)
`JapeWrapper` não tem um `updateByCriteria`, mas é fácil montar um a partir de `find` + `prepareToUpdate`, reaproveitando os listeners de entidade normalmente (ao contrário de um `UPDATE` via `NativeSql`):

```java
JapeWrapper notaDAO = JapeFactory.dao(DynamicEntityNames.CABECALHO_NOTA);

Collection<DynamicVO> notasPendentes = notaDAO.find("STATUSNOTA = ? AND CODEMP = ?", "P", codEmp);

int atualizadas = 0;
for (DynamicVO nota : notasPendentes) {
    notaDAO.prepareToUpdate(nota).set("STATUSNOTA", "L").update();
    atualizadas++;
}
// 'atualizadas' guarda a contagem manual, já que update() é void
```

### "Insere se não existir" (find-or-create) usando `findOne` + `create`
Padrão comum para evitar duplicidade sem depender do `saveEntity`/upsert do `EntityFacade` (que tenta localizar pela PK do VO, não por um critério de negócio arbitrário):

```java
JapeWrapper configDAO = JapeFactory.dao(DynamicEntityNames.CONFIGURACAO_RECURSO);

DynamicVO existente = configDAO.findOne("CHAVE = ? AND CODUSU = ?", chave, codUsu);

if (existente == null) {
    configDAO.create()
        .set("CHAVE", chave)
        .set("CODUSU", codUsu)
        .set("VALOR", valor)
        .save();
} else {
    configDAO.prepareToUpdate(existente)
        .set("VALOR", valor)
        .update();
}
```

### Checagem de existência sem carregar o VO inteiro
Quando só interessa saber "existe ou não", `findByPK`/`findOne` já bastam (evite montar um `find` + `.size()`, que traz a coleção inteira à toa):

```java
boolean existe = empresaDAO.findByPK(codemp) != null;
```

### Chave primária composta já montada em outro ponto do código
Todos os métodos que recebem `Object... keyValue` (`findByPK`, `delete`, `prepareToUpdateByPK`) também aceitam um único `EntityPrimaryKey` já pronto no lugar da lista de valores — útil quando a PK vem de outro método que já a monta (ex.: `EntityFacade.getPrimaryKeyFromMap`/`getPrimaryKeyFromXMLElement`, ver `entity-facade.md`):

```java
EntityPrimaryKey pk = JapeFactory.getEntityFacade().getPrimaryKeyFromMap("ItemNota", mapDados);
DynamicVO item = itemNotaDAO.findByPK(pk); // mesmo método, aceitando o PK já pronto
```

### Testar regra de negócio que cria/atualiza registros sem sessão Jape real
Recapitulando o achado da seção "Fluid VO Mock" acima: se a regra de negócio recebe `FluidCreateVO`/`FluidUpdateVO` como parâmetro (em vez de chamar `JapeFactory.dao(...).create()` direto dentro do método), o teste unitário pode injetar `FluidCreateVOMock`/`FluidUpdateVOMock` e validar os `set(...)` aplicados sem tocar banco nem exigir `JapeSession` aberta.

## Receitas práticas (verificadas contra a interface real)

### Buscar um registro pela PK
```java
/**
 * @ejb.interface-method tview-type="remote"
 * @ejb.transaction type="Required"
 */
public void findEmpByPK(ServiceContext ctx) throws MGEModelException {
    JapeSession.SessionHandle hnd = null;
    try {
        hnd = JapeSession.open();
        JapeWrapper empresaDAO = JapeFactory.dao(DynamicEntityNames.EMPRESA);
        DynamicVO empresa = empresaDAO.findByPK(BigDecimal.ONE);
        if (empresa == null) {
            throw new MGEModelException("Empresa não encontrada."); // findByPK não lança exceção sozinho
        }
        System.out.println(empresa.asString("RAZAOSOCIAL"));
    } catch (Exception e) {
        MGEModelException.throwMe(e);
    } finally {
        JapeSession.close(hnd);
    }
}
```

### Buscar coleção com `find` parametrizado
```java
JapeWrapper empresaDAO = JapeFactory.dao(DynamicEntityNames.EMPRESA);
Collection<DynamicVO> dynamicVOs = empresaDAO.find("RAZAOSOCIAL = ?", "EMPRESA MODELO");
for (DynamicVO empVO : dynamicVOs) {
    System.out.println(empVO.asBigDecimal("CODEMP"));
}
```

### Buscar coleção ordenada (`findAndOrderBy`)
```java
Collection<DynamicVO> notasOrdenadas = notaDAO.findAndOrderBy(
    "CODPARC = ?", "DTNEG DESC", codParc);
```

### Buscar um único registro (`findOne`)
```java
DynamicVO empresa = empresaDAO.findOne("UPPER(NOMEFANTASIA) = ?", "SANKHYA TECNOLOGIA EM SISTEMAS LTDA");
if (empresa != null) {
    System.out.println(empresa.asBigDecimal("CODEMP"));
}
```

### Criar um registro (`create().set(...).save()`)
```java
DynamicVO save = empresaDAO.create()
    .set("RAZAOABREV", "Sankhya")
    .set("NOMEFANTASIA", "Sankhya Gestão")
    .set("RAZAOSOCIAL", "Sankhya Gestão de Negócios")
    .set("TELEFONE", "(34) 3239-0700")
    .save();
// save.asBigDecimal("CODEMP") -> PK gerada
```

### Atualizar por PK sem carregar o VO (`prepareToUpdateByPK`)
```java
JapeFactory.dao(DynamicEntityNames.EMPRESA)
    .prepareToUpdateByPK(codemp)
    .set("DHALTERACAO", new Timestamp(System.currentTimeMillis()))
    .set("ATIVO", "S")
    .update();
```

### Atualizar a partir de um VO já carregado (`prepareToUpdate`)
```java
DynamicVO empresa = empresaDAO.findByPK(codemp);
if (empresa != null) {
    empresaDAO.prepareToUpdate(empresa)
        .set("ATIVO", "N")
        .update();
}
```

### Remover um registro pela PK (`delete`)
```java
boolean removeu = empresaDAO.delete(BigDecimal.valueOf(14));
if (!removeu) {
    // registro já não existia — delete() não lança exceção nesse caso
}
```

### Remover por critério (`deleteByCriteria`)
```java
JapeWrapper configDao = JapeFactory.dao(DynamicEntityNames.CONFIGURACAO_RECURSO);
int removidos = configDao.deleteByCriteria("CHAVE = ? AND CODUSU = ?", key, codUsu);
```

## `JapeWrapper` vs. `EntityFacade` vs. `NativeSql`

| Cenário | Ferramenta |
|---|---|
| CRUD simples, ergonomia (não quer lidar com `ObjectNotFoundException`/`FinderWrapper` manualmente) | `JapeWrapper` — API mais enxuta, `null`/`false` em vez de exceção para "não encontrado" |
| Precisa de controle fino (wrap em interface tipada, finder cru para `.remove()` em lote, registro/ciclo de vida de entidade, provider explícito) | `EntityFacade` — ver `entity-facade.md` |
| SQL nativo, relatórios, agregações, joins complexos | `NativeSql` — ver `native-sql.md` |

Internamente, `JapeWrapper` **é** um `EntityFacade` com um verniz de conveniência por cima — não é uma via de acesso alternativa ao banco, apenas mais um nível de abstração sobre a mesma infraestrutura (mesma sessão/transação do Jape, mesmas regras de negócio/listeners disparados).
