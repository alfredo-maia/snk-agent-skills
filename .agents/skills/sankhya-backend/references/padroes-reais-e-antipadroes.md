# Padrões reais e anti-padrões observados em produção

Verificado em ~15 projetos reais de clientes (`Sk-Java/workspace`): Botões de Ação (`DoAction`, `GerarCotacao_SKA`, `EnviaEmail`, `CriaFinanceiroRecibo`), Regras/Listeners (`RegrasCabNotaSocial`, `RegrasItensNotaSocial`, `RegrasProdSocial`, `RegrasUsuSocial`, `BaixaAutomaticaEvento`, `ValidaNegociacao`, `DescontoEspecial`, `Bloqueio de Desconto`, `BloqueioFIscal`, `BloqueioCusto`, `AvisoTela`). Isto documenta o "jeito Sankhya" real praticado por devs em campo — nem sempre igual à documentação oficial, e com anti-padrões recorrentes que a skill `revisao-fonte-snk` deve sinalizar.

## 1. Duas interfaces de regra coexistem, com uso diferente na prática

- **`EventoProgramavelJava`** (listener JAPE: `beforeInsert`/`beforeUpdate`/`beforeDelete`/`afterInsert`/...) é usado tanto para **preenchimento automático de campo** (ex. `DescontoEspecial` recalculando `VLRDESC`) quanto para **bloqueio de operação** (ex. `RegrasProdSocial` bloqueando alteração de NCM sem permissão).
- **`Regra`** (`br.com.sankhya.modelcore.comercial.Regra`, método `afterUpdate(ContextoRegra ctx)`) é usada especificamente em fluxos de **aprovação/confirmação de nota**, onde existe `AtributosRegras.APROVANDO`/`AtributosRegras.CONFIRMANDO` e o barramento `ctx.getBarramentoRegra().addMensagem(...)` para aviso **não bloqueante** (`ValidaNegociacao`) — diferente de lançar exceção (que bloqueia).
- Nenhum dos projetos observados trazia XML de configuração/registro no código-fonte — o vínculo classe↔entidade↔evento é cadastrado manualmente na tela (Dicionário de Dados / Regras Jape), fora do versionamento Git do projeto.

## 2. Idioma recorrente: checar o flag CONFIRMANDO/APROVANDO

Praticamente toda regra de cabeçalho de nota real verifica:
```java
boolean confirmando = false;
try {
    confirmando = JapeSession.getRequiredPropertyAsBoolean(AtributosRegras.CONFIRMANDO);
} catch (Exception e) { /* default false */ }
```
Isso não está documentado oficialmente de forma explícita, mas é universal nos projetos reais — ao escrever uma regra nova de cabeçalho, pergunte se ela deve agir só na confirmação da nota (ou na aprovação, via `APROVANDO`) e replique esse padrão.

## 3. Acesso a dados: hierarquia real de uso

1. `EntityFacadeFactory.getDWFFacade()` + `DynamicVO` — dominante para CRUD simples.
2. `JapeFactory.dao(...)` fluente (`.create().set(...).save()`) — alternativa mais moderna, vista em projetos mais recentes (ex. `EnviaEmail` usando `JapeFactory.dao(DynamicEntityNames.FILA_MSG)` para enviar e-mail via fila nativa em vez de SMTP direto).
3. `FinderWrapper`/`findByDynamicFinderAsVO` — buscas simples por critério.
4. `NativeSql` — quando a consulta exige JOIN/subselect complexo. **Risco real observado**: SQL concatenado manualmente (`"WHERE NUNOTA = " + nuNota`), sem bind — visto em mais de um projeto. Trate isso como `[PROBLEMA]` (SQL Injection) em code review, mesmo que o valor pareça "seguro" (vem de outro campo interno).

## 4. Como o erro chega ao usuário — padrão real vs. recomendado

**Padrão dominante observado (não ideal):**
```java
throw new Exception("<div><font color='#FF0000'>Mensagem de erro</font></div>");
```
HTML cru embutido na mensagem de exceção, sem i18n, sem classe de exceção dedicada — mas é o que a maioria do código em produção faz.

**Padrão "oficial" visto em projetos mais cuidadosos:**
```java
throw MGEModelException.throwMe(e);
```
ou uma exceção própria do domínio (`AlteracaoException` em `BloqueioFIscal`) encapsulando a causa.

**Anti-padrão perigoso visto em produção**: usar uma string de controle como mensagem (`"LOCAL_NAO_DEFINIDO"`, `"SEM_PERMISSAO"`) e comparar `e.getMessage().equals(...)` no catch para decidir a mensagem final — gambiarra para simular exceções tipadas sem criar classes. Ao revisar ou escrever código novo, prefira uma exceção de domínio com campos próprios, ou ao menos uma constante nomeada, em vez de comparar strings de mensagem.

## 5. Anti-padrões recorrentes a sinalizar em code review

| Anti-padrão | Onde aparece | Risco |
|---|---|---|
| `catch (Exception e) { e.printStackTrace(); }` ou catch vazio | `RegrasCabNota`, `RegrasUsuSocial`, `CriaFinanceiroRecibo` | Engole falha real de regra de negócio em produção — ninguém percebe até o dado estar errado |
| `ctx.mostraErro(...)` sem `return` depois | `EnviaEmail` | O fluxo continua executando mesmo após sinalizar erro "lógico" ao usuário |
| SQL concatenado manualmente em `NativeSql` | `BloqueioCusto`, `RegrasItensNotaSocial`, `BaixaRegra` | SQL Injection potencial + sem plano de execução cacheado |
| Múltiplos `JapeSession.open()` sem `close()` correspondente | `CriaFinanceiroRecibo` | Vazamento de sessão/conexão |
| Comparação de `e.getMessage()` com string de controle | `RegrasItensNotaSocial` | Frágil: qualquer typo na mensagem quebra o fluxo de erro silenciosamente |
| `System.out.println` como único log, ou classe de log "artesanal" própria (`RegistrarLog`) | Praticamente todos os projetos pequenos | Sem nível de log, sem lazy evaluation — usar `SankhyaLogger` (ver `references/sankhyalogger.md`) |
| Tabela `RELPARMUSU`/`RELPARMTOP` (`NURELPARM=<código>`) usada como mecanismo caseiro de permissão/config por usuário/TOP | `RegrasProdSocial`, `RegrasUsuSocial`, `RegrasItensNotaSocial` | Funciona, mas não é auto-documentado — prefira campo de permissão dedicado quando possível; se usar esse padrão, documente o código `NURELPARM` no `guia_producao.md` |
| Arquivo `.java` salvo em Windows-1252 em vez de UTF-8 (acentos corrompidos) | Vários projetos legados | Cuidado ao editar — confirme o encoding do arquivo antes de salvar para não corromper ainda mais |

## 6. Convenção de pacote/nome observada (não oficial, mas universal)

Pacote sempre `br.com.<cliente ou iniciais>.<dominio>` (ex. `br.com.bmc.fiscal`, `br.com.dm.custo`, `br.com.asm.aviso`). Não há sufixo de classe padronizado — mistura `Trigger*`, `Bloqueio*`, `Gerar*`, `Avisa*`, ou nenhum prefixo. Ao criar uma classe nova, siga a convenção de pacote do cliente, mas prefira nomes descritivos do propósito (não force um sufixo que o restante do código do cliente não usa).
