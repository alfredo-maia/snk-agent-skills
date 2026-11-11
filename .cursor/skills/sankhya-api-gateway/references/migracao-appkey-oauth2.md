# Migração do Modelo Legado (AppKey) para OAuth2

Guia para converter um componente de integração que usa o fluxo legado `/login` (AppKey + Token + SankhyaID) para o novo modelo OAuth2 (`/authenticate`), **sem precisar criar um novo componente**.

## O que é preservado na conversão
- Clientes já configurados
- Tokens existentes
- Histórico da solução

## Modo híbrido
Durante a migração, o componente passa a suportar simultaneamente autenticação legada (`/login`) e OAuth2 (`/authenticate`) — migração gradual, sem quebrar integrações em produção.

## Pré-requisitos
- Permissão de edição da solução na Área do Desenvolvedor
- Componente de integração atualmente usando AppKey
- Componente ativo

## Passo a passo
1. Acessar a Área do Desenvolvedor → Soluções → selecionar a solução → abrir o Componente de Integração existente
2. Localizar o botão **"Gerar novas chaves"** na tela do componente
3. Clicar em "Gerar novas chaves" para gerar as credenciais OAuth2
4. O sistema exibirá `client_id` e `client_secret`, que passam a coexistir com o AppKey (Produção e Sandbox) — ambos os métodos funcionam em paralelo, nenhuma integração existente é interrompida
5. Atualizar a aplicação para autenticar via `/authenticate` usando `client_id`, `client_secret` e o **mesmo token do cliente** já usado no `/login`, agora enviado como header `X-Token` (ver `autenticacao.md`)

## Boas práticas de migração
- Migrar primeiro os clientes de menor impacto
- Validar completamente em Sandbox antes de ir para Produção
- Registrar internamente a data da conversão para acompanhar o comportamento pós-migração

## Checklist final
- [ ] `client_id` e `client_secret` gerados
- [ ] Aplicação autenticando via `/authenticate`
- [ ] Testes realizados em Sandbox
- [ ] Testes realizados em Produção
- [ ] Autenticação legada inativada (opcional, mas recomendado)