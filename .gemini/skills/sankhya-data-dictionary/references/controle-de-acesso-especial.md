# Controle de Acesso Especial

Permite restringir uma opção específica dentro de uma tela (por exemplo, um botão) a usuários com uma permissão dedicada, além do CRUD padrão.

## Configuração
1. No DWF Designer, use a opção "Controle de Acesso" da tela (ou edite o XML `ItensAcessos.xml` correspondente).
2. O acesso é vinculado ao resourceID da tela. Defina uma sigla (única dentro daquele resourceID) e uma descrição para a opção que deseja controlar — esses dados ficam armazenados em TDDIAC (IDACESSO, SIGLA, DESCRICAO).
3. Após salvo, a opção passa a aparecer na tela de Acessos, associada à tela definida pelo resourceID, podendo ser liberada ou não por perfil/usuário.

## Importante
Cadastrar o acesso na tela de Acessos apenas disponibiliza a opção para configuração — não implementa a restrição em si. É necessário também implementar, no código-fonte da tela/ação, a verificação de que o usuário logado possui a sigla de acesso cadastrada antes de permitir a operação (por exemplo, antes de executar um botão "Baixar", verificar se o usuário possui a sigla correspondente).