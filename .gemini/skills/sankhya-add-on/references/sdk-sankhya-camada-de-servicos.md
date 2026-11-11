# SDK Sankhya — Camada de Serviços

> ⚠️ O SDK Sankhya está em acesso antecipado (beta) no momento da escrita desta referência. APIs podem mudar. Acesso requer solicitação à Sankhya informando a appKey do projeto.

## Visão geral

O SDK Sankhya é uma camada moderna, com forte inspiração em Spring e JPA/Hibernate, que substitui os padrões antigos de desenvolvimento (SessionBean, DynamicVO, JapeFactory manual) por um modelo baseado em POJOs anotados, injeção de dependência, transações declarativas e validação automática. O objetivo é reduzir código repetitivo (boilerplate), tornar o código fortemente tipado (eliminando "strings mágicas") e, principalmente, torná-lo testável — algo muito difícil no modelo legado, que exigia sessões e contextos manuais.

Os quatro pilares que sustentam essa camada são: injeção de dependências (`@Inject`), acesso a dados via padrão Repository (`@Repository`), controle transacional declarativo (`@Transactional`) e validação declarativa de dados (Bean Validation, `@Valid`). Eles trabalham em conjunto: um `@Service`/`@Controller` (ponto de entrada) recebe um DTO validado, delega para um `@Component` (lógica de negócio), que usa um `@Repository` (acesso a dados) para manipular entidades (`@JapeEntity`), tudo dentro de uma transação gerenciada automaticamente.

## Service e Controller (pontos de entrada)

`@Service` (e seu alias semântico `@Controller`, funcionalmente idêntico, mas usado para deixar explícito o papel de "porta de entrada" em projetos maiores) marca uma classe como um endpoint acessível externamente, análogo a um Controller MVC. Métodos públicos dessa classe viram automaticamente ações expostas via HTTP, no formato `.../service.sbr?serviceName=NomeDoServicoSP.nomeDoMetodo`, autenticado via `mgeSession` (obtido com `MobileLoginSP.login`, exceto quando a chamada passa por um Gateway).

O atributo obrigatório é `serviceName` (por convenção terminando em `SP`, e diferente do nome da classe). Opcionalmente, `transactionType` define o comportamento transacional padrão de todos os métodos da classe (ver seção de transações abaixo), podendo ser sobreposto método a método com `@Transactional`.

```java
@Controller(serviceName = "ContratoServiceSP")
public class ContratoController {

    private final ContratoService contratoService;

    @Inject
    public ContratoController(ContratoService contratoService) {
        this.contratoService = contratoService;
    }

    @Transactional
    public ContratoDTO cadastrar(@Valid NovoContratoDTO dto) {
        return contratoService.cadastrar(dto);
    }

    public List<ContratoDTO> listarPorCliente(Long codCliente) {
        return contratoService.listarPorCliente(codCliente);
    }
}
```

O formato de request/response segue o envelope legado do Sankhya: o corpo da requisição é um JSON com `serviceName` e `requestBody` (um objeto por parâmetro do método, casado pelo nome do parâmetro Java), e a resposta traz `status` ("1" sucesso, "0" erro, "3" timeout, "4" cancelado por concorrência), `transactionId` e `responseBody` (ou `statusMessage` em caso de erro).

Boas práticas: manter o controller enxuto, apenas orquestrando — toda validação e regra de negócio deve ficar em componentes (`@Component`) ou serviços de domínio; usar sempre DTOs como contrato de entrada/saída, nunca expor entidades (`@JapeEntity`) diretamente; e configurar `transactionType = NotSupported` em serviços somente-leitura para evitar sobrecarga transacional desnecessária. Evitar: lógica de negócio complexa dentro do controller, capturar exceções de negócio sem relançá-las, e misturar orquestração com regras.

## Injeção de dependências

O SDK usa um contêiner de DI (baseado em Guice) que elimina o uso de `new` para criar serviços, repositórios e componentes — tudo é declarado no construtor e resolvido automaticamente pelo framework. Isso desacopla as classes, viabiliza testes com mocks e detecta problemas de configuração/dependência já na inicialização (fail-fast), em vez de em tempo de execução.

Quatro estereótipos classificam as classes gerenciáveis: `@Service`/`@Controller` (pontos de entrada, ciclo de vida prototype), `@Job` (tarefas agendadas), `@Repository` (interfaces de acesso a dados) e `@Component` (uso genérico — lógica de negócio, validadores, helpers). A anotação usada no construtor para solicitar a injeção é `com.google.inject.Inject` (atenção: não é o `javax.inject.Inject` padrão). Só pode haver um construtor anotado com `@Inject`, e todos os parâmetros precisam ser tipos que o SDK saiba resolver.

```java
@Component
public class ContratoValidador {
    public void validarRegrasNegocio(NovoContratoDTO dto) {
        if (dto.getValorMensal().compareTo(new BigDecimal("50000")) > 0) {
            throw new BusinessException("Valor mensal acima do limite permitido.");
        }
    }
}

@Component
public class ContratoService {
    private final ContratoRepository repository;
    private final ContratoValidador validador;

    @Inject
    public ContratoService(ContratoRepository repository, ContratoValidador validador) {
        this.repository = repository;
        this.validador = validador;
    }

    @Transactional
    public ContratoDTO cadastrar(NovoContratoDTO dto) {
        validador.validarRegrasNegocio(dto);
        Contrato contrato = new Contrato();
        contrato.setCodCliente(dto.getCodCliente());
        contrato.setValorMensal(dto.getValorMensal());
        repository.save(contrato);
        return new ContratoDTO(contrato.getId(), contrato.getValorMensal());
    }
}
```

Quando existem múltiplas implementações de uma mesma interface, há duas estratégias: qualificadores type-safe com `@Component(bindWith = MinhaAnotacao.class)` (recomendado — erros de digitação viram erro de compilação, e refatoração é segura) ou nomes com `@Component(name = "...")` combinado com `@Named("...")` no ponto de injeção (mais simples, porém sujeito a erros de "string mágica" só detectados em runtime). Também é possível injetar automaticamente **todas** as implementações de uma interface como `Set<Interface>`, útil para padrões como Strategy/Observer.

Boas práticas: sempre injetar via construtor (nunca por campo); programar contra interfaces, não implementações concretas; manter componentes pequenos e focados (um componente com dependências demais geralmente indica que ele está fazendo coisas demais); e tratar qualquer dependência circular como um problema de design a ser corrigido, não contornado.

## Controle transacional (`@Transactional`)

Substitui o controle manual de transação (`JapeSession.open()`/`close()`) por uma anotação declarativa em métodos de `@Service`/`@Controller`/`@Component`. Ao anotar um método com `@Transactional`, o SDK abre a transação antes da execução, faz commit se tudo correr bem e faz rollback automático se qualquer exceção não-checada for lançada. Um ponto importante: a anotação só tem efeito em métodos **públicos** chamados de fora da classe — chamadas internas (`this.metodo()`) não passam pelo proxy transacional.

O atributo `type` controla a propagação, com os valores mais usados sendo `REQUIRED` (padrão: reaproveita uma transação existente ou cria uma nova — ideal para a maioria das operações de escrita), `REQUIRES_NEW` (sempre abre uma transação nova e independente, suspendendo a atual — o caso clássico é gravar um log de auditoria que deve persistir mesmo que a operação principal sofra rollback), `NOT_SUPPORTED` (executa fora de transação, suspendendo a atual se houver — ideal para consultas, por performance), `SUPPORTS` (usa a transação corrente se existir, senão executa sem transação) e `MANDATORY`/`NEVER` (exigem ou proíbem, respectivamente, uma transação já ativa — usos mais raros).

```java
@Component
public class AuditoriaService {

    @Transactional(type = TransactionType.REQUIRES_NEW)
    public void registrar(String operacao, String detalhe) {
        // Sempre persiste, mesmo que a transação chamadora sofra rollback
    }
}

@Component
public class ContratoService {
    private final ContratoRepository repository;
    private final AuditoriaService auditoriaService;
    // construtor com @Inject omitido por brevidade

    @Transactional
    public void cancelar(Long idContrato) {
        Contrato contrato = repository.findByPK(idContrato)
                .orElseThrow(() -> new NotFoundException("Contrato não encontrado"));
        contrato.setStatus("CANCELADO");
        repository.save(contrato);

        auditoriaService.registrar("CANCELAMENTO_CONTRATO", "ID=" + idContrato);
    }
}
```

Anti-padrões documentados como fonte comum de bugs graves: transações longas (I/O lento, `Thread.sleep`, laços pesados) que seguram locks por muito tempo; chamadas síncronas a serviços externos (API/HTTP) dentro de um método transacional, o que mantém a transação aberta pelo tempo de resposta da rede; acessar o **mesmo registro** dentro de uma transação `REQUIRES_NEW` aninhada enquanto a transação principal já o mantém bloqueado — isso gera deadlock certo, pois cada transação espera a outra liberar o mesmo lock; e ordens diferentes de acesso a recursos em transações concorrentes (ex.: debitar conta A antes de B em uma chamada, e B antes de A em outra), também uma receita clássica de deadlock. A recomendação para integrações externas é desacoplar via padrão Saga/processamento assíncrono: salvar com status "pendente" dentro da transação, e só then disparar a chamada externa fora dela, atualizando o status depois em uma transação nova e curta.

## Mapeamento objeto-relacional (ORM)

Entidades deixam de ser `DynamicVO` genéricos e passam a ser POJOs anotados com `@JapeEntity(entity = "NomeDaEntidade", table = "NOME_TABELA")`, com `@Id`/`@Column` mapeando os campos — a entidade ainda precisa existir no Dicionário de Dados para a plataforma reconhecê-la. Chaves primárias compostas usam uma classe separada anotada com `@Embeddable`, referenciada por `@Id` na entidade principal.

```java
@Data
@JapeEntity(entity = "Contrato", table = "AD_CONTRATO")
public class Contrato {
    @Id
    @Column(name = "IDCONTRATO")
    private Long id;

    @Column(name = "CODCLIENTE")
    private Long codCliente;

    @Column(name = "VLRMENSAL")
    private BigDecimal valorMensal;

    @Column(name = "STATUS")
    private String status;
}
```

Relacionamentos são declarados com `@OneToMany` (lado "muitos", nunca leva `@Column`; usa o atributo `relationship` para mapear as colunas de ligação — nunca `@JoinColumn`, que é exclusivo de `@ManyToOne`/`@OneToOne`), `@ManyToOne` e `@OneToOne` (ambos exigem `@JoinColumn`/`@JoinColumns` apontando a chave estrangeira). Em relacionamentos bidirecionais, é fortemente recomendado excluir o lado "fraco" do `toString()` (com `@ToString.Exclude` do Lombok, por exemplo), para evitar um `StackOverflowError` por recursão infinita entre os `toString()` das duas entidades.

O carregamento de relacionamentos hoje é sempre lazy (`FetchType.LAZY`), disparado apenas quando o getter é chamado — por isso o acesso correto é sempre pelo getter (`contrato.getCliente()`), nunca pelo campo diretamente, sob risco de obter `null` mesmo quando o dado existe. Campos simples também podem ser marcados com `@Lazy` (exceto chaves primárias e campos de relacionamento), mas nesse caso é obrigatório removê-los do `toString()`, senão qualquer log acaba forçando o carregamento e anulando o benefício. Como o SDK usa Gson (que serializa por campo, não por getter) na camada de controller, campos `@Lazy` não são serializados automaticamente — a prática recomendada é converter a entidade para um DTO via um mapper (ex.: MapStruct) antes de retornar pela API.

Operações em cascata (`Cascade.CREATE/UPDATE/DELETE/MERGE/ALL`) ainda são configuradas no XML do dicionário de dados (não puramente pela anotação, embora seja recomendado documentar a intenção na anotação `@OneToMany` para quando o suporte via anotação for implementado). Uma estratégia de remoção de órfãos (`OrphanRemovalStrategy.DETACH`) permite, ao remover um filho de uma coleção `@OneToMany`, apenas zerar a chave estrangeira em vez de excluir o registro do banco (a estratégia `NONE`, padrão, não faz nada automaticamente).

Boas práticas adicionais: nunca inicializar manualmente as coleções de relacionamento (`private List<X> lista;`, sem `= new ArrayList<>()`), deixando o framework controlar o lazy loading; e criar métodos de conveniência (`addItem`/`removeItem`) que atualizam os dois lados de um relacionamento bidirecional ao mesmo tempo, para manter a consistência do grafo de objetos.

## Repository (`@Repository`)

Uma interface que estende `JapeRepository<Entidade, TipoDaChave>` já ganha, de graça, os métodos `save`, `findByPK` (retorna `Optional`), `findAll` (incluindo uma variante paginada com `Pageable`, retornando `Page<T>`) e `delete`.

Consultas customizadas são declaradas de duas formas. `@Criteria(clause = "...")` usa a sintaxe de criteria do JAPE com parâmetros nomeados (`:param`), sendo a opção mais simples e portátil entre bancos; ela também é a única que suporta paginação. `@NativeQuery("...")` permite SQL puro (útil para joins complexos, agregações ou otimizações finas), podendo retornar um tipo Java simples (desde que a query tenha exatamente uma coluna), uma lista desses tipos, ou uma interface anotada com `@NativeQuery.Result` cujos getters precisam bater exatamente com os nomes/aliases das colunas da query. Para operações de escrita em massa (`UPDATE`/`DELETE`) usa-se `@Modifying` junto de `@NativeQuery`, sempre dentro de um método `@Transactional`; a antiga anotação `@Delete` foi descontinuada nesse papel.

```java
@Repository
public interface ContratoRepository extends JapeRepository<Contrato, Long> {

    @Criteria(clause = "STATUS = :status AND CODCLIENTE = :cliente")
    List<Contrato> findByStatusECliente(@Parameter("status") String status,
                                         @Parameter("cliente") Long cliente);

    @NativeQuery("SELECT IDCONTRATO as id, VLRMENSAL as valor FROM AD_CONTRATO WHERE STATUS = :status")
    List<ResumoContratoDTO> resumoPorStatus(@Parameter("status") String status);

    @Modifying
    @NativeQuery("UPDATE AD_CONTRATO SET STATUS = 'EXPIRADO' WHERE DTFIM < :hoje")
    int expirarContratosVencidos(@Parameter("hoje") LocalDate hoje);
}
```

Para consultas SQL muito longas ou que precisam de sintaxe diferente por banco (Oracle vs. SQL Server), é possível externalizá-las em arquivos `.sql` (mesma sintaxe para ambos os bancos) ou `.xml` com as tags `<both>`, `<oracle>` e `<mssql>`, referenciados via `@NativeQuery(value = "queries/arquivo.xml", fromFile = true)` — o SDK valida a existência e a consistência desses arquivos em tempo de compilação.

Importante: o SDK **não** gera queries a partir do nome do método (diferente do Spring Data JPA — nomear um método `findByPlacaStartingWith` não gera automaticamente o SQL correspondente); toda consulta precisa de `@Criteria` ou `@NativeQuery` explícita. Consultas sem paginação também estão sujeitas ao limite padrão de registros da sessão Sankhya (geralmente 500), então listagens potencialmente grandes devem usar `@Criteria` com `Pageable`/`Page<T>`.

Boas práticas: usar `Optional<T>` como retorno de buscas que podem não encontrar nada (em vez de retornar `null` ou lançar exceção); validar parâmetros de entrada na camada de serviço antes de repassar ao repositório; evitar `SELECT *`, mapeando só os campos necessários; e manter qualquer lógica de negócio fora do repositório — ele deve se limitar ao acesso a dados, nunca decidir regras (ex.: "aprovar um contrato" é lógica de serviço, não de repositório).

## Bean Validation (`@Valid`)

Integra a especificação JSR 303/380 para validar DTOs e entidades de forma declarativa. Quando um método de `@Service`/`@Controller`/`@Component` recebe um parâmetro anotado com `@Valid`, o SDK valida o objeto automaticamente antes de executar o corpo do método; se alguma regra falhar, uma exceção é lançada (contendo os detalhes de cada violação) e o método nem chega a rodar.

Anotações mais usadas: `@NotNull`/`@NotBlank` (String)/`@NotEmpty` (coleções) para presença obrigatória; `@Size`/`@Length` para tamanho de strings/coleções; `@Min`/`@Max`, `@Positive`/`@PositiveOrZero`, `@Negative`/`@NegativeOrZero` e `@DecimalMin`/`@DecimalMax`/`@Digits` para números; `@Pattern` (regex) e `@Email` para formato; `@Past`/`@PastOrPresent`/`@Future`/`@FutureOrPresent` para datas; e `@AssertTrue`/`@AssertFalse` para booleanos com valor esperado fixo (ex.: aceite obrigatório de termos). Para validar objetos aninhados (uma lista de itens dentro de um DTO maior, por exemplo), o campo do objeto aninhado também precisa ser anotado com `@Valid`, senão as anotações internas não são verificadas.

```java
@Data
public class NovoContratoDTO {

    @NotNull(message = "Cliente é obrigatório")
    private Long codCliente;

    @DecimalMin(value = "0.01", message = "Valor mensal deve ser maior que zero")
    private BigDecimal valorMensal;

    @Valid
    @NotEmpty(message = "O contrato deve ter ao menos uma cláusula")
    private List<ClausulaDTO> clausulas;
}
```

Boas práticas: concentrar as anotações de validação nos DTOs de entrada (a camada onde os dados chegam de fora), não nas entidades de persistência; combinar múltiplas anotações no mesmo campo quando fizer sentido (ex.: `@NotBlank` + `@Email` + `@Size`); e sempre fornecer uma `message` clara, já que ela é o que chega até o usuário final em caso de erro.