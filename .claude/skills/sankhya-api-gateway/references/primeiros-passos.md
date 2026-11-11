# Primeiros Passos para Iniciar uma Integração

## 1. Área do Desenvolvedor
Toda integração começa com o registro de uma nova solução na Área do Desenvolvedor Sankhya. Nela é gerado o token de autenticação vinculado à solução, usado para autorizar as requisições às APIs.

Acesso à Área do Desenvolvedor é restrito a: clientes Sankhya, parceiros comerciais (Parceiros Estratégicos e Business Partners) e Desenvolvedores Credenciados.

Se você é um desenvolvedor externo sem esse acesso, a integração/add-on deve ser criada solicitando que o **cliente Sankhya** gere as chaves (client_id/client_secret e tokens) necessárias.

## 2. Conceder acesso a colaboradores
O cliente Sankhya precisa primeiro configurar um usuário com acesso à Área do Desenvolvedor para poder liberar colaboradores/desenvolvedores nesse processo.

## 3. Gerar token de integração no SankhyaOm
O token é gerado na tela "Configurações Gateway" dentro do próprio SankhyaOm. Esse token é o que será usado depois como header `X-Token` na autenticação OAuth2 (ver `autenticacao.md`).

## 4. Liberar IPs do Gateway no firewall
Por padrão, firewalls bloqueiam conexões de saída para a internet. É necessário liberar os IPs dos servidores Sankhya para que a comunicação com o Gateway funcione:

**Produção:** `144.22.228.211` e `144.22.217.141`
**Sandbox (testes):** `150.230.86.234` e `144.22.173.39`

Sem essa liberação, a comunicação entre o servidor do SankhyaOm e o Gateway pode falhar.

## Resumo do fluxo de onboarding
1. Cliente Sankhya libera acesso de colaborador à Área do Desenvolvedor
2. Registro da solução de integração na Área do Desenvolvedor
3. Geração do token na tela "Configurações Gateway" do SankhyaOm
4. Liberação dos IPs do Gateway no firewall (produção e/ou sandbox)
5. A partir daí, seguir o fluxo de autenticação (ver `autenticacao.md`)