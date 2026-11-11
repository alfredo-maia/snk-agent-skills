# Lombok no Ecossistema Sankhya (`org.projectlombok:lombok`)

O **Lombok** é utilizado nos projetos Java do Sankhya Om para eliminar código boilerplate (getters, setters, construtores, builders, locks e gerenciamento de recursos), mantendo o código-fonte limpo, conciso e legível.

---

## 1. Configuração do Projeto (`build.gradle`)

```groovy
dependencies {
    compileOnly 'org.projectlombok:lombok:1.18.24'
    annotationProcessor 'org.projectlombok:lombok:1.18.24'
}
```

> 💡 **Nota IDE:** Certifique-se de habilitar o **Annotation Processing** nas configurações da sua IDE (IntelliJ: *Settings -> Build, Execution, Deployment -> Compiler -> Annotation Processors*).

---

## 2. Anotações Fundamentais

### 2.1 `@Data` e `@Getter` / `@Setter`
* **`@Data`**: Agrupa `@Getter`, `@Setter`, `@ToString`, `@EqualsAndHashCode` e `@RequiredArgsConstructor` em uma única anotação de classe.
* **`@Getter` / `@Setter`**: Podem ser aplicados em nível de classe ou em atributos individuais para controle de visibilidade.

```java
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ParceiroDTO {
    private BigDecimal codParc;
    private String nomParc;
    private String email;
}
```

---

### 2.2 `@Builder` e `@Builder.Default`
Permite a construção fluente de objetos imutáveis ou complexos. O uso de `@Builder.Default` é obrigatório para preservar valores padrão inicializados nos atributos da classe.

```java
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class ConfigFaturamento {

    private BigDecimal codEmp;

    @Builder.Default
    private boolean enviarEmail = true; // Valor padrão mantido pelo Builder

    @Builder.Default
    private String statusInicial = "PENDENTE";
}

// Uso do Builder:
ConfigFaturamento config = ConfigFaturamento.builder()
    .codEmp(BigDecimal.ONE)
    .build(); // enviarEmail será true, statusInicial será "PENDENTE"
```

---

## 3. Anotações Avançadas e Casos de Uso no Backend Sankhya

### 3.1 `@Cleanup` (Fechamento Automático de Recursos)
Garante o fechamento de recursos que implementam `AutoCloseable` ou `Closeable` (streams, leitores de arquivos, conexões) ao sair do escopo, eliminando blocos `finally` extensos.

```java
import lombok.Cleanup;
import java.io.BufferedReader;
import java.io.FileReader;

public class ImportadorArquivoService {

    public void lerArquivo(String caminho) throws Exception {
        @Cleanup BufferedReader reader = new BufferedReader(new FileReader(caminho));
        String linha;
        while ((linha = reader.readLine()) != null) {
            processarLinha(linha);
        }
        // reader.close() é chamado automaticamente ao sair do escopo!
    }
}
```

---

### 3.2 `@Synchronized` (Sincronização Thread-Safe Segura)
Substitui o bloco nativo `synchronized(this)` por uma trava privada (`$LOCK`) gerada pelo Lombok. Evita **deadlocks** e vazamento do objeto de sincronização para código externo.

```java
import lombok.Synchronized;

public class CacheSequencialService {

    private int contador = 0;

    @Synchronized // Garante thread-safety seguro com lock privado
    public void incrementar() {
        this.contador++;
    }

    @Synchronized
    public int getContador() {
        return this.contador;
    }
}
```

---

### 3.3 `@SneakyThrows` (Lançamento de Checked Exceptions)
Permite lançar exceções checadas (`IOException`, `SQLException`) sem a necessidade de declará-las na assinatura do método ou envolvê-las em `try-catch` genéricos.

```java
import lombok.SneakyThrows;

public class ScriptRunnerService {

    @SneakyThrows // Lança SQLException/IOException sem poluir a assinatura do método
    public void executarScript(String caminho) {
        // Operações que lançam exceção checada
    }
}
```

> ⚠️ **Atenção:** Use `@SneakyThrows` com moderação e apenas em métodos internos/helpers onde o tratamento de exceção seja tratado em nível superior.

---

### 3.4 `@Delegate` (Composição de Objetos sem Boilerplate)
Delega chamadas de métodos para um objeto interno automaticamente, facilitando o uso de composição em vez de herança.

```java
import lombok.Data;
import lombok.experimental.Delegate;

@Data
class Endereco {
    private String logradouro;
    private String cidade;

    public void exibirEndereco() {
        System.out.println(logradouro + " - " + cidade);
    }
}

@Data
public class Cliente {

    private String nome;

    @Delegate // Expõe os métodos de Endereco diretamente em Cliente!
    private Endereco endereco = new Endereco();
}
```

---

## 🛡️ Boas Práticas (Sankhya Learn)

1. **Evite `@Data` em Entidades JPA/JAPE complexas**: Em entidades de persistência com relacionamentos bidirecionais ou muitos campos, prefira `@Getter` e `@Setter` explícitos para evitar loops infinitos em `hashCode()` e `equals()`.
2. **Combine `@NoArgsConstructor` com `@AllArgsConstructor` ao usar `@Builder`**: Se criar construtores manuais ou usar anotações de construtor em classes anotadas com `@Builder`, certifique-se de manter o construtor sem argumentos se o framework de serialização (Jackson/JSON) exigir.
3. **Use `@Builder.Default` para inicialização de coleções ou flags**: Sem `@Builder.Default`, atribuições diretas de campo como `private List<String> itens = new ArrayList<>()` serão ignoradas e ficarão como `null` ao usar o Builder.
