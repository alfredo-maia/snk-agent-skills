# Personalização — Botão de Ação: Rotina de Banco de Dados (Stored Procedure)

> **Nota de proveniência:** confrontado com `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/actionbutton/{StoredProcedureAction,AbstractAction}.java`, `sankhyaw/MGE-Modelcore/src/br/com/sankhya/modelcore/util/ProcedureCaller.java`, `ActionButtonsSPBean.executeSTP`, e os scripts reais das funções auxiliares em `sankhyaw/dbscript/FUNCTION/ACT_*.xsql` e a tabela de apoio `EXECPARAMS`. Diferente de Rotina Java/Script, aqui **não há objeto de contexto Java** exposto ao desenvolvedor — a "API" inteira é um conjunto de funções SQL que leem de uma tabela de staging.

## Quando usar
Quando a lógica de negócio da ação é melhor resolvida com uma Stored Procedure (Oracle ou SQL Server), aproveitando todo o poder de SQL/PL-SQL/T-SQL para incluir, alterar ou remover registros e fazer cálculos.

## Configuração
1. No Construtor de Telas (ou Dicionário de Dados), na aba "Ações", crie uma ação do tipo "Rotina no Banco de Dados" (tipo interno `"SP"`, config XML na tag `<dbCall>`).
2. Informe o "Nome da rotina" (nome da procedure). Depois que a procedure existir compilada no banco, esse campo fica bloqueado para edição.
3. Escolha em "Depois de executar, recarregar" uma das opções: toda a grade, apenas os registros selecionados, o registro pai (tela mestre, quando a ação é de uma tela detalhe) ou o registro principal (topo da hierarquia mestre/detalhe/detalhe).
4. Use o botão de gerar template para obter o esqueleto de parâmetros que a procedure precisa ter.
5. Marque/desmarque **"Transação Manual"** (`txManual` na config XML) — ver seção "Transação" abaixo.

## Mecanismo real: a tabela `EXECPARAMS` é o meio de comunicação

Não existe passagem direta de parâmetros de negócio para a procedure — em vez disso, `ProcedureCaller` (usado por `StoredProcedureAction.execute()`) **grava cada parâmetro/campo numa tabela de staging `EXECPARAMS`** antes de chamar a procedure:

```sql
INSERT INTO EXECPARAMS(IDSESSAO, SEQUENCIA, NOME, TIPO, NUMINT, NUMDEC, TEXTO, DTA)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)
```

- **`IDSESSAO`**: um UID gerado a cada execução (`UIDGenerator.getNextID()`, exposto como `caller.getExecucutionId()`) — é a "chave" (`P_CHAVE`) que as funções auxiliares recebem para isolar essa execução de qualquer outra rodando em paralelo (inclusive por outros usuários).
- **`SEQUENCIA`**: `0` para os parâmetros configurados na tela da ação **e** para os campos do registro mestre (prefixados `MASTER_<campo>`); `1..N` para os campos de cada linha selecionada na grade, na ordem em que aparecem (confirmado em `AbstractAction.parseSource`, que incrementa `selectedRowsSize` por linha real da grade).
- **`NOME`**: nome do parâmetro/campo.
- Depois que a procedure roda, `ProcedureCaller.execute()` **apaga** as linhas daquele `IDSESSAO` de `EXECPARAMS` — é só um staging temporário por execução, não fica lixo acumulado.

Depois de gravar tudo isso, a chamada real à procedure passa **apenas 4 parâmetros posicionais fixos** (confirmado na ordem exata de `ProcedureCaller.execute()`):

```sql
{call NOME_DA_PROCEDURE(?, ?, ?, ?)}
-- 1) P_CODUSU     NUMBER         (IN)  -- código do usuário logado
-- 2) P_CHAVE      VARCHAR2       (IN)  -- IDSESSAO, usado por TODAS as funções auxiliares abaixo
-- 3) P_QTDLINHAS  NUMBER         (IN)  -- quantidade de linhas selecionadas na grade
-- 4) P_MENSAGEM   VARCHAR2       (OUT) -- se receber valor, é exibida como mensagem de sucesso ao usuário
```

## Funções auxiliares reais (confirmadas em `sankhyaw/dbscript/FUNCTION/`)

Todas recebem `P_CHAVE` (o `IDSESSAO`/parâmetro 2 acima) e leem de `EXECPARAMS`. Existem em par Oracle/SQL Server (mesmo nome de função, corpo diferente):

| Função | Assinatura | Lê de `EXECPARAMS` onde... |
|---|---|---|
| `ACT_TXT_PARAM` | `(P_CHAVE, P_NOME)` | `SEQUENCIA = 0` — parâmetro configurado na tela, texto. |
| `ACT_INT_PARAM` | `(P_CHAVE, P_NOME)` | `SEQUENCIA = 0` — parâmetro, inteiro. |
| `ACT_DEC_PARAM` | `(P_CHAVE, P_NOME)` | `SEQUENCIA = 0` — parâmetro, decimal. |
| `ACT_DTA_PARAM` | `(P_CHAVE, P_NOME)` | `SEQUENCIA = 0` — parâmetro, data. |
| `ACT_TXT_FIELD` | `(P_CHAVE, P_LINHA, P_NOME)` | `SEQUENCIA = P_LINHA` — campo de uma linha selecionada, texto. |
| `ACT_INT_FIELD` | `(P_CHAVE, P_LINHA, P_NOME)` | idem, inteiro. |
| `ACT_DEC_FIELD` | `(P_CHAVE, P_LINHA, P_NOME)` | idem, decimal. |
| `ACT_DTA_FIELD` | `(P_CHAVE, P_LINHA, P_NOME)` | idem, data. |
| `ACT_CONFIRMAR` | `(P_TITULO, P_TEXTO, P_CHAVE, P_SEQUENCIA)` | Devolve `BOOLEAN` (Oracle) — confirmação OK/Cancelar. |
| `ACT_ESCOLHER_SIMNAO` | `(P_TITULO, P_TEXTO, P_CHAVE, P_SEQUENCIA)` | Devolve `'S'`/`'N'` — confirmação Sim/Não. |

**Para obter a PK (ou qualquer campo) do registro mestre** quando a ação está numa tela detalhe: use as funções `ACT_*_PARAM` (não `ACT_*_FIELD`), prefixando o nome do campo com `MASTER_` — ex.: `ACT_INT_PARAM(P_CHAVE, 'MASTER_NUNOTA')` — porque o mestre é gravado em `SEQUENCIA = 0`, junto dos parâmetros.

## Como `ACT_CONFIRMAR`/`ACT_ESCOLHER_SIMNAO` realmente abrem o pop-up (mecanismo compartilhado com Rotina Java/Script)

Na primeira chamada (sem resposta do usuário ainda registrada em `EXECPARAMS`), a função **não devolve um booleano "falso"** — ela lança um erro proposital, com uma mensagem no mesmo formato usado por `ContextoAcao.confirmar`/`confirmarSimNao` (`personalizacao-botao-acao.md`):

```
RAISE_APPLICATION_ERROR(-20101, '__TITULO__' || P_TITULO || '__TEXTO__' || P_TEXTO || '__SEQUENCIA__' || P_SEQUENCIA || '__OPCAON__N__');
```
(`__OPCAON__N__` para `ACT_CONFIRMAR` — só opção "OK"; `__OPCAON__S__` para `ACT_ESCOLHER_SIMNAO` — com opção "Não"). Esse erro propaga da procedure até `ActionButtonsSPBean.executeAction`, que o reconhece por regex e dispara o mesmo client event `clientconfirm` documentado para Rotina Java/Script. Quando o usuário responde, a ação é **reexecutada do zero** (nova chamada `{call ...}`), mas agora com a resposta já gravada em `EXECPARAMS` (`SEQUENCIA = P_SEQUENCIA`, `NOME = '__CONFIRMACAO__'` ou `'__ESCOLHA_SIMNAO__'`) — por isso a função encontra a linha e devolve o valor normalmente na segunda passada.

**Implicação prática**: como a procedure inteira roda de novo do zero na segunda chamada, **qualquer efeito colateral (INSERT/UPDATE) feito antes da chamada de confirmação também roda de novo** — a menos que a transação automática (`txManual = false`) esteja ativa e a primeira tentativa tenha sido revertida por rollback (ver "Transação"). Evite lógica não-idempotente antes de uma chamada a `ACT_CONFIRMAR`/`ACT_ESCOLHER_SIMNAO`, ou posicione a confirmação o mais cedo possível na procedure, antes de qualquer escrita.

## Transação

Mesmo mecanismo `txManual` documentado em `personalizacao-botao-acao.md`, confirmado em `ActionButtonsSPBean.executeSTP`:
- **`txManual = false` (automática)**: `executeSTPTXAutomatica` envolve a chamada inteira em `hnd.execWithTX(new JapeSession.TXBlockRedoable() {...})` — **com** retry automático de deadlock (igual Rotina Java, diferente de Script, que não tem retry). Como a conexão usada pela procedure é a mesma conexão JDBC vinculada a essa `JapeSession`, o commit/rollback da transação Jape efetivamente decide se as escritas da procedure persistem.
- **`txManual = true` (manual)**: sem transação ambiente — a procedure deve fazer seu próprio `COMMIT`/gerenciamento de transação, se necessário.

## Boas práticas
- Sempre trate o caso em que a busca por "próximo código" (quando a PK é gerenciada manualmente via `SELECT MAX`) retornar nulo (primeiro registro).
- Use o parâmetro de saída de mensagem (`P_MENSAGEM`) para dar feedback claro ao usuário ao final da ação.
- Documente, ao lado de cada parâmetro configurado na ação, o tipo de dado esperado, para escolher a função `ACT_*_PARAM`/`ACT_*_FIELD` correta — não há checagem de tipo em tempo de configuração.
- Posicione chamadas a `ACT_CONFIRMAR`/`ACT_ESCOLHER_SIMNAO` **antes** de qualquer escrita não-idempotente na procedure (ver "mecanismo real" acima) — a reexecução após confirmação roda a procedure inteira de novo.
- Confira `txManual` antes de assumir que um `COMMIT` explícito é necessário ou desnecessário dentro da procedure.
