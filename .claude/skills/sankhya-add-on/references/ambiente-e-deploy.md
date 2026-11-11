# Ambiente e Deploy

## Pré-requisitos

Para desenvolver add-ons Sankhya de forma confortável, recomenda-se uma máquina com processador equivalente a Intel i5/Ryzen, 16 GB de RAM e SSD de pelo menos 120 GB (o SSD impacta bastante o tempo de build e inicialização). Do lado de software é necessário: JDK 8 (versões mais novas podem não ser compatíveis), a IDE IntelliJ IDEA, Docker (para rodar o banco de dados isolado) e uma conta na Área do Desenvolvedor Sankhya. O Gradle não precisa ser instalado à parte, pois já vem integrado ao IntelliJ e o projeto modelo inclui o Gradle Wrapper (`gradlew`).

## Passo a passo do ambiente local

O ponto de partida é o projeto modelo, obtido ao criar uma solução e um componente do tipo addon no Portal do Desenvolvedor; o template baixado já vem com exemplos de código prontos para abrir na IDE.

Em seguida, o banco de dados é provisionado via Docker (Oracle ou SQL Server). É importante criar um volume Docker antes de subir o container, para que os dados persistam entre reinicializações:

```shell
docker volume create skdev-oracle-volume
docker run -d --name skdev-oracle --shm-size=1g -p 1521:1521 -p 5500:5500 -v skdev-oracle-volume:/opt/oracle/oradata sankhyaimages/skdev-oracle:1.1.0
```

A primeira inicialização do container pode demorar entre 20 e 30 minutos; o progresso pode ser acompanhado com `docker logs -f <nome-do-container>`. As credenciais padrão de acesso são usuário `SANKHYA` e senha `developer` (porta 1521 para Oracle, banco `XE`; porta 1433 para SQL Server, banco `jiva`).

O servidor de aplicação usado é o Wildfly 23, iniciado a partir da pasta `bin` com o parâmetro `--debug`, que já habilita a porta de depuração remota (8787) sem precisar editar arquivos de configuração manualmente:

```shell
./standalone.sh --debug
```

Por fim, o WPM (acessível em `http://localhost:8080/wpm/`, senha inicial `admin`) é usado para conectar ao banco configurado no Docker e instalar a versão mais recente do Sankhya Om — esse é o passo que efetivamente prepara o ambiente para receber o add-on.

## Configuração do projeto (Gradle)

Dois arquivos concentram a configuração do projeto: `settings.gradle`, que define o nome raiz da solução (`rootProject.name`) e os módulos incluídos — tipicamente `model` (lógica de negócio/backend) e `vc` (componentes de tela) —, e o `build.gradle` raiz, que concentra várias configurações importantes:

- `group`: identificador de pacote no padrão de domínio reverso (ex.: `br.com.minhaempresa.addonexemplo`); alguns prefixos como `br`, `sankhya` e `com.sankhya` são reservados e bloqueados.
- Bloco `snkmodule`: informa o caminho do Wildfly (`serverFolder`) e a versão mínima da plataforma Sankhya suportada (`plataformaMinima`).
- Bloco `addon`: vincula o projeto à solução registrada, contendo `appKey` e `parceiroNome`.
- `buildscript.dependencies`: para a versão 2.0 do Add-on Studio é necessário declarar o plugin Gradle da Sankhya junto com os plugins do KSP e do Kotlin.

Uma boa prática recorrente na documentação é manter dados sensíveis (chave da aplicação, caminho do Wildfly, credenciais) fora do `build.gradle` versionado, colocando-os em um arquivo `.env` (adicionado ao `.gitignore`) e lendo-os via `System.getenv(...)`.

Para dependências de bibliotecas de terceiros, o projeto oferece duas abordagens com propósitos distintos: `implementation`, que apenas referencia uma biblioteca já presente no Sankhya Om sem empacotá-la no add-on, e `moduleLib`, que empacota a biblioteca dentro do próprio add-on — útil quando se precisa de uma versão diferente da nativa do ambiente.

## Testando localmente

Com o Wildfly rodando em modo debug, basta configurar uma "Remote JVM Debug" na IDE apontando para `localhost:8787` e então rodar o deploy local via Gradle:

```shell
./gradlew clean deployAddon
```

Esse comando compila, empacota e copia o add-on para a pasta `deployments` do Wildfly; o console do servidor é a primeira fonte para diagnosticar falhas de deploy.

## Publicando o add-on

Depois de validado localmente, o add-on é publicado na Área do Desenvolvedor com o comando `publishAddon`, que exige e-mail, senha do Sankhya ID e o caminho da chave privada de assinatura:

```shell
./gradlew clean publishAddon -Pemail="..." -Ppassword="..." -PprivateKey="/caminho/assinatura.key"
```

## Para cada novo deploy em produção 

É obrigatório alterar a versão no build.gradlew 

Em pipelines de CI/CD, essas credenciais devem ser tratadas como secrets, nunca hardcoded no repositório.

## Boas práticas

Sempre usar volumes Docker para persistir o banco de desenvolvimento; manter o ambiente (Wildfly/Sankhya Om) atualizado com as versões recomendadas; usar sempre o Gradle Wrapper para garantir consistência de versão entre a equipe; manter ambientes de desenvolvimento, homologação e produção separados; preferir `implementation` a `moduleLib` para manter o add-on enxuto; declarar dependências explicitamente em vez de depender de transitivas; automatizar `deployAddon`/`publishAddon` em CI/CD; e sempre validar exaustivamente com deploy local antes de publicar.

## Anti-padrões

Instalar o banco manualmente em vez de usar Docker (gera inconsistência entre ambientes); não verificar conflitos nas portas 8080, 8787, 1521 ou 1433 antes de subir o Wildfly; usar HD comum em vez de SSD; configurar debug manualmente em vez de usar o parâmetro `--debug`; usar nomes genéricos como `addon` para `rootProject.name` (risco de colisão); fazer hardcoding de caminhos absolutos e chaves/senhas no `build.gradle` ou em scripts de CI; abusar de `moduleLib`, gerando "fat jars" e possíveis conflitos de versão (jar hell); esquecer de definir `plataformaMinima`, o que pode permitir instalação em ambientes incompatíveis; e publicar uma versão sem antes testá-la localmente.