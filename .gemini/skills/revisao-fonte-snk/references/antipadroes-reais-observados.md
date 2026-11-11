# Anti-padrões reais observados em código de produção Sankhya

Esta lista não é teórica — foi extraída lendo código real de ~25 projetos de clientes diferentes (Botões de Ação, Jobs Agendados, Regras, Listeners). Use-a como checklist adicional durante o code review, além das diretrizes gerais do `SKILL.md` principal. Para contraste, os templates "corretos" equivalentes estão em `sankhya-backend/references/templates-de-codigo-reais.md`.

## 1. ⛔️ [PROBLEMA] Catch que engole a exceção

**Padrão visto repetidamente** (em `RegrasCabNota`, `RegrasUsuSocial`, `CriaFinanceiroRecibo`, `ValidaNCM`, entre outros):
```java
try {
    // lógica de negócio importante
} catch (Exception e) {
    e.printStackTrace(); // ou catch totalmente vazio
}
```
**Por que é grave**: a falha de uma regra de negócio em produção passa silenciosa — ninguém percebe até o dado estar incorreto no banco, muitas vezes dias depois. Exija que o catch relance (`MGEModelException.throwMe(e)` ou `SKError.registry(...)`) ou, no mínimo, registre em log estruturado E notifique de alguma forma visível, nunca apenas `printStackTrace`.

## 2. ⛔️ [PROBLEMA] SQL concatenado manualmente em NativeSql

**Visto em**: `BloqueioCusto`, `RegrasItensNotaSocial`, `BaixaRegra`, `AtualizacaoPreco`.
```java
NativeSql.getString("STATUSNOTA", "TGFCAB", "NUNOTA = " + nuNota);
```
Mesmo quando o valor concatenado vem de um campo interno (não input direto do usuário), é um hábito perigoso — se algum dia esse valor vier de input externo, a vulnerabilidade já está lá. Prefira bind parametrizado sempre que o valor puder, em qualquer cenário futuro, ter origem externa.

## 3. 🚫 [PONTO DE MUDANÇA] Comparar mensagem de exceção como controle de fluxo

**Visto em**: `RegrasItensNotaSocial`.
```java
try {
    validar();
} catch (Exception e) {
    if (e.getMessage().equals("LOCAL_NAO_DEFINIDO")) {
        ctx.mostraErro("Produto controlado por local e sem local padrão definido.");
    }
}
```
Usar uma string como "código de erro" comparada depois no catch é frágil — qualquer typo ou refatoração na mensagem quebra o fluxo de erro silenciosamente, sem erro de compilação para avisar. Prefira uma exceção de domínio tipada (classe própria, como `AlteracaoException` em `BloqueioFIscal`) ou ao menos uma constante nomeada comparada por `==`/`equals` em local único.

## 4. 🚫 [PONTO DE MUDANÇA] Sessão JAPE aberta sem fechamento correspondente

**Visto em**: `CriaFinanceiroRecibo` (3 `JapeSession.open()` sem `close()` correspondente).
Toda abertura de `JapeSession.open()` precisa de um `try/finally` com `JapeSession.close(hnd)` — sem exceção, mesmo em caminhos de erro. Ao revisar, confirme que todo `open()` tem seu `close()` no mesmo método ou bloco.

## 5. 💡 [SUGESTÃO] `ctx.mostraErro(...)` sem `return` subsequente

**Visto em**: `EnviaEmail`.
```java
if (parametroInvalido) {
    ctx.mostraErro("Parâmetro inválido");
    // sem return aqui — o código abaixo continua executando!
}
processar(); // roda mesmo após o "erro"
```
`mostraErro` não interrompe o fluxo por si só — é responsabilidade do dev colocar `return` (ou lançar exceção) imediatamente depois.

## 6. 💡 [SUGESTÃO] Log "artesanal" em vez de SankhyaLogger

**Visto em**: praticamente todos os projetos pequenos — `System.out.println`, ou classes de log próprias do cliente (`RegistrarLog.registraLog(...)`) em vez do framework oficial.
Não é incorreto per se (o padrão `RegistrarLog` até tem valor — grava em tabela própria, rastreável), mas prefira `SankhyaLogger` (ver `sankhya-backend/references/sankhyalogger.md`) quando o objetivo é só log de aplicação (não auditoria em tabela), pela lazy evaluation e níveis padronizados.

## 7. 📔 [ERRO GRAMATICAL] Encoding legado (Windows-1252) em vez de UTF-8

**Visto em**: vários arquivos `.java` e `.sql` legados — acentos aparecem corrompidos (`�`) ao abrir em editor UTF-8. Ao editar um arquivo assim, confirme o encoding original antes de salvar, para não piorar a corrupção. Não é bloqueante, mas vale alertar o usuário.

## 8. 🚫 [PONTO DE MUDANÇA] Uso caseiro de RELPARMUSU/RELPARMTOP como mecanismo de permissão

**Visto em**: `RegrasProdSocial`, `RegrasUsuSocial`, `RegrasItensNotaSocial` — todos usando a tabela de parâmetro de relatório (`NURELPARM=<código>`) como um mecanismo improvisado de autorização por usuário/TOP, em vez de um campo de permissão dedicado.
Funciona, mas não é autodocumentado. Se o código do usuário usar esse padrão, exija que o código `NURELPARM` usado seja documentado no `guia_producao.md` (ver skill `guia-producao-doc`) — senão fica impossível auditar depois o que aquele número significa.

## 9. Anti-padrões adicionais confirmados numa varredura ampliada (~360 arquivos)

| Anti-padrão | Risco |
|---|---|
| Credencial/token de API hardcoded em string/URL, inclusive em classes nomeadas "Teste" dentro do pacote de produção | Secret leak real se o jar for compilado/distribuído |
| Chamada HTTP "fire and forget" — nunca lê `response.body()` nem checa `isSuccessful()` | Falha de integração silenciosa, ninguém sabe se a chamada funcionou |
| `throw new Exception("Teste: " + ...)` esquecido no meio do método, com a lógica real comentada abaixo (inalcançável) | Rotina sempre falha em produção — sinal de deploy acidental de código de debug |
| Variável usada mas nunca atribuída no escopo esperado (nome parecido com outra, ex. `contextoAcao` vs `ctx`) | Sempre `null` em runtime, bug silencioso |
| `JapeSession.close(hnd)` chamado tanto no `catch` quanto no `finally` (double-close) | Mascara erro real de gerenciamento de sessão |
| `if (condição) acao();` sem chaves, com a linha seguinte pretendida dentro do `if` mas fica fora | Código "dentro do if" executa incondicionalmente — bug de indentação clássico |
| "SQL runner" genérico exposto como Botão de Ação (comando SQL vindo de campo de tela) | Qualquer usuário com acesso ao botão executa DML arbitrário — risco arquitetural grave |
| `catch` que monta `StringWriter` com stacktrace formatado e nunca usa a variável depois | Esforço de log que não produz log nenhum |
| Credencial SFTP hardcoded + `StrictHostKeyChecking=no` juntos | Combinação de dois riscos de segurança sérios |

## 10. Anti-padrões adicionais confirmados em `Working`/`Fontes/projects` (~90 projetos)

| Anti-padrão | Risco |
|---|---|
| Trigger `BEFORE INSERT` em `TMDFMG` (fila de e-mail) que corta o corpo da mensagem por string literal (`SUBSTR(... INSTR(:NEW.MENSAGEM,'texto fixo'))`) para injetar banner HTML customizado | Frágil a qualquer mudança no texto padrão gerado pelo Sankhya — corte silenciosamente deixa de funcionar sem erro visível |
| `EXCEPTION WHEN OTHERS THEN <default> := 'N'` silencioso ao ler configuração em trigger (ex. `TSISMTP`) | Mascara erro de configuração — trigger "funciona" com comportamento padrão mesmo quando a config esperada não existe, sem avisar ninguém |
| Filtro de registro hardcoded (`AND NUNOTA = 1850059`) dentro do WHERE de uma procedure de evento ativa em produção | Regra parece "nunca disparar" para outros registros — variante do debug esquecido, mas sintoma oposto (regra inerte, não sempre falha) |
| Geração de chave via `MAX(CAMPO)+1` manual em tabela fiscal compartilhada (ex. alíquota de ICMS) em vez de `STP_KEYGEN_TGFNUM`/sequence dedicada | Race condition sob concorrência gera chave duplicada |
| Bypass total do Jape/EntityFacade: `CallableStatement` chamando `STP_KEYGEN_TGFNUM` + INSERT direto em TGFCAB/TGFITE/TGFPAR | Contorna toda validação de regra de negócio que passaria por `CACHelper`/EntityFacade — nota pode ficar em estado inconsistente |
| Workaround de parsing via regex manual (`Pattern.compile("\"access_token\"...")`) para extrair token de resposta JSON, com comentário reconhecendo que o parser padrão (Gson) "falha no servidor" | Workaround não documentado como dívida técnica — próxima mudança na resposta da API quebra o regex silenciosamente, sem erro de parsing claro |

## 11. Diferenciação real entre EventoProgramavelJava e Regra (não é anti-padrão, mas confusão comum)

Ao revisar uma regra nova, confirme que a interface escolhida bate com o propósito: `EventoProgramavelJava` para validação/preenchimento ligado a eventos de entidade (`beforeInsert`/`beforeUpdate`/...); `br.com.sankhya.modelcore.comercial.Regra` especificamente para fluxos de aprovação/confirmação de nota (onde existe `ContextoRegra`/`AtributosRegras.APROVANDO`/`CONFIRMANDO` e o barramento `addMensagem` para aviso não bloqueante). Ver `sankhya-backend/references/padroes-reais-e-antipadroes.md` seção 1 para o detalhamento.
