# HCM Integrações — Endpoints

Endpoint de suporte à integração do módulo de Pessoal (HCM), usado para identificar inconsistências de cadastro antes/depois de rotinas de integração.

## Consulta Inconsistências de integração
GET https://api.sankhya.com.br/v1/pessoal/inconsistencias
Retorna a lista de inconsistências identificadas nas rotinas de integração HCM.
Query params: tipoInconsistencia (string — filtra tipos desejados, múltiplos valores separados por vírgula; valores aceitos: multiplosLideres, multiplosUsuarios)
Resposta: objeto com `results[]` (tipoInconsistencia — enum multiplosLideres/multiplosUsuarios, empresa, funcionario) e `pagination` (page, offset, total, hasMore)

## Códigos de resposta
400 requisição inválida · 401 não autorizado · 403 acesso proibido · 404 não encontrado · 500 erro interno · 503 serviço indisponível