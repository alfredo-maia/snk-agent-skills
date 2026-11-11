# Migração de Add-ons Legados (DWF) para o Add-on Studio

## Visão geral

Extensões construídas com o DWF (Development Wizard Framework), o modelo legado de customização do Sankhya, dependem de backups de banco de dados e de um ambiente compatível com ferramentas antigas para serem mantidas. O Add-on Studio elimina essa dependência: o dicionário de dados e o código-fonte legados podem ser importados e convertidos para a estrutura moderna (Gradle + SDK), permitindo que a extensão evolua com o mesmo ciclo de vida de um add-on novo. Use este documento quando a tarefa for **migrar**, e não criar do zero — para criação de um projeto novo, veja `ambiente-e-deploy.md` e `estrutura-do-projeto.md`.

## Pré-requisitos

Antes de iniciar, reúna:

- Backup do dicionário de dados legado (arquivo `metadata.xml`, normalmente localizado em `meu-projeto.war/WEB-INF/dictionary/`).
- Scripts de banco de dados legados `mssqlserver.sql` e `oracle.sql` (em `meu-projeto.war/WEB-INF/script/`).
- Código-fonte completo do add-on legado (classes Java e recursos estáticos).
- Um projeto template do Add-on Studio já configurado, seguindo o mesmo processo descrito em `ambiente-e-deploy.md` (criação da solução/componente na Área do Desenvolvedor, download do template, ajuste de `build.gradle`/`settings.gradle`).

## Etapas do processo

A migração segue três grandes etapas: configurar o projeto template, importar e converter o dicionário de dados, e por fim migrar o código-fonte Java.

### 1. Configurar o projeto template

Se ainda não existe uma solução cadastrada, crie-a na Área do Desenvolvedor Sankhya, gere um componente do tipo add-on, baixe o template do projeto e configure-o normalmente (mesmo fluxo de um projeto novo). Se já existe uma solução para a extensão legada, apenas baixe e configure o template apontando para essa solução existente.

A estrutura resultante antes da importação é a mesma de qualquer projeto do Add-on Studio, com as pastas `datadictionary/` e `dbscripts/` ainda vazias — elas serão preenchidas automaticamente na etapa seguinte:

```
meu-addon-migrado/
├── build.gradle
├── settings.gradle
├── gradle.properties
├── datadictionary/        # será preenchido pela importação
├── dbscripts/             # será preenchido pela importação
├── model/
│   └── src/main/java/     # destino do código Java migrado
└── vc/
    └── src/webapp/html5/  # destino de HTML/CSS/JS migrados
```

### 2. Importar e converter o dicionário de dados

Organize os arquivos legados em um diretório temporário, separando o metadado XML dos scripts SQL:

```
/meu-backup-dwf/
├── metadata.xml
└── scripts/
    ├── mssqlserver.sql
    └── oracle.sql
```

A partir da raiz do projeto template, execute a task Gradle de importação, apontando para os caminhos reais desses arquivos:

```bash
./gradlew importAndConvertDD -PlocationMetadata=/meu-backup-dwf/metadata.xml -PlocationScripts=/meu-backup-dwf/scripts/
```

O parâmetro `locationMetadata` deve apontar diretamente para o arquivo `.xml`, e `locationScripts` para o diretório que contém os dois scripts SQL nomeados exatamente como `mssqlserver.sql` e `oracle.sql` — nomes diferentes fazem a importação falhar.

Ao concluir, o comando distribui o resultado em dois lugares: `datadictionary/`, com os metadados reorganizados por contexto (um XML para menus, outro para tabelas customizadas, outro para extensões de tabelas nativas), e `dbscripts/`, com os scripts convertidos em migrações versionadas incrementais (`V1.xml`, `V2.xml` etc.), no mesmo espírito descrito em `estrutura-do-projeto.md`.

```
datadictionary/
├── MEUMENU.xml
├── MINHATABELA.xml
└── NATIVE_TABLES.xml
```

Um ponto que exige revisão manual obrigatória: confirme que cada tabela convertida ficou com a primary key corretamente definida. A conversão automática nem sempre preserva esse dado, e uma tabela sem chave primária quebra funcionalidades associadas a ela (grids, buscas, vínculos).

```xml
<table name="MINHATABELA">
  <primaryKey>
    <field name="CODIGO"/>
  </primaryKey>
  <!-- demais campos -->
</table>
```

### 3. Migrar o código-fonte

Com o dicionário já convertido, copie a estrutura de pacotes Java do projeto legado para `model/src/main/java/` do novo projeto, respeitando o `group` definido no `build.gradle` raiz (ex.: `br.com.empresa.addon`). Copie também eventuais arquivos de `resources`. Esse é o melhor momento para adequar o código às práticas do SDK novo — trocar acesso direto a entidades por DTOs, isolar regras de negócio em `@Service`/`@Controller`, e remover dependências de APIs que só existiam no modelo DWF.

## Problemas comuns na importação

| Erro | Causa provável | Como resolver |
|---|---|---|
| Falha relacionada a chave primária | Tabela convertida sem `<primaryKey>` | Editar o XML gerado em `datadictionary/` e declarar a chave manualmente |
| "Arquivo fornecido não contém metadados válidos" | O XML apontado não tem a estrutura esperada de dicionário de dados | Confirmar que o arquivo é de fato o `metadata.xml` exportado do projeto legado |
| "Arquivo fornecido não existe no caminho especificado" | Caminho de `locationMetadata` incorreto | Revisar o caminho absoluto/relativo informado |
| "Pasta fornecida não existe no caminho especificado" | Diretório de `locationScripts` incorreto ou vazio | Garantir que a pasta contém `mssqlserver.sql` e `oracle.sql` |

## Boas práticas específicas de migração

- Mantenha um backup do código e do dicionário legados antes de iniciar — a conversão é local e não afeta o ambiente de origem, mas facilita comparações posteriores.
- Migre por partes: priorize funcionalidades críticas e valide cada uma isoladamente, em vez de migrar o add-on inteiro de uma vez e testar tudo junto no final.
- Aproveite a migração como oportunidade de modernizar a arquitetura: introduza DTOs nas entradas/saídas de serviço em vez de expor entidades diretamente, e adote os hooks descritos em `hooks-de-regras-de-negocio.md` no lugar de mecanismos equivalentes do DWF.
- Coloque o projeto sob controle de versão (Git) desde o primeiro commit pós-importação, antes de começar a portar código.
- Não introduza o prefixo `AD_` em tabelas customizadas durante a conversão — ele continua reservado ao uso interno do Sankhya, mesmo em projetos migrados (ver `boas-praticas-e-anti-padroes.md`).
- Reserve tempo para testar manualmente as funcionalidades críticas em ambiente de homologação antes de publicar a versão migrada, já que XMLs gerados automaticamente podem exigir ajustes finos (chaves primárias, tipos de campo, índices).