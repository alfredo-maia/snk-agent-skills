---
name: wildfly-snk-management
description: Especialista em Servidor de Aplicação WildFly no ecossistema Sankhya. Cobre gerenciamento de deployment markers (.dodeploy, .deployed, .failed), orquestração de dependências entre EARs (jboss-all.xml), controle de módulos (jboss-deployment-structure.xml) e guias de troubleshooting de logs (Klogg, server.log, JMC, JFR). Use esta skill sempre que o usuário relatar que um deploy não sobe, que a aplicação Sankhya não inicializa, que há erro no WildFly/server.log, ou que precisa investigar performance/memory leak com JFR/JMC — mesmo sem mencionar "WildFly" explicitamente.
---

# 🛠️ Skill: `wildfly-snk-management`

## 🎯 Objetivo
Atuar como um **Especialista em Servidor de Aplicação WildFly para o ecossistema Sankhya**, auxiliando no diagnóstico de deploys, gerenciamento de ciclo de vida de artefatos (`.ear`, `.war`, `.jar`), resolução de falhas de inicialização, estruturação de dependências de módulos, profiling com **JDK Mission Control (JMC)** e execução de técnicas avançadas de **Troubleshooting**.

---

## Quando usar

Acione esta skill quando o pedido envolver: deploy que falhou ou não sobe, marcadores de deploy (`.dodeploy`, `.failed`, `.deployed`), ordem de inicialização entre EARs, resolução de dependências de módulo, ou troubleshooting de logs/performance (Klogg, JMC, JFR) no WildFly do Sankhya.

## 📚 Referências de Apoio Detalhadas
* `references/troubleshooting.md` — Guia completo de **Técnicas de Troubleshooting**, 9 etapas de investigação, diagnóstico de falhas em arquivos `.failed`, comandos de tail de log (PowerShell/Linux) e configuração de colorização visual de logs com a ferramenta **Klogg**.
* `references/jdk-mission-control-profiling.md` — Passo a passo completo de **Profiling e Diagnóstico com JDK Flight Recorder (JFR) & JDK Mission Control (JMC)** no WildFly: parâmetros JVM (`-XX:+DebugNonSafepoints`), comandos de runtime via `jcmd` (`JFR.start`, `JFR.dump`, `JFR.stop`), análise visual no JMC e exportação de eventos.

---

## 📁 1. Ciclo de Vida e Marcadores de Deploy (Deployment Markers)

Os artefatos implantados na pasta `standalone/deployments/` usam arquivos marcadores para controle de status e fluxo pelo WildFly.

### Localização Padrão
```text
WILDFLY_HOME/
└── standalone/
    └── deployments/
        ├── sankhya.ear
        ├── sankhya.ear.deployed       ← Marcador de sucesso
        ├── sankhya.ear.failed         ← Marcador de erro
        ├── sankhya.ear.isdeploying    ← Deploy em andamento
        ├── sankhya.ear.isundeploying  ← Undeploy em andamento
        └── sankhya.ear.undeployed     ← Undeploy concluído
```

### ✍️ Marcadores de Entrada (Criados pelo Usuário)

| Marcador | Ação Disparada |
| :--- | :--- |
| `*.dodeploy` | Força o deploy ou re-deploy imediato do artefato |
| `*.skipdeploy` | Impede o deploy automático (o WildFly ignora o artefato) |

**Exemplo de uso via CLI:**

* **Linux / macOS:**
  ```bash
  touch /opt/wildfly/standalone/deployments/sankhya.ear.dodeploy
  ```

* **Windows (PowerShell):**
  ```powershell
  New-Item -ItemType File -Path "C:\wildfly\standalone\deployments\sankhya.ear.dodeploy"
  ```

* **Windows (CMD):**
  ```cmd
  type nul > C:\wildfly\standalone\deployments\sankhya.ear.dodeploy
  ```

### 🤖 Marcadores de Saída e Status (Gerenciados pelo WildFly)

| Marcador | Significado |
| :--- | :--- |
| `*.deployed` | ✅ Deploy concluído e aplicação ativa |
| `*.failed` | ❌ Falha no deploy (o arquivo armazena o stack trace da falha) |
| `*.isdeploying` | 🔄 Processo de deploy em andamento |
| `*.isundeploying` | 🔄 Processo de undeploy em andamento |
| `*.undeployed` | ✅ Undeploy finalizado com sucesso |
| `*.pending` | ⏳ Aguardando cópia ou estabilização do arquivo |

> ⚠️ **Atenção:** Nunca crie manualmente os marcadores `isdeploying`, `isundeploying` ou `pending`. Eles são estritamente gerenciados pelo próprio WildFly.

---

## 🔗 2. Dependência Ordem/Orquestração entre EARs (`jboss-all.xml`)

Para garantir a ordem correta de inicialização entre pacotes EAR (por exemplo, garantir que o `sankhyaw.ear` suba antes do artefato dependente), declare as dependências no arquivo `META-INF/jboss-all.xml` do EAR dependente:

```xml
<jboss xmlns="urn:jboss:1.0">
    <jboss-deployment-dependencies xmlns="urn:jboss:deployment-dependencies:1.0">
        <dependency name="sankhyaw.ear" />
    </jboss-deployment-dependencies>
</jboss>
```

**Comportamento:** O WildFly aguardará a conclusão do deploy do `sankhyaw.ear` antes de iniciar o pacote atual. Se o `sankhyaw.ear` for re-deployado, os EARs dependentes serão automaticamente reiniciados.

---

## 🔗 3. Importação de Módulos (`jboss-deployment-structure.xml`)

Para compartilhar bibliotecas e classes de outros deployments (ex: módulo Apache POI ou JDK JFR) via JBoss Modules, configure o arquivo `META-INF/jboss-deployment-structure.xml`:

```xml
<jboss-deployment-structure>
    <deployment>
        <dependencies>
            <module name="deployment.poi" export="TRUE" optional="true" services="import" />
            <module name="jdk.jfr" export="TRUE" optional="true" />
        </dependencies>
    </deployment>
</jboss-deployment-structure>
```

---

## 📋 Checklist de Troubleshooting Rápido

* **Aplicação não inicializa após alteração?**  
  Verifique se existe um arquivo `.failed` na pasta `deployments/` e inspecione seu conteúdo.
* **Conflito de dependência ou biblioteca não encontrada?**  
  Confirme se o módulo importado no `jboss-deployment-structure.xml` está com `optional="true"`.
* **Investigação de Performance / Memory Leak?**  
  Consulte a referência `references/jdk-mission-control-profiling.md` para comandos de runtime do JFR via `jcmd` e análise no JMC.
