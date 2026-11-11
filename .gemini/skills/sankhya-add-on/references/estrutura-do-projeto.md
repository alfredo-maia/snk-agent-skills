# Estrutura do Projeto

## Diretórios principais

Um projeto gerado pelo Add-on Studio segue um layout padrão que separa claramente dados/metadados, scripts de banco, back-end e front-end:

```
meu-addon/
├── datadictionary/
├── dbscripts/
├── model/
│   └── src/
└── vc/
    └── src/
```

- **`datadictionary/`** — contém o `metadados.xml`, arquivo central onde são declaradas as entidades (Jape), a estrutura física das tabelas/campos, os menus e telas que o add-on adiciona ao Sankhya Om, além de parâmetros customizados.
- **`dbscripts/`** — scripts de banco de dados (views, triggers, migrações de dados) que não são cobertos pelo `metadados.xml`, executados durante instalação/atualização do add-on. São versionados sequencialmente (`V1.xml`, `V2.xml`, ...) e, uma vez aplicados em um ambiente, não devem mais ser alterados — qualquer mudança nova exige um arquivo de versão seguinte.
- **`model/`** — módulo Gradle do back-end; todo o código Java fica em `model/src/main/java/`, organizado em pacotes que seguem o `group` definido no `build.gradle`. É aqui que residem services, componentes de negócio, repositórios, entidades (`@JapeEntity`), regras de negócio (`@BusinessRule`), listeners, callbacks e botões de ação.
- **`vc/`** — módulo Gradle do front-end; os arquivos de tela (HTML5, JS, CSS e recursos estáticos) ficam em `vc/src/webapp/html5/`, com liberdade para organizar subpastas conforme a necessidade do projeto.

## Arquitetura de código: como organizar o `model/`

A documentação recomenda escolher a arquitetura conforme o porte do add-on, com duas abordagens principais.

### Add-ons pequenos/médios: organização por funcionalidade

Para a maioria dos casos, prioriza-se produtividade: as classes são agrupadas por funcionalidade de negócio (ex.: `faturamento/`, `estoque/`), em vez de por tipo técnico. Cada pacote de funcionalidade concentra seu próprio service, repository, entidade e DTO. As diretrizes centrais aqui são aproveitar ao máximo os recursos do SDK Sankhya (`@Service`, `@Repository`, `@JapeEntity`, injeção via `@Inject`) para reduzir código repetitivo, manter a lógica simples diretamente no `@Service` quando não há complexidade que justifique uma camada de negócio separada, usar DTOs como contrato de entrada (podendo retornar a própria entidade em respostas simples, com consciência do acoplamento gerado) e manter tudo relacionado a uma mesma funcionalidade dentro do mesmo pacote.

### Add-ons grandes/complexos: organização por camada

Para add-ons que funcionam como sistemas completos dentro do Sankhya, com múltiplas integrações, a recomendação é uma arquitetura em camadas inspirada em Clean Architecture, separando estritamente responsabilidades: uma camada `api`/`controller` (classes `@Service` que apenas orquestram a requisição, sem regra de negócio), uma camada `business`/`service` (componentes `@Component` com a lógica principal), uma camada `domain` (entidades `@JapeEntity` e interfaces de repositório, sem depender de nenhuma outra camada) e uma camada `dto` (contratos de entrada/saída da API). Os princípios-chave dessa abordagem são a inversão de dependência (a camada de negócio depende de interfaces de repositório, não de implementações concretas, que são injetadas em tempo de execução), programar contra interfaces (definir uma interface de serviço e sua implementação, facilitando testes e substituições) e nunca expor entidades diretamente na API — sempre mediar a comunicação externa por DTOs.

## Boas práticas

Escolher a arquitetura conforme a complexidade real do add-on (não usar uma estrutura em camadas robusta para um add-on trivial, nem deixar um add-on complexo crescer sem nenhuma separação de responsabilidades); manter scripts em `dbscripts/` imutáveis após aplicados; manter a estrutura de pacotes alinhada ao `group` do `build.gradle`; e usar DTOs para desacoplar o modelo de domínio da camada de exposição em projetos maiores.