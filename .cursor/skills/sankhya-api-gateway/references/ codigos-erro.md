# Códigos de Retorno da API Gateway

Mensagens de erro retornadas com `status 200` estão relacionadas a regras de negócio do próprio SankhyaOm (código no padrão `CORE_Exxxxx`), não a um problema de transporte/gateway.

| Status | Code | Situação | Ação recomendada |
|---|---|---|---|
| 200 | CORE_Exxxxx | Erro de regra de negócio do SankhyaOm | Consultar o código específico na central de ajuda |
| 400 | GTW2500 | Erro inesperado na requisição | Revisar estrutura da requisição e tentar novamente |
| 400 | GTW2509 | Falta o atributo `offsetPage` | Incluir `offsetPage` para paginação |
| 400 | GTW2508 | Erro de comunicação interna com autenticação | Tentar novamente em instantes |
| 400 | GTW3003 | Erro de comunicação interna do gateway | Tentar novamente em instantes |
| 400 | GTW3407 | Não foi possível logar no ERP | Verificar disponibilidade do ambiente SankhyaOm |
| 400 | GTW3500 | Erro de comunicação com SankhyaID | Validar credenciais de acesso |
| 401 | GTW2510 | Header `Authorization` ausente | Incluir o Bearer Token no header |
| 401 | GTW2511 | Header `Authorization` fora do padrão | Deve começar com `Bearer ` seguido do JWT |
| 401 | GTW3501 | Usuário inválido | Revisar credenciais de login (SankhyaID) |
| 401 | GTW3502 | Senha inválida | Revisar credenciais de login (SankhyaID) |
| 401 | GTW3503 | Tempo máximo de requisição excedido | Verificar disponibilidade do ambiente SankhyaOm |
| 403 | GTW3403 | Bearer Token inválido ou expirado | Autenticar novamente e renovar o token |
| 403 | 4405 | Token e AppKey não associados (fluxo legado) | Conferir combinação AppKey/Token/URL do ambiente |
| 403 | 4303 | Token inválido ou inativado (fluxo legado) | Conferir combinação AppKey/Token/URL do ambiente |
| 500 | — | Erro interno do servidor | Retorno padrão, sem ação específica do cliente |
| 501/502/503 | — | Serviço indisponível/não implementado | Retorno padrão do servidor |
| 504 | — | Timeout (processamento > 2 minutos) | Geralmente ligado à demora do SankhyaOm em processar |