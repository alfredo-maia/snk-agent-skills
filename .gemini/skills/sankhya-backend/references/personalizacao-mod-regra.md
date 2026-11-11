# Personalização — Módulo Java para Regras da Central (Barramento de Regras)

O **Barramento de Regras** da Central de Compras/Vendas (`br.com.sankhya.modelcore.comercial.Regra`) permite adicionar validações e automações de negócio personalizadas durante os processos de criação (`beforeInsert`/`afterInsert`), edição (`beforeUpdate`/`afterUpdate`) ou exclusão (`beforeDelete`/`afterDelete`) de documentos no Sankhya Om (como `CabecalhoNota`, `ItemNota`, `Financeiro`).

## 1. Levantamento verificado no fonte desta base de código

> **Nota de proveniência:** as seções abaixo (2 em diante) descrevem uma API (`RegraDescriptor`, registro via `ObjectRegistry`, sistema de prioridade numérico) que, segundo indicação do usuário, é de uma **especificação mais atualizada/à frente** — mantidas como estão, sem exclusão. Esta seção 1 é o estudo feito diretamente sobre o fonte desta base de código (`Regra.java`, `ContextoRegra.java`, `BarramentoRegra.java`, lidos por inteiro, mais dezenas de pontos de chamada real de `BarramentoRegra.build(...)`), documentando o que **hoje** existe e pode ser usado imediatamente neste código-base.

### Interface `Regra` — confirmada, igual à documentada abaixo
```java
public interface Regra extends Serializable {
    void beforeInsert(ContextoRegra ctx) throws Exception;
    void beforeUpdate(ContextoRegra ctx) throws Exception;
    void beforeDelete(ContextoRegra ctx) throws Exception;
    void afterInsert(ContextoRegra ctx) throws Exception;
    void afterUpdate(ContextoRegra ctx) throws Exception;
    void afterDelete(ContextoRegra ctx) throws Exception;
}
```

### `ContextoRegra` Básico — API diferente da documentada abaixo
```java
public class ContextoRegra {
    public BarramentoRegra getBarramentoRegra();          // não "getBarramento()"
    public int getEventType();                             // PersistenceEvent.BEFORE_INSERT/AFTER_UPDATE/etc.
    public PrePersistEntityState getPrePersistEntityState(); // não "getEntityState()"
    public boolean isCancelar();
    public void setCancelar(boolean cancelar);              // setar true aborta a operação (equivalente a "cancelar")
}
```
Não existem `ctx.getEntityState().getValueWrapper(...)`, `.asBigDecimal()`, `.isFieldChanged(...)`, `ctx.getBarramento()` nem `ctx.getAuthInfo()` diretos — o acesso real ao VO é via `ctx.getPrePersistEntityState()` (`br.com.sankhya.jape.vo.PrePersistEntityState` — mesma classe usada pelos Entity Listeners do Jape, ver `jape-conceitos.md`), e o usuário autenticado é via `ctx.getBarramentoRegra().getAuthInfo()`.

### `BarramentoRegra`  — sem sistema de prioridade

Não existe `getPriority()`/faixa numérica em lugar nenhum. A estrutura de metadado (`BarramentoRegra.RegraMetaData`) só guarda `className` + o conjunto de entidades — sem campo de ordenação. A ordem de execução é fixa em duas fases, sem prioridade configurável:

1. **Regras "de sessão"** (`JapeSession.getProperty("REGRA_SESSAO_" + entityName)`) seguidas das **regras de módulo** (parâmetro `MODREGCENTRAL`) — combinadas numa única coleção e executadas **primeiro**, na ordem de inserção.
2. **Regras nativas do XML** (`regrasMetadados`, carregadas por `BarramentoRegra.build(...)`) — executadas **depois**, na ordem em que aparecem no XML.

Se qualquer regra chamar `ctx.setCancelar(true)`, a cadeia inteira (das duas fases) para imediatamente.

### A via  de customização: parâmetro `MODREGCENTRAL`

Confirmado em `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/parameters/mge-core.xml` — o parâmetro tem nome interno `com.modulo.java.regras.central` e código de tela `MODREGCENTRAL` (a doc abaixo já cita esse código corretamente). O **formato do valor**, confirmado em `BarramentoRegra.getRegrasSessao()`, é:

```
codigoModulo@nomeClasse;codigoModulo@nomeClasse;...
```

Cada entrada é carregada dinamicamente via `CustomModuleLoader.getClass(EntityFacadeFactory.getDWFFacade(), codigoModulo, nomeClasse).newInstance()` — o mesmo mecanismo de carregamento por Módulo Java usado por Rotina Java (`personalizacao-botao-acao.md`) e Ações Agendadas. **Essa é a via real e suportada para adicionar uma regra customizada sem mexer em nenhum XML do core.**

### `regrasCAC.xml` (e afins) são recursos internos do core, não um ponto de customização

`BarramentoRegra.build(Class<?> clazz, String resourceName, AuthenticationInfo auth)` carrega um XML **do classpath da própria classe informada** — confirmado em dezenas de chamadas reais como `BarramentoRegra.build(CACHelper.class, "regrasCAC.xml", auth)`, `BarramentoRegra.build(CentralFaturamento.class, "regrasConfirmacaoSilenciosa.xml", auth)`, `BarramentoRegra.build(ValidadoesBasicasItemPedidoVR.class, "regrasCVR.xml", auth)`, etc. Esses arquivos (`regrasCAC.xml`, `regrasConfirmacaoCAC.xml`, `regrasConfirmacaoSilenciosa.xml`, `regrasCVR.xml`, `regrasAprovarCAC.xml`) são **bundlados dentro do JAR do próprio módulo nativo do Sankhya** (`MGE-Modelcore`, `MGECom-Model` etc.) — não são arquivos que um projeto de customização cria ou edita. Usar `regrasCAC.xml` como exemplo de "onde registrar minha regra" (como a seção 2.2 abaixo sugere) é enganoso neste fonte — a via real de customização é exclusivamente o parâmetro `MODREGCENTRAL` (ou a injeção programática por sessão, abaixo).

### Via adicional real, não documentada abaixo: regras "de sessão"

```java
Collection<Regra> minhasRegras = Arrays.asList(new MinhaRegraTemporaria());
JapeSession.putProperty("REGRA_SESSAO_CabecalhoNota", minhasRegras);
```
Injeta regras válidas **só para a sessão Jape corrente** (não persiste, não precisa de Módulo Java nem parâmetro) — útil para regras condicionais aplicadas programaticamente por um trecho de código específico (ex.: um helper que quer forçar uma validação extra só durante uma operação pontual), não para customização permanente via tela.

---

## 2. Arquitetura do Barramento de Regras

### Eventos do Ciclo de Vida (`Regra`)
* `beforeInsert(ContextoRegra ctx)`: Executado antes de salvar um novo registro.
* `afterInsert(ContextoRegra ctx)`: Executado após a inserção no banco.
* `beforeUpdate(ContextoRegra ctx)`: Executado antes de atualizar um registro.
* `afterUpdate(ContextoRegra ctx)`: Executado após a atualização.
* `beforeDelete(ContextoRegra ctx)`: Executado antes de deletar.
* `afterDelete(ContextoRegra ctx)`: Executado após a exclusão.

### Sistema de Prioridades
* **Valores MENORES = MAIOR Prioridade** (Executam primeiro).
  * `-10.0` a `-1.0`: Validações críticas de segurança e regras iniciais.
  * `0.0` a `1.0`: Regras padrão do sistema.
  * `1.0` a `10.0`: Regras de negócio específicas e cálculos de negócio.
  * `10.0+`: Regras de auditoria, logs e finalização.

---

## 3. Modelos de Implementação e Registro

Existem dois modelos para registrar regras no barramento:

### 3.1 Modelo 1: Registro Moderno via `ObjectRegistry` + `RegraDescriptor` (Recomendado)
Permite definir a prioridade, entidades e arquivo de destino programmaticamente e de forma type-safe, sem depender da edição manual do XML.

#### Implementação da Classe da Regra (`ValidacaoFinanceiraRegra.java`)
```java
package br.com.meu.identificador.unico;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collection;

import br.com.sankhya.modelcore.comercial.ContextoRegra;
import br.com.sankhya.modelcore.comercial.Regra;
import br.com.sankhya.modelcore.comercial.RegraDescriptor;
import br.com.sankhya.modelcore.comercial.RegrasCentrais;

public class ValidacaoFinanceiraRegra implements Regra {

    private static final long serialVersionUID = 1L;

    // Metadados e Prioridade da Regra
    public static RegraDescriptor getDescriptor() {
        return new RegraDescriptor() {
            @Override
            public double getPriority() {
                return -5.0; // Executa cedo (alta prioridade)
            }

            @Override
            public Class<? extends Regra> getClassImpl() {
                return ValidacaoFinanceiraRegra.class;
            }

            @Override
            public Collection<String> getEntities() {
                return Arrays.asList("CabecalhoNota", "Financeiro");
            }

            @Override
            public String getFileName() {
                return RegrasCentrais.REGRAS_CAC.getFileName();
            }
        };
    }

    @Override
    public void beforeInsert(ContextoRegra ctx) throws Exception {
        String entityName = ctx.getEntityState().getEntityName();
        if ("CabecalhoNota".equals(entityName)) {
            validarLimiteCredito(ctx);
        }
    }

    @Override
    public void beforeUpdate(ContextoRegra ctx) throws Exception {
        // Executa revalidação apenas se o valor da nota for alterado
        if (ctx.getEntityState().isFieldChanged("VLRNOTA")) {
            validarLimiteCredito(ctx);
        }
    }

    private void validarLimiteCredito(ContextoRegra ctx) throws Exception {
        BigDecimal vlrNota = ctx.getEntityState().getValueWrapper("VLRNOTA").asBigDecimal();
        
        if (vlrNota != null && vlrNota.compareTo(new BigDecimal("10000.00")) > 0) {
            ctx.getBarramento().addMensagem("Nota superior a R$ 10.000,00 requer aprovação do gerente.");
        }
    }

    @Override public void afterInsert(ContextoRegra ctx) throws Exception {}
    @Override public void afterUpdate(ContextoRegra ctx) throws Exception {}
    @Override public void beforeDelete(ContextoRegra ctx) throws Exception {}
    @Override public void afterDelete(ContextoRegra ctx) throws Exception {}
}
```

#### Registro do Descriptor no Supplier (`RegrasDescriptorEntrySupplier.java`)
```java
package br.com.meu.identificador.unico;

import java.util.Arrays;
import java.util.Collection;

import br.com.sankhya.commons.registry.ObjectEntry;
import br.com.sankhya.commons.registry.ObjectRegistryEntrySupplier;
import br.com.sankhya.modelcore.comercial.RegraDescriptor;

public class RegrasDescriptorEntrySupplier implements ObjectRegistryEntrySupplier<RegraDescriptor> {

    @Override
    public Collection<ObjectEntry<RegraDescriptor>> getEntries() {
        return Arrays.asList(
            ObjectEntry.of(
                RegraDescriptor.class,
                ValidacaoFinanceiraRegra.getDescriptor()
            )
        );
    }
}
```

---

### 3.2 Modelo 2: Registro XML Tradicional (`regrasCAC.xml`)
Se o projeto utilizar o cadastro tradicional de regras via XML:

#### `regrasCAC.xml`
```xml
<regras>
    <regra class="br.com.meu.identificador.unico.CabNotaRegra">
        <entidade nome="CabecalhoNota"/>
        <entidade nome="ItemNota"/>
    </regra>
</regras>
```

---

## 4. Manipulação do `ContextoRegra` e `EntityState`

O objeto `ContextoRegra` oferece acesso completo aos dados do documento e ao barramento:

### Métodos Principais
* **`ctx.getEntityState().getEntityName()`**: Retorna o nome da entidade (`CabecalhoNota`, `ItemNota`, `Financeiro`).
* **`ctx.getEntityState().getValueWrapper("CAMPO").asBigDecimal()`**: Leitura segura de valores numéricos/PKs.
* **`ctx.getEntityState().getValueWrapper("CAMPO").asString()`**: Leitura segura de textos.
* **`ctx.getEntityState().isFieldChanged("VLRNOTA")`**: Retorna `true` se o campo foi modificado na alteração atual.
* **`ctx.getBarramento().addMensagem("Mensagem para o usuário")`**: Adiciona alertas/avisos que serão exibidos na Central.
* **`ctx.getBarramento().setAttribute("CHAVE", valor)`**: Permite compartilhar dados temporários entre diferentes regras executadas no mesmo barramento.
* **`ctx.getAuthInfo().getUserID()`**: Retorna o ID do usuário logado na sessão.

---

## 5. Passos para Empacotamento e Implantação

1. **Compilação e JAR:** Gere o arquivo JAR contendo suas regras e o arquivo `META-INF/services/br.com.sankhya.commons.registry.ObjectRegistryEntrySupplier` (apontando para sua classe Supplier se usar o Modelo 1).
2. **Cadastro no Sankhya Om:**
   * Acesse a tela **Módulo Java** no Sankhya Om.
   * Cadastre um novo módulo informando a descrição e anexando o arquivo `.jar`.
3. **Ativação no Parâmetro:**
   * Acesse a tela **Preferências** (Parâmetros).
   * Localize o parâmetro **`MODREGCENTRAL`** e inclua o identificador/nome do seu módulo.
4. **Reinício / Deploy:** Re-deploy do módulo ou reinício da aplicação para recarregar o barramento.