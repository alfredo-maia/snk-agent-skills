# Customizações

Receitas de customizações de negócio comuns via Aplicações Java/add-on: confirmação e faturamento de notas usando os serviços de plataforma (`PlatformService`).

## Confirmar Nota

Confirma uma nota usando o serviço de plataforma `@core:confirmacao.nota.service`.

```java
import br.com.sankhya.modelcore.PlatformService;
import br.com.sankhya.modelcore.PlatformServiceFactory;

PlatformService confirmaNotaService = PlatformServiceFactory.getInstance().lookupService("@core:confirmacao.nota.service");

confirmaNotaService.set("NUNOTA", BigDecimal.valueOf(383));
confirmaNotaService.set("CODUSUAUTHINFO", BigDecimal.ZERO);

confirmaNotaService.execute();
```

Passos: importa as classes `PlatformService` e `PlatformServiceFactory`, cria o objeto do serviço de confirmação de nota via `lookupService("@core:confirmacao.nota.service")`, indica o `NUNOTA` da nota a ser confirmada e o `CODUSUAUTHINFO` (código do usuário da confirmação), e executa a confirmação com `execute()`.

## Faturar Nota

Fatura uma ou mais notas de origem em uma nova nota de saída, usando o serviço de plataforma `@core:faturamento.service`.

```java
import br.com.sankhya.modelcore.PlatformService;
import br.com.sankhya.modelcore.PlatformServiceFactory;

PlatformService faturaNotaService = PlatformServiceFactory.getInstance().lookupService("@core:faturamento.service");

Collection<BigDecimal> notasParaFaturamento = new ArrayList<>(Arrays.asList(
        new BigDecimal("20012"),
        new BigDecimal("20013"),
        new BigDecimal("20015")
));

faturaNotaService.set("NUNOTA"           , BigDecimal.valueOf(20016));
faturaNotaService.set("NUNOTACOLLECTION" , notasParaFaturamento);
faturaNotaService.set("CODTIPOPER"       , BigDecimal.valueOf(100));
faturaNotaService.set("DTENTRADASAIDA"   , new Timestamp(System.currentTimeMillis()));
faturaNotaService.set("HRENTRADASAIDA"   , new Timestamp(System.currentTimeMillis()));
faturaNotaService.set("DTFATURAMENTO"    , new Timestamp(System.currentTimeMillis()));
faturaNotaService.set("SERIE"            , "1");
faturaNotaService.set("CODUSUAUTHINFO"   , BigDecimal.ZERO);

faturaNotaService.execute();
```

Passos: importa `PlatformService`/`PlatformServiceFactory`, cria o objeto do serviço de faturamento via `lookupService("@core:faturamento.service")`, seleciona os registros de origem do faturamento em uma `Collection<BigDecimal>` (uma ou mais notas), indica os atributos da nota a ser gerada — `NUNOTA` (nota destino), `NUNOTACOLLECTION` (notas de origem), `CODTIPOPER` (código da TOP), datas/horas de entrada-saída e faturamento, série e código do usuário — e por fim executa o faturamento com `execute()`.