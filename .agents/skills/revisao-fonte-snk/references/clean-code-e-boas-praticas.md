# Clean Code & Avaliação Preguiçosa no Ecossistema Sankhya

Este guia estabelece as diretrizes completas de **Clean Code** e **Avaliação Preguiçosa (*Lazy Evaluation*)** extraídas do [Sankhya Learn](https://sankhya-learn.sankhya.com.br/docs/), servindo como referência mandatória para revisões de código fonte.

---

## 1. Padrão de Retorno Antecipado (*Return Early Pattern*)

O **Padrão de Retorno Antecipado** reduz a complexidade ciclomática de métodos, eliminando aninhamentos profundos de `if/else` e estruturas condicionais conhecidas como "pirâmides da morte".

### 💡 Conceito
Trate todas as validações, pré-condições e casos de erro (**Guard Clauses**) logo no início do método, realizando o `return` ou lançando exceções imediatamente.

### ❌ Antes (Sem Retorno Antecipado - Difícil leitura e manutenção)
```java
public void processarLibertacaoCredito(BigDecimal nuNota, BigDecimal codParc) {
    if (nuNota != null) {
        if (codParc != null) {
            ParceiroDTO parceiro = buscarParceiro(codParc);
            if (parceiro != null) {
                if (parceiro.isAtivo()) {
                    if (parceiro.getLimiteCredito().compareTo(BigDecimal.ZERO) > 0) {
                        // Lógica principal profunda
                        executarLiberacao(nuNota, parceiro);
                    } else {
                        throw new Exception("Parceiro sem limite de crédito");
                    }
                } else {
                    throw new Exception("Parceiro inativo");
                }
            }
        }
    }
}
```

### ✅ Depois (Com Retorno Antecipado - Limpo, seguro e direto)
```java
public void processarLibertacaoCredito(BigDecimal nuNota, BigDecimal codParc) throws Exception {
    // Guard Clauses no topo do método
    if (nuNota == null || codParc == null) return;
    
    ParceiroDTO parceiro = buscarParceiro(codParc);
    if (parceiro == null) throw new Exception("Parceiro não encontrado");
    if (!parceiro.isAtivo()) throw new Exception("Parceiro inativo");
    if (parceiro.getLimiteCredito().compareTo(BigDecimal.ZERO) <= 0) {
        throw new Exception("Parceiro sem limite de crédito");
    }

    // Lógica principal em nível 0 de indentação
    executarLiberacao(nuNota, parceiro);
}
```

---

## 2. Avaliação Preguiçosa (*Lazy Evaluation*)

A **Avaliação Preguiçosa** adia a execução de operações pesadas até que o seu resultado seja estritamente necessário pelo fluxo do programa, economizando CPU, memória e I/O de banco de dados.

### 💡 Aplicações no Sankhya Om

#### A) Logging Lazy com Lambdas (`SankhyaLogger`)
Evita concatenar Strings pesadas ou consultar métodos auxiliares quando o nível de log estiver desativado.

* ❌ **Avaliação Ansiosa (*Eager*) — RUIM:**
  ```java
  // montarHistoricoCompleto() é executado MESMO que DEBUG esteja desativado!
  LOGGER.debug("Processando parceiro: " + parceiro.getNomParc() + " -> " + montarHistoricoCompleto(parceiro));
  ```

* ✅ **Avaliação Preguiçosa (*Lazy*) — RECOMENDADO:**
  ```java
  // A lambda só é invocada se o nível DEBUG estiver ativado na JVM/Parâmetro
  LOGGER.debug(() -> "Processando parceiro: " + parceiro.getNomParc() + " -> " + montarHistoricoCompleto(parceiro));
  ```

#### B) Carregamento Sob Demanda (*Lazy Initialization*)
Adia a consulta ao banco ou cálculo complexo para o momento do primeiro acesso.

```java
public class CacheConfiguracaoEmpresa {
    private Map<String, Object> parametrosLocais;

    public Map<String, Object> getParametrosLocais(BigDecimal codEmp) {
        if (this.parametrosLocais == null) {
            // Consulta custosa feita apenas no primeiro acesso (Lazy)
            this.parametrosLocais = carregarParametrosDoBanco(codEmp);
        }
        return this.parametrosLocais;
    }
}
```

---

## 3. Clean Code para Métodos

1. **Responsabilidade Única (SRP):** Um método deve fazer apenas uma coisa, fazê-la bem e fazê-la somente.
2. **Tamanho Reduzido:** Métodos devem ter idealmente menos de 30 linhas. Se exceder, extraia sub-métodos privados expressivos.
3. **Quantidade de Parâmetros:**
   * **Ideal:** 0 a 2 parâmetros.
   * **Máximo:** 3 parâmetros.
   * **Acima de 3:** Agrupe em um DTO (Data Transfer Object) ou utilize o padrão `@Builder` do Lombok.
4. **Sem Efeitos Colaterais Ocultos:** Um método de consulta (`get...` / `find...`) não deve alterar o estado do banco de dados ou da entidade.

---

## 4. Clean Code para Variáveis

1. **Nomes Intencionais e Reveladores de Propósito:**
   * ❌ Proibido: `data`, `info`, `temp`, `aux`, `x`, `arr`.
   * ✅ Correto: `dtFaturamento`, `limiteCreditoDisponivel`, `itensNotaPendente`.
2. **Variáveis Booleans Afirmativas:**
   * ❌ Evite negação dupla: `boolean isNaoInativo = true;`
   * ✅ Use nomes afirmativos: `boolean isAtivo = true;`
3. **Escopo Mínimo:** Declare variáveis o mais próximo possível do seu local de primeiro uso.
4. **Constantes Descritivas (`SNAKE_CASE`):**
   * ❌ Proibido Magic Numbers: `if (status.equals("A"))`
   * ✅ Usar constante/Enum: `public static final String STATUS_APROVADO = "A";`

---

## 5. Uso Obrigatório de Utilitários Internos (`SankhyaUtil`)

Antes de escrever qualquer lógica de manipulação de Strings, Datas, Maps ou XMLs, é **obrigatório** verificar se já existe um utilitário nativo no pacote `com.sankhya.util` ou `br.com.sankhya.util`:

* **`StringUtils`**: `isEmpty()`, `replace()`, `padWithZeros()`.
* **`MapUtils`**: `getMapValueAsBigDecimal()`, `getMapValueAsString()`, `getMapValueAsTimestamp()`.
* **`TimeUtils`**: `buildData()`, `diffDays()`, `getPrimeiroDiaMes()`.
* **`BigDecimalUtil`**: `getValueOrZero()`, `isZero()`, `isGreater()`.
* **`XMLUtils`**: Parse e navegação segura em documentos XML.
