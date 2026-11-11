---
name: sankhya-api-gateway
description: Guia técnico para integrar sistemas externos ao SankhyaOm via API Gateway oficial da Sankhya. Cobre autenticação OAuth2, formato de requisições, módulos MGE/MGECOM, códigos de retorno e boas práticas. Use quando a tarefa envolver montar chamadas, autenticar, ou depurar erros da API Sankhya.
---

# Sankhya API Gateway

Skill de referência técnica para integração com a plataforma de gestão SankhyaOm através da API Gateway — o único meio de integração suportado e homologado pela Sankhya.

## Quando usar
Acione esta skill quando a tarefa envolver: gerar/renovar token de autenticação, montar uma URL ou payload de requisição, identificar o módulo correto (MGE ou MGECOM) para um serviço, interpretar um código de erro retornado pelo Gateway, ou avaliar limites/performance de uma integração.

## Fora de escopo

Esta skill cobre a integração HTTP externa (chamadas de fora do servidor Sankhya para a API Gateway). Para código Java que roda dentro do servidor Sankhya (Jape, JapeWrapper, add-ons, botões de ação, ou mesmo login na API Gateway feito a partir do backend), use `sankhya-backend`.

## Conteúdo detalhado
- `references/autenticacao.md` — fluxo OAuth2 Client Credentials, parâmetros e headers necessários
- `references/requisicoes-gateway.md` — formato de URL, módulos disponíveis e exemplos de serviços
- `references/codigos-erro.md` — tabela de status/códigos de erro e como tratá-los
- `references/boas-praticas.md` — limites de uso, cuidados com timeout e performance
- `references/primeiros-passos.md` — onboarding: Área do Desenvolvedor, geração de token, liberação de firewall
- `references/migracao-appkey-oauth2.md` — guia de migração do fluxo legado (AppKey) para OAuth2
- `references/cadastros-basicos.md` — endpoints de Naturezas, Centros de Resultado, Tipos de Operação, Projetos, Vendedores e Usuários
- `references/clientes.md` — endpoints para listar, incluir e atualizar clientes e seus contatos
- `references/estoque.md` — consulta de estoque por produto e locais de estoque
- `references/financeiros-cadastros.md` — tipos de pagamento, moedas/cotações, bandeiras/redes TEF, contas bancárias
- `references/financeiros-movimentos.md` — consultar, registrar, atualizar e baixar receitas/despesas; gerar boleto em PDF
- `references/fiscal.md` — importação de NFSe de serviços tomados e cálculo de impostos em vendas
- `references/hcm-cadastros.md` — cargos, sindicatos, cargas horárias e requisições de admissão (v2)
- `references/hcm-funcionarios.md` — consulta de funcionários e dados contratuais completos (endpoints de admissão v1 aqui estão deprecated — usar v2 em hcm-cadastros.md)
- `references/hcm-integracoes.md` — Consulta de inconsistências de integração HCM
- `references/logistica.md` — Motoristas, Transportadoras, Ordens de Carga e vínculo de Pedidos/Notas Fiscais
- `references/precos.md` — Preços de produtos (por tabela, por produto, e contextualizado)
- `references/produtos.md` — Produtos, componentes, volumes, alternativos, grupos de produto e volumes (unidades de medida)
- `references/sugestoes-de-vendas.md` — Recomendações de produtos (market basket e perfil do cliente)
- `references/vendas-pedidos.md` — Inclusão, atualização, cancelamento e consulta de Pedidos de Venda
- `references/vendas-cfe-sat.md` — Cupom Fiscal eletrônico modelo 59 (inclusão, cancelamento, inutilização de numeração)
- `references/vendas-nfce.md` — Nota Fiscal de Consumidor eletrônico modelo 65 (inclusão, autorização em contingência, cancelamento, inutilização de numeração)
- `references/vendas-gestao-de-caixa.md` — Gestão de Caixa/PDV (abertura, fechamento, sangria, suprimento, recebimentos)
- `references/vendas-nfe.md` — Notas Fiscais Eletrônicas modelo 55 (cabeçalho paginado e detalhe completo)
- `references/api-legada.md` — API Sankhya Legada (loadRecords/loadRecord/loadView, Salve, Log de Alterações, Serviços Especialistas)

## Resumo rápido
- URL padrão: `https://api.sankhya.com.br/gateway/v1/[modulo]/service.sbr?serviceName=[nomeDoServico]&outputType=json`
- Login: `POST https://api.sankhya.com.br/authenticate` (client_id, client_secret, grant_type=client_credentials, header `X-Token`) → retorna `access_token` (JWT)
- Todas as chamadas seguintes usam `Authorization: Bearer <access_token>`
- Não existe método PUT: o POST cobre insert/update (se a PK já existir, faz UPDATE; senão, INSERT)
- Cada requisição também passa por uma camada de autorização vinculada às permissões do usuário associado ao token
