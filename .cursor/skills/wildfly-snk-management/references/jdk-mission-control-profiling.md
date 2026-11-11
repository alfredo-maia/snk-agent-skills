# Diagnóstico e Profiling com JDK Flight Recorder (JFR) & JDK Mission Control (JMC) no WildFly

O **JDK Flight Recorder (JFR)** é uma ferramenta nativa da JVM (com baixíssimo overhead, < 1%) para coleta continuada de eventos de performance, alocação de memória, concorrência de threads e I/O. O **JDK Mission Control (JMC)** é o cliente visual para abrir e analisar os arquivos de gravação (`.jfr`).

---

## 1. Parâmetros JVM para Habilitação no WildFly

A configuração dos parâmetros da JVM deve ser inserida no arquivo de inicialização do WildFly:
* **Linux/macOS:** `WILDFLY_HOME/bin/standalone.conf` (`JAVA_OPTS`)
* **Windows:** `WILDFLY_HOME\bin\standalone.conf.bat` (`JAVA_OPTS`)

### 1.1 Configuração Recomendada para Produção / Homologação (JDK 11+)

```bash
# Parâmetros recomendados para adicionar ao JAVA_OPTS
JAVA_OPTS="$JAVA_OPTS -XX:+UnlockDiagnosticVMOptions -XX:+DebugNonSafepoints"
```

> 📌 **Por que `-XX:+DebugNonSafepoints`?**  
> Por padrão, a JVM só amostraria pilhas de execução nos chamados *Safepoints*. Esse parâmetro força a amostragem em qualquer instrução, garantindo **stack traces ultra-precisos** no JMC sem distorções de código.

### 1.2 Gravação Automática no Boot da Aplicação (Startup Flight Recording)

Se desejar iniciar uma gravação assim que o servidor WildFly subir:

```bash
# Inicia a gravação no boot por 60 minutos e grava no arquivo wildfly-startup.jfr ao encerrar
JAVA_OPTS="$JAVA_OPTS -XX:StartFlightRecording=delay=30s,duration=60m,filename=/opt/wildfly/standalone/log/wildfly-startup.jfr,dumponexit=true"
```

### 1.3 Suporte ao JDK 8 (Versões Antigas)
Em JDKs 8 legados da Oracle, o JFR exige o desbloqueio explícito de recursos comerciais:
```bash
JAVA_OPTS="$JAVA_OPTS -XX:+UnlockCommercialFeatures -XX:+FlightRecorder"
```

---

## 2. Controle de Gravação em Runtime (Sem Reiniciar o WildFly)

Para investigar gargalos ou lentidões **com o servidor rodando em produção**, utilize o utilitário `jcmd` nativo da JDK (pasta `JDK_HOME/bin`).

### Passo 1: Localizar o PID do Processo WildFly
```bash
# Listar processos Java ativos
jcmd
# Ou via jps
jps -l
```
*(Exemplo de saída: `12345 org.jboss.as.standalone`)*

### Passo 2: Iniciar a Gravação de Diagnóstico (`JFR.start`)
```bash
# Iniciar gravação de 5 minutos (300s) usando as configurações detalhadas de perfil (profile)
jcmd 12345 JFR.start name="InvestigacaoLentidao" settings=profile duration=300s filename=/opt/wildfly/standalone/log/perf_profile.jfr
```

### Passo 3: Consultar o Status da Gravação (`JFR.check`)
```bash
jcmd 12345 JFR.check
```

### Passo 4: Extrair um Dump com a Gravação em Andamento (`JFR.dump`)
Se a gravação for longa e você quiser analisar o arquivo intermediário sem esperar terminar:
```bash
jcmd 12345 JFR.dump name="InvestigacaoLentidao" filename=/opt/wildfly/standalone/log/dump_parcial.jfr
```

### Passo 5: Encerrar a Gravação (`JFR.stop`)
```bash
jcmd 12345 JFR.stop name="InvestigacaoLentidao"
```

---

## 3. Conexão Remota JMX com JMC (Ao Vivo)

Para conectar o JDK Mission Control ao vivo a um WildFly remoto em homologação:

1. Adicione as propriedades JMX no `standalone.conf`:
   ```bash
   JAVA_OPTS="$JAVA_OPTS -Dcom.sun.management.jmxremote -Dcom.sun.management.jmxremote.port=9999 -Dcom.sun.management.jmxremote.authenticate=false -Dcom.sun.management.jmxremote.ssl=false"
   ```
2. No JMC, adicione uma **Custom JMX Connection** apontando para `HOST_DO_SERVIDOR:9999`.

---

## 4. Passo a Passo para Análise no JDK Mission Control (JMC)

1. **Baixar o JMC:** Utilize uma distribuição moderna open-source (Adoptium AdoptOpenJDK JMC ou Azul Zulu Mission Control).
2. **Abrir a Gravação:** Arraste o arquivo `.jfr` gerado para dentro da interface do JMC.
3. **Análise de Gargalos Principais:**
   * **Automated Analysis Results (Aba Geral):** Mostra alertas automáticos da JVM (ex.: alta contenção de travas, chamadas `System.gc()`, vazamentos potenciais).
   * **Java Application (Method Profiling / Hot Methods):** Identifica quais classes e métodos Java consumiram a maior porcentagem de tempo de CPU.
   * **Memory (GC / Object Statistics):** Examina a taxa de alocação por classe (`byte[]`, `String`, `DynamicVO`), identificando alocações excessivas e pausas de Garbage Collection.
   * **Threads (Lock Instances & Contention):** Analisa instâncias de bloqueios (`synchronized` ou `ReentrantLock`) onde threads ficaram no estado `BLOCKED` ou `WAITING`.

---

## 5. Módulo JFR para Add-ons ou Módulos Java (`jboss-deployment-structure.xml`)

Se o seu código Java dentro de um módulo ou add-on for utilizar a API de eventos customizados do JFR (`jdk.jfr.Event`), adicione o módulo correspondente no `META-INF/jboss-deployment-structure.xml`:

```xml
<jboss-deployment-structure>
    <deployment>
        <dependencies>
            <module name="jdk.jfr" export="TRUE" optional="true" />
        </dependencies>
    </deployment>
</jboss-deployment-structure>
```
