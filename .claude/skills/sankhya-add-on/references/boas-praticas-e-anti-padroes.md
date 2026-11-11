# Boas Práticas e Anti-Padrões — Add-on Studio

## Visão geral

Este documento reúne diretrizes consolidadas para o desenvolvimento de add-ons de qualidade profissional no ecossistema Sankhya. Diferente dos demais arquivos de referência (que descrevem *como* usar um recurso), este arquivo foca em *como usar bem* esses recursos: convenções de nomenclatura, organização de código, logging, transações, performance, segurança, testes, gestão de dependências e versionamento/deploy. Use-o como checklist de revisão antes de publicar uma nova versão do add-on.

## Modelagem de dados

Ao estender o dicionário de dados, alguns cuidados evitam conflitos e falhas de instalação:

- **Nunca use o prefixo `AD_`** em tabelas ou campos — é reservado para uso interno do Sankhya. Adote um prefixo próprio e exclusivo de 2 a 4 letras (ex.: `CTR_` para um add-on de contratos).
- **Não defina valor default em campos de tabelas nativas.** O mecanismo de instalação do add-on trata isso de forma especial e um default mal colocado pode travar a atualização.
- **Prefira estender tabelas nativas** (`nativeTable`) a criar tabelas satélites para armazenar poucos campos adicionais ligados 1:1 a uma entidade nativa — evita joins desnecessários.
- **Escolha tipos de dados adequados**: `BigDecimal` para valores monetários, `Long` para chaves numéricas, `LocalDate`/`LocalDateTime` para datas. Evite tipos primitivos em entidades JPA/Jape, pois eles não representam bem a ausência de valor (`null`).
- Garanta integridade referencial com chaves estrangeiras e crie índices em colunas usadas com frequência em filtros e junções.

```xml
<!-- Recomendado: extensão de tabela nativa com prefixo próprio -->
<nativeTable name="TGFCAB">
  <field name="CTR_VINCULOCONTRATO" type="NUMBER(10)" />
</nativeTable>

<!-- Evitar: tabela satélite para um único campo -->
<table name="CTR_CAB_EXTRA">
  <field name="NUNOTA" />
  <field name="CTR_VINCULOCONTRATO" />
</table>
```

## Organização de código e arquitetura

O SDK do Add-on Studio segue uma separação em módulo `-model` (regras de negócio, serviços, repositórios) e módulo `-vc` (camada web/UI). Manter essa fronteira clara facilita testes e reuso.

Pontos de atenção:

- **Serviços são singletons gerenciados pelo container.** Nunca guarde estado mutável em campos de instância de uma classe anotada com `@Service` — isso gera condição de corrida quando múltiplos usuários acionam o mesmo serviço simultaneamente.
- **Prefixe nomes de serviços, jobs e instâncias** com um identificador do seu add-on (ex.: `com.minhaempresa.contratos.RenovacaoService`) para não colidir com nomes de outros add-ons instalados no mesmo ambiente.
- **Cada add-on roda isolado, com seu próprio classloader.** Não é possível referenciar classes de um módulo Java legado a partir do add-on, nem o contrário — trate a integração entre os dois mundos exclusivamente via banco de dados ou APIs públicas.
- **Valide nulos e argumentos no início dos métodos públicos**, lançando exceções de negócio específicas em vez de deixar um `NullPointerException` genérico se propagar.

```java
// Evitar: estado compartilhado em um Service (singleton)
@Service(serviceName = "com.minhaempresa.contratos.RenovacaoService")
public class RenovacaoService {
    private Long ultimoContratoProcessado; // condição de corrida entre usuários

    public void renovar(Long codigoContrato) {
        this.ultimoContratoProcessado = codigoContrato;
    }
}

// Recomendado: sem estado de instância, dependências injetadas
@Service(serviceName = "com.minhaempresa.contratos.RenovacaoService")
public class RenovacaoService {

    @Inject
    private ContratoRepository repository;

    public void renovar(Long codigoContrato) {
        Contrato contrato = repository.findByPK(codigoContrato)
            .orElseThrow(() -> new NegocioException("Contrato não encontrado: " + codigoContrato));
        contrato.renovarPorUmAno();
        repository.save(contrato);
    }
}
```

## Logging

Um log bem projetado reduz drasticamente o tempo de diagnóstico de incidentes. O Add-on Studio suporta Log4j e `java.util.logging` (JUL); a escolha do nível certo é o que diferencia um log útil de ruído.

| Nível | Quando usar |
|---|---|
| TRACE/FINEST | Depuração profunda, nunca em produção |
| DEBUG/FINE | Fluxo interno relevante durante investigação |
| INFO | Eventos esperados do ciclo de vida (início/fim de uma operação, confirmações) |
| WARN | Situação anômala mas não bloqueante (fallback aplicado, timeout recuperável) |
| ERROR | Falha que impede uma operação específica — sempre acompanhada da exceção completa |

Regras práticas para capturar e lançar exceções:

- Capture apenas quando puder tratar, adicionar contexto relevante antes de relançar, ou precisar liberar recursos.
- Nunca "engula" uma exceção silenciosamente (bloco `catch` vazio).
- Sempre passe a exceção completa para o logger (`logger.error(mensagem, exception)`), nunca apenas `exception.getMessage()`, sob pena de perder o stack trace.
- Lance exceções de negócio específicas ao detectar violação de regra, e não apenas exceções genéricas (`RuntimeException`).

O ponto mais frequentemente ignorado é o **custo de concatenação de strings em logs**: a concatenação é executada antes da verificação do nível do log, então `logger.debug("Item: " + itemGrande)` monta a string mesmo com DEBUG desligado.

```java
// Evitar: toString() e concatenação executados mesmo com DEBUG desabilitado
logger.debug("Contrato completo: " + contratoComCentenasDeClausulas.toString());

// Recomendado: verificar o nível antes de montar a mensagem custosa
if (logger.isDebugEnabled()) {
    logger.debug("Contrato: " + contrato.getNumero() + ", cláusulas: " + contrato.getClausulas().size());
}

// Evitar: log dentro de laço, gerando milhares de linhas
for (Contrato c : contratos) {
    logger.debug("Processando contrato: " + c.getNumero());
}

// Recomendado: log resumido antes/depois do laço
logger.info("Processando lote de " + contratos.size() + " contratos");
int sucesso = 0;
for (Contrato c : contratos) {
    try {
        renovar(c);
        sucesso++;
    } catch (Exception e) {
        logger.error("Erro ao renovar contrato " + c.getNumero(), e);
    }
}
logger.info("Lote concluído. Sucesso: " + sucesso + "/" + contratos.size());
```

Outras recomendações: nunca registre senhas, tokens ou dados pessoais completos (mascare CPF, por exemplo); mantenha as mensagens em português para consistência com o restante do sistema; e use um `toDebugString()` dedicado em entidades com coleções grandes, em vez de depender do `toString()` padrão.

## Transações e consistência de dados

- Use `@Transactional` em métodos que alteram dados; leituras simples não precisam necessariamente de transação.
- Evite transações longas — elas aumentam a chance de locks e deadlocks quando várias sessões disputam as mesmas linhas.
- Adote validação em camadas: Bean Validation no DTO de entrada, regras de negócio na camada de serviço, e constraints no próprio banco como última linha de defesa.
- Prefira `REQUIRES_NEW` apenas quando você realmente precisa de uma transação independente (ex.: registrar uma auditoria que deve persistir mesmo se a operação principal for revertida) — usá-lo indiscriminadamente aumenta o risco de inconsistência.

## Performance e otimização

- **Evite consultas N+1**: ao invés de buscar uma lista e depois iterar acessando uma coleção associada (o que dispara uma consulta por item), use `@Criteria` com `JOIN FETCH` ou defina a estratégia de carregamento adequada.
- **Pagine resultados grandes** em vez de carregar tudo em memória.
- **Cacheie dados estáticos** (parâmetros, configurações) usando estruturas thread-safe como `ConcurrentHashMap`.
- **Processe em lote** quando aplicável: monte a coleção em memória e persista com uma única operação, em vez de uma escrita por item.

```java
// Evitar: N+1 consultas
List<Contrato> contratos = repository.findAll();
for (Contrato c : contratos) {
    c.getClausulas().size(); // dispara uma query adicional por contrato
}

// Recomendado: join fetch explícito
@Repository
public interface ContratoRepository extends JapeRepository<Contrato, Long> {

    @Criteria("SELECT c FROM Contrato c JOIN FETCH c.clausulas WHERE c.status = :status")
    List<Contrato> findByStatusComClausulas(String status);
}
```

## Segurança

- Valide toda entrada externa com Bean Validation (`@NotNull`, `@Size`, `@DecimalMin`, etc.) nos DTOs recebidos pelos serviços.
- Verifique permissões antes de operações sensíveis (exclusão, alteração de dados financeiros) e registre quem executou a ação — um rastro de auditoria mínimo evita disputas futuras.
- Nunca registre senhas ou tokens em log; mascare documentos pessoais ao exibi-los ou logá-los.
- Trate toda entrada como não confiável: valores vindos de telas, integrações externas ou parâmetros de URL devem ser validados antes de compor consultas ou regras de negócio.

## Testes e qualidade

- Concentre a cobertura de testes unitários na camada de regras de negócio, usando mocks para isolar repositórios e serviços externos.
- Dê nomes descritivos aos métodos de teste, que expliquem o comportamento esperado (ex.: `deveRecusarRenovacaoDeContratoVencidoHaMaisDeUmAno`).
- Evite classes e métodos muito extensos; complexidade ciclomática alta e duplicação de código são sinais de que a regra deveria ser quebrada em componentes menores.
- Use ferramentas de análise estática (SonarQube, PMD, Checkstyle) e revise código antes de mesclar mudanças.

## Gestão de recursos e dependências

- Feche recursos externos (arquivos, conexões) com `try-with-resources`.
- Mantenha o add-on enxuto: evite dependências pesadas ou desnecessárias, o que aumenta o tamanho do pacote e a superfície de possíveis conflitos com bibliotecas nativas do Sankhya Om.
- Fixe versões específicas das dependências no `build.gradle` em vez de usar ranges, para builds reprodutíveis.
- Externalize configurações sensíveis a mudança (timeouts, flags de comportamento) como parâmetros do sistema, com um valor padrão sensato caso o parâmetro não esteja configurado.

```gradle
dependencies {
    implementation 'br.com.sankhya:jape:4.32'
    implementation 'com.google.code.gson:gson:2.8.9'
    // Evitar: frameworks completos e pesados para uma necessidade pontual
    // implementation 'org.springframework.boot:spring-boot-starter:2.7.0'
}
```

## Versionamento e deploy

- Adote versionamento semântico (`MAJOR.MINOR.PATCH`): incremente MAJOR em mudanças incompatíveis, MINOR em novas funcionalidades compatíveis e PATCH em correções.
- Versione também os scripts de banco de forma incremental (`V1__...xml`, `V2__...xml`), mantendo o dicionário de dados sincronizado com o código.
- Mantenha `appkey` e `context` estáveis durante todo o ciclo de vida do add-on — alterar o contexto sem necessidade é uma causa comum do erro "Já existe um add-on de mesmo contexto" na instalação.
- Documente cada versão publicada em um changelog, destacando mudanças que quebram compatibilidade e como migrar.
- Ao depreciar uma API, marque-a com `@Deprecated`, registre um aviso em log orientando a alternativa, e mantenha-a funcional por um período de transição antes de removê-la.

```xml
<addon>
  <appkey>com.minhaempresa.contratos</appkey>
  <context>ContratosAddon</context>
  <version>1.2.0</version>
</addon>
```

## Solução de problemas comuns

- **Erro de build ao resolver dependências do Nexus**: se o Gradle falhar ao resolver `https://nexus-repository.sankhya.com.br/repository/maven-releases/`, troque a URL do repositório no `build.gradle` para `https://artifacts-partners.sankhya.com.br/repository/maven-releases` e remova blocos `repositories` remanescentes do módulo `-model`.
- **Add-on não aparece no Sankhya Om após instalação**: confira se a `appKey` configurada no `build.gradle` está correta e revise os logs de inicialização do servidor em busca de falhas.
- **Deploy local falhando**: verifique se o WildFly está no ar, se `serverFolder` aponta para o diretório correto, e consulte `standalone/log/server.log` para detalhes do erro.

## Nota sobre `@BeforeLoadListener`

Além dos hooks descritos em `hooks-de-regras-de-negocio.md`, o SDK Sankhya (em acesso antecipado) oferece a anotação `@BeforeLoadListener`, que intercepta buscas (finders) de uma entidade do próprio add-on antes que a consulta chegue ao banco — útil para aplicar filtros de segurança ou ordenações padrão. Só pode ser usado em instâncias criadas pelo próprio add-on (nunca em entidades nativas), e apenas um listener é permitido por entidade. Como o método é chamado em toda busca da entidade, evite lógica pesada nele para não degradar a performance de telas e relatórios que dependem dessa instância.

## Checklist rápido de anti-padrões

Evite: variáveis de estado em `@Service`; prefixo `AD_` em tabelas/campos; capturar exceção e não fazer nada com ela; logar apenas `e.getMessage()` sem a exceção completa; concatenar objetos grandes em `logger.debug` sem checar `isDebugEnabled()`; consultas N+1 em laços; transações longas demais; dependências pesadas e não versionadas; alterar `appkey`/`context` de um add-on já publicado sem necessidade.