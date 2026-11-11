# Padrões reais adicionais de banco — varredura de `Sankhya\Working` e `Fontes\projects`

Complementa `formato-xsql.md` e `oracle-vs-sqlserver.md` com padrões reais de trigger/procedure encontrados em ~90 projetos de clientes adicionais, incluindo soluções para problemas clássicos de Oracle e anti-padrões de geração de chave.

## 1. COMPOUND TRIGGER para contornar mutating table (ORA-04091)

Quando uma trigger em `TGFCAB` precisa consultar a própria `TGFCAB` (ex. para checar se "irmãos" de um mesmo pedido-pai já estão todos liberados), uma trigger `FOR EACH ROW` simples dispara `ORA-04091: table is mutating`. A solução real usada:

```sql
CREATE OR REPLACE TRIGGER TRG_LIBERA_COMPL_GALPAO_SOCIAL
FOR UPDATE OF STATUSNOTA ON TGFCAB
COMPOUND TRIGGER
    TYPE T_PAI IS TABLE OF NUMBER INDEX BY BINARY_INTEGER;
    V_PAIS T_PAI; V_IDX BINARY_INTEGER := 0;

    AFTER EACH ROW IS
    BEGIN
        V_IDX := V_IDX + 1;
        V_PAIS(V_IDX) := :NEW.AD_NUPEDPRI; -- só acumula, não consulta ainda
    END AFTER EACH ROW;

    AFTER STATEMENT IS
    BEGIN
        FOR I IN 1..V_IDX LOOP
            SELECT COUNT(*) INTO V_PENDENTES FROM TGFCAB
             WHERE AD_NUPEDPRI = V_PAIS(I) AND STATUSNOTA NOT IN ('E','C');
            IF V_PENDENTES = 0 THEN
                UPDATE TGFCAB SET AD_AGUARDCOMPL = 'N' WHERE NUNOTA = V_PAIS(I);
            END IF;
        END LOOP;
    END AFTER STATEMENT;
END;
```
A seção `AFTER EACH ROW` só acumula estado numa coleção PL/SQL (sem consultar a tabela); a consulta/UPDATE na própria tabela só acontece em `AFTER STATEMENT`, quando a tabela já não está mais "mutando". Use este padrão sempre que uma trigger precisar agregar/consultar a mesma tabela que a disparou.

Variante vista também para sincronizar numeração entre nota pai/filha por `SERIENOTA` (ex. 'SP' de simples remessa), com uma flag de controle (`AD_OPSYNC`) para evitar reprocessamento.

## 2. Sequence dedicada para evitar race condition em numeração (alternativa ao MAX()+1)

Anti-padrão clássico: `SELECT NVL(MAX(NUMNOTA),0)+1 FROM TGFCAB WHERE CODTIPOPER = ?` sob concorrência (duas sessões faturando simultaneamente podem calcular o mesmo próximo número). Solução real:

```sql
SELECT NVL(MAX(NUMNOTA),0)+1 INTO V_START FROM TGFCAB WHERE CODTIPOPER = 1116;
EXECUTE IMMEDIATE 'CREATE SEQUENCE SEQ_NUMNOTA_GP1_SOCIAL START WITH '||V_START||' INCREMENT BY 1 NOCACHE ORDER';
```
Cria uma `SEQUENCE` dedicada por tipo de operação (script de setup único, não repetido), com `NOCACHE ORDER` para ambientes RAC (garante ordem mesmo com múltiplas instâncias). Depois disso, toda emissão lê da sequence, nunca mais de `MAX()+1`.

**Anti-padrão real confirmado em sentido oposto**: geração manual de chave via `V_PROXCOD := MAX(IDALIQ)+1` direto num cursor de duplicação de registro (ex. clonar restrição de ICMS por UF) em vez de usar `STP_KEYGEN_TGFNUM` ou uma sequence — mesmo risco de concorrência, numa tabela fiscal sensível (alíquotas/substituição tributária). Sinalize como `[PROBLEMA]` se encontrado em tabela compartilhada entre usuários.

## 3. Herança de atributo customizado via hierarquia (CONNECT BY) + cascata de UPDATE

Quando um campo customizado (`AD_*`) precisa "herdar" do local pai e propagar para todos os descendentes (ex. hierarquia de locais de estoque/galpão):

```sql
UPDATE TGFLOC
   SET AD_GALPAO = V_AD_GALPAO
 WHERE CODLOCAL IN (
       SELECT CODLOCAL FROM TGFLOC
        START WITH CODLOCALPAI = V_CODLOCAL
      CONNECT BY PRIOR CODLOCAL = CODLOCALPAI
 )
   AND (AD_GALPAO IS NULL OR AD_GALPAO <> V_AD_GALPAO);
```
Note o `AND (AD_GALPAO IS NULL OR AD_GALPAO <> V_AD_GALPAO)` — evita UPDATE desnecessário (e disparo de outras triggers) em linhas que já têm o valor correto.

## 4. `SNK_IS_IN_PARAMLIST` — função nativa para checar parâmetro de sistema (alternativa oficial a SQL manual)

```sql
IF SNK_IS_IN_PARAMLIST('AD_TOPSPEDNFSE', :NEW.CODTIPOPER, 'S') = 'S' THEN ...
```
Diferente de montar manualmente um `EXISTS` contra `RELPARMTOP`/`RELPARMUSU` (já catalogado em `sankhya-backend/references/padroes-reais-e-antipadroes.md` item 8): existe uma função utilitária nativa do Sankhya para checar se um valor está dentro de um parâmetro configurável. Prefira-a a SQL manual quando disponível no ambiente do cliente.

## 5. Script de mascaramento de dados (anonimização) para clonar produção → homologação

Não é lógica de negócio, é rotina de DevOps/sanitização de dump, mas segue uma convenção real que vale documentar:

```sql
ALTER TABLE TGFPAR DISABLE ALL TRIGGERS;
UPDATE TGFPAR SET NOMEPARC = 'PARCEIRO ' || TRIM(TO_CHAR(CODPARC,999999999));
UPDATE TGFPAR SET EMAIL = NULL, EMAILNFE = NULL, TELEFONE = '', FAX = '';
ALTER TABLE TGFPAR ENABLE ALL TRIGGERS;
...
TRUNCATE TABLE TSILOG; TRUNCATE TABLE TSIARF;
```
Padrão: `DISABLE ALL TRIGGERS` antes de rodar updates em massa de anonimização de PII (evita custo/efeitos colaterais de triggers de auditoria/sincronização durante o mascaramento), depois `ENABLE ALL TRIGGERS`, e truncar tabelas de log/auditoria/anexo para reduzir volume do dump de homologação. Se o usuário pedir ajuda para preparar um ambiente de homologação com dado real sanitizado, esse é o esqueleto a seguir — mas alerte sobre o risco de esquecer de reabilitar as triggers.

## 6. Trigger de criação automática de conta contábil ao cadastrar parceiro

```sql
IF INSERTING AND :NEW.CLIENTE='S' AND :NEW.TIPPESSOA='F' AND :NEW.CODCTACTB IS NULL THEN
    :NEW.CODCTACTB := 225; -- conta fixa PF
END IF;
IF INSERTING AND :NEW.FORNECEDOR='S' AND :NEW.CODCTACTB2 IS NULL THEN
    V_CODCTA := STP_PROXIMO_CTACTB_CD;
    STP_KEYGEN_TGFNUM('TCBPLA', 2, 'TCBPLA', 'CODCTACTB', 0, V_CODCTACTAB);
    INSERT INTO TCBPLA (...) VALUES (...);
    :NEW.CODCTACTB2 := V_CODCTACTAB;
END IF;
```
Padrão de integração cadastro-parceiro ↔ plano de contas: conta fixa por tipo de pessoa para clientes, mas geração de conta analítica nova (via `STP_KEYGEN_TGFNUM`) para fornecedores. A trigger também deve reverter (deletar a conta ou zerar o campo) quando o parceiro deixa de ser cliente/fornecedor — não deixe conta órfã.

## 7. Uso legítimo de catch silencioso em script de correção/migração em lote

O "catch que engole exceção" é anti-padrão em código de produção (ver `revisao-fonte-snk`), mas em scripts de correção pontual/migração em massa é aceitável, desde que logue a linha pulada:

```sql
FOR R_OP IN (SELECT ... FROM TGFITE WHERE REGEXP_LIKE(CAMPO,'^[[:digit:]]+$','') AND NUNOTA > 250000)
LOOP
    BEGIN
        UPDATE TGFITE SET AD_OPSP = TO_NUMBER(CAMPO) WHERE ...;
    EXCEPTION WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Pulado NUNOTA=' || R_OP.NUNOTA || ': ' || SQLERRM);
    END;
END LOOP;
```
A diferença chave: o catch está dentro do loop (pula só a linha problemática, não aborta o lote inteiro) e loga o motivo — isso é correto para script de correção one-off, mas nunca aceitável como padrão permanente de código de produção.

## 8. Variante de "debug esquecido": filtro de registro hardcoded em procedure de evento

```sql
SELECT CAB.CODTIPOPER INTO V_TOP FROM TGFCAB CAB
 WHERE CAB.NUNOTA = EVP_GET_CAMPO_INT(...) AND CAB.NUNOTA = 1850059; -- !!!
```
Um `AND NUNOTA = <número fixo>` dentro do WHERE de uma procedure de evento (`EVP_`) ativa em produção — a lógica só executa para aquela nota específica, sinal claro de teste/ajuste pontual que não foi removido antes do deploy. Variante do anti-padrão "throw de debug esquecido" (mesma causa raiz: código de teste deixado ativo), mas aqui o sintoma é "a regra parece nunca disparar" em vez de "a rotina sempre falha".

## 9. Convenção alternativa de dbscript: arquivo `.sql` único com comentário estruturado (não `.xsql` dual-dialect)

O formato `.xsql` com `<orcl>`/`<mssql>` CDATA no mesmo arquivo é o padrão do core SankhyaW, mas add-ons de terceiros usam outro dialeto de versionamento, também válido e visto em produção:

```sql
/*
NomeObjeto: UDKPRJ
TipoObjeto: TABLE
NomeTabela: UDKPRJ
Executar  : SE_NAO_EXISTIR
*/
CREATE TABLE UDKPRJ ( "CODPROJ" NUMBER(10,0), ... )
/
```
Comentário estruturado (`NomeObjeto`/`TipoObjeto`/`NomeTabela`/`Executar` com os mesmos valores semânticos `SE_NAO_EXISTIR`/`SE_EXISTIR`/`SEMPRE` do `.xsql`) controla idempotência objeto-a-objeto, mas num arquivo `.sql` plano por dialeto (não um XML com ambos). Se o cliente já usa esse formato num add-on existente, siga a convenção dele em vez de forçar o `.xsql` do core.

## 10. Procedure de refresh de staging table para BI/Dashboard (janela rolante)

```sql
CREATE OR REPLACE PROCEDURE STP_CARGA_TD_ZAYA_DFC AS
BEGIN
    DELETE FROM TD_ZAYA_DFC WHERE TRUNC(DTREF,'YYYY') >= TRUNC(ADD_MONTHS(SYSDATE,-12),'YYYY');
    INSERT INTO TD_ZAYA_DFC SELECT * FROM ZAYA_DFC_GERENCIAL WHERE TRUNC(DTREF,'YYYY') >= TRUNC(ADD_MONTHS(SYSDATE,-12),'YYYY');
END;
```
Padrão de ETL "delete+insert por janela rolante" (últimos 12 meses) que materializa uma view gerencial pesada numa tabela de staging (prefixo `TD_`) para consumo rápido por dashboard/BI — desacopla relatório/gadget de recalcular a view pesada em tempo real. Agende via `ScheduledAction` (ver `sankhya-backend/references/personalizacao-acao-agendada.md`), não via trigger.

## 11. `ACT_CONFIRMAR` para diálogo de confirmação dentro de procedure STP + erro formatado em HTML

Nuance nova sobre a convenção `stp_` já catalogada (4 parâmetros OUT): dentro da própria procedure, é possível abrir um diálogo de confirmação ao usuário via `ACT_CONFIRMAR(titulo, mensagem, idSessao, i)` (API de "Ação de Confirmação" do Botão de Rotina de Banco), e formatar o erro final com HTML rico:

```sql
V_INCLUIR := ACT_CONFIRMAR(V_TITULO, V_MENSAGEM, P_IDSESSAO, I);
...
RAISE_APPLICATION_ERROR(-20101, '<p align="center"><b>Atenção: </b>mensagem formatada com HTML...');
```
Use quando o botão STP precisar de uma confirmação intermediária (não só erro final) ou quando o erro exibido ao usuário se beneficiar de formatação visual.
