# Autenticação — OAuth 2.0 Client Credentials

Endpoint: `POST https://api.sankhya.com.br/authenticate`

## Parâmetros obrigatórios (form data)
- `client_id` — identificador da aplicação, gerado na Área do Desenvolvedor
- `client_secret` — segredo da aplicação, gerado na Área do Desenvolvedor
- `grant_type` — sempre `client_credentials`

## Header obrigatório
- `X-Token` — obtido na tela "Configurações Gateway" do SankhyaOm (ou de outro sistema do grupo)

## Resposta (200)
Objeto contendo:
- `access_token` — JWT usado como Bearer Token nas chamadas seguintes
- `expires_in` — validade em segundos
- `token_type`
- `refresh_expires_in`, `not-before-policy`, `scope` — campos auxiliares, podem vir vazios/zerados

## Uso do token
Toda chamada subsequente ao Gateway deve incluir:

## Camada de autorização
O token fica vinculado a um usuário existente no SankhyaOm. As permissões desse usuário (telas liberadas) definem quais entidades/serviços a aplicação integrada pode consumir. Para liberar ou restringir acesso, ajusta-se a permissão do usuário associado ao token, não o token em si.

## Erros comuns nesta etapa
- `401` com `GTW2510`/`GTW2511`: header `Authorization` ausente ou fora do padrão `Bearer <jwt>`
- `403` com `GTW3403`: token inválido ou expirado — é necessário autenticar novamente
- `400` com `GTW3500`: falha de comunicação/credenciais inválidas com o SankhyaID

## Observação
Existe um fluxo legado (AppKey + SankhyaID + Token) ainda mencionado na documentação, mas o padrão atual recomendado para novas integrações é OAuth2 Client Credentials descrito acima.