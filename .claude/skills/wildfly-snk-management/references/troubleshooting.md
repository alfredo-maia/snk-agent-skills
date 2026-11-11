# Guias e Técnicas para Troubleshooting no WildFly & Sankhya

Este guia consolida as práticas fundamentais de **Troubleshooting**, análise de logs e diagnóstico de falhas no ambiente de servidor de aplicação **WildFly** do ecossistema Sankhya.

---

## 1. As 9 Etapas do Troubleshooting Estruturado

1. **Coleta de Dados Primária:** Reúna mensagens de erro, códigos de retorno, horários de ocorrência e comportamento esperado vs. observado.
2. **Análise dos Logs do WildFly:** Inspecione os logs do servidor (`standalone/log/server.log`) buscando exceções, alertas e padrões de falha.
3. **Isolamento de Componentes:** Determine se a falha é de infraestrutura (WildFly/JVM/Banco), de módulo Java, de banco de dados (SQL) ou de rede.
4. **Reprodução em Ambiente Controlado:** Tente reproduzir a falha em um ambiente de desenvolvimento/homologação antes de aplicar ajustes em produção.
5. **Ferramentas de Diagnóstico:** Utilize ferramentas visuais de análise de logs (como **Klogg**) e profilers (JDK Mission Control, JVisualVM) para identificar vazamentos de memória ou gargalos.
6. **Leitura da Documentação e Recursos:** Verifique a base de conhecimento do Sankhya Learn ou chamados anteriores para identificar soluções conhecidas.
7. **Colaboração e Análise em Equipe:** Discuta cenários complexos com arquitetos ou especialistas de área.
8. **Aplicação de Correção e Validação:** Execute testes de regressão e fumaça para garantir que a correção não introduziu novos efeitos colaterais.
9. **Registro e Documentação da Causa Raiz:** Registre a solução encontrada para prevenir futuros incidentes.

---

## 2. Análise de Logs do WildFly em Tempo Real com `Klogg`

O **Klogg** é um visualizador de logs de alta performance (abertura instantânea de arquivos com centenas de MB, tail em tempo real e filtros de cor por regex).

### 🎨 Tabela de Cores Recomendada para Log do WildFly/Java

| Nível / Padrão | Regex de Busca | Cor de Fundo | Cor do Texto |
| :--- | :--- | :--- | :--- |
| **`ERROR`** | `\bERROR\b\s+\[` | Vermelho (`#CC0000`) | Branco |
| **`WARN` / `WARNING`** | `\bWARN(ING)?\b\s+\[` | Laranja (`#FF8C00`) | Preto |
| **`INFO`** | `\bINFO\b\s+\[` | Azul Claro (`#ADD8E6`) | Preto |
| **`DEBUG`** | `\bDEBUG\b\s+\[` | Verde Claro (`#90EE90`) | Preto |
| **`TRACE`** | `\bTRACE\b\s+\[` | Cinza (`#D3D3D3`) | Preto |
| **`Caused by:`** | `^\s*Caused by:\s+` | Roxo (`#7C3AED`) | Branco |

---

## 3. Comandos Úteis para Tail de Logs do WildFly no Terminal

### Linux / macOS
```bash
tail -f WILDFLY_HOME/standalone/log/server.log | grep -E "ERROR|WARN|Caused by"
```

### Windows (PowerShell com Colorização)
```powershell
Get-Content -Path "C:\wildfly\standalone\log\server.log" -Wait -Tail 100 | ForEach-Object {
    if ($_ -match "ERROR") { Write-Host $_ -ForegroundColor Red }
    elseif ($_ -match "WARN") { Write-Host $_ -ForegroundColor Yellow }
    elseif ($_ -match "Caused by") { Write-Host $_ -ForegroundColor Magenta }
    else { Write-Host $_ }
}
```

---

## 4. Diagnóstico de Erros de Deploy (`.failed`)

Quando um deploy falhar, o WildFly grava o stack trace detalhado dentro do arquivo marcador `.failed` no diretório `standalone/deployments/`:

```bash
# Inspecionar causa da falha de deploy
cat standalone/deployments/sankhya.ear.failed
```

### Principais Causas e Ações:
* **`Module not found: deployment.xyz`**: Módulo dependente ausente ou configurado com `optional="false"` no `jboss-deployment-structure.xml`.
* **`WFLYSRV0059: ClassNotFoundException`**: Biblioteca JAR ausente na pasta do módulo ou no `EAR`.
* **`OutOfMemoryError: Metaspace / Java heap space`**: Efetue a limpeza de instâncias ou aumente o limite `-Xmx` e `-XX:MaxMetaspaceSize` no arquivo `standalone.conf` (`standalone.conf.bat`).
