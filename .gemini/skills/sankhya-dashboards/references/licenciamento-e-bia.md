# Licenciamento (Dashboard Jiva) e camada BIA v4

## 1. Licenciamento

`util/DashboardUtil.java` é o helper central de licenciamento:
- `DashboardUtil.getInstance().validarLicencaDashboardJiva()` — chamado em `DashboardListener.beforeInsert`, valida se o tenant tem a licença do produto "Dashboard Jiva" ativa antes de permitir criar/editar um dashboard.
- Também realiza operações com `EntityFacade` para o cadastro em si.

Se o usuário relatar erro do tipo "sem permissão para criar dashboard" ou "licença não encontrada", a investigação começa aqui, não em permissões de tela genéricas.

## 2. Permissões de acesso por usuário

`bia/v4/dto/UserDashboardAccessDto.java` — DTO que representa quais dashboards um usuário específico pode acessar. Isso é uma camada de permissão **adicional** à licença do tenant — a licença permite o produto existir, o `UserDashboardAccessDto` controla quem dentro do tenant pode ver qual dashboard.

## 3. Camada BIA v4

Pacote `br.com.sankhya.modelcore.bia.v4`:
- `dto/DashboardDto.java` — representação do dashboard para consumo por API (provavelmente usado por app mobile ou integrações HTML5).
- `helper/BiaHelper.java` — utilitários da camada BIA.
- `labs/bia/engines/dashboard/BiaDashboardEngine.java` (referenciado por `DashboardListener`) — motor mais moderno que convive com o `GadgetResolver` legado.

Essa camada parece ser uma evolução/API de acesso a dashboards para clientes externos ao player GWT/Flex tradicional — relevante se a dúvida envolver integração externa com dados de dashboard (não confundir com a API Gateway documentada em `sankhya-api-gateway`, que é um produto de integração diferente).
