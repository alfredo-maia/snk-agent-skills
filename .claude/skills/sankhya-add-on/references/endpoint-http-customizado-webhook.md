# Endpoint HTTP customizado (webhook) dentro do módulo `vc`

> **Nota de proveniência:** verificado num projeto real de add-on (`EntradaCTE_SOCIAL`, Gradle + `br.com.sankhya.addonstudio`), inspecionando `vc/src/main/webapp/WEB-INF/web.xml`, `vc/build.gradle`, `build.gradle` raiz e comparando `vc/src/main/webapp/WEB-INF/web.xml` com a saída de build (`vc/bin/main/WEB-INF/web.xml` — idênticos, `diff` vazio). Cruzado também com o mecanismo de autenticação HTTP do core do Sankhya-W (`sankhyaw/MGE-Core-VC/build/WEB-INF/web.xml`), que usa o mesmo padrão de filtro por extensão.

## O que é

O módulo `vc` (View Controller) de um add-on gerado pelo Add-on Studio **é o seu próprio WAR**, com seu próprio `web.xml` em `vc/src/main/webapp/WEB-INF/web.xml` — não é o `web.xml` (imutável, fora do seu controle) do core do Sankhya-W. Isso permite registrar servlets HTTP customizados dentro do próprio add-on, incluindo endpoints que não exigem sessão/login do Sankhya — o caso de uso típico é receber **webhooks de sistemas externos** (gateway de pagamento, EDI, provedor de nota fiscal etc.), que não conseguem fazer login interativo no ERP.

## Como a autenticação HTTP funciona neste `web.xml` (por que dá para criar um endpoint sem login)

Diferente de `<security-constraint>` do Java EE (não existe nenhum nesse arquivo), a autenticação é implementada por um **filtro mapeado por extensão/path explícito**:

```xml
<filter>
    <filter-name>loginFilter</filter-name>
    <filter-class>br.com.sankhya.dwf.controller.servlet.DefaultMgeFilter</filter-class>
</filter>
...
<filter-mapping><filter-name>loginFilter</filter-name><url-pattern>*.html5</url-pattern></filter-mapping>
<filter-mapping><filter-name>loginFilter</filter-name><url-pattern>*.xhtml5</url-pattern></filter-mapping>
<filter-mapping><filter-name>loginFilter</filter-name><url-pattern>*.jsp</url-pattern></filter-mapping>
<filter-mapping><filter-name>loginFilter</filter-name><url-pattern>*.scmd</url-pattern></filter-mapping>
<filter-mapping><filter-name>loginFilter</filter-name><url-pattern>*.sbr</url-pattern></filter-mapping>
```

Só essas 5 extensões passam pelo `loginFilter`. O outro filtro mapeado em `/*` (`AnyURLFilter`) **não verifica autenticação** — cuida só de telemetria e cabeçalhos de segurança (CSP, X-Frame-Options). Ou seja: **qualquer `url-pattern` novo que você registre fora dessas 5 extensões nasce sem checagem de sessão** — é exatamente esse mecanismo (existente por padrão, não um "hack") que se usa para expor um endpoint de webhook.

> ⚠️ Isso é o mesmo padrão que, por omissão/esquecimento, deixa vários endpoints do próprio core do Sankhya-W sem autenticação (ex.: carregamento de imagem por entidade/campo/PK via `*.dbimage`). Aqui o objetivo é usar o mecanismo **deliberadamente e com validação própria** — nunca deixe um endpoint novo sem checagem alguma dentro do handler.

## `gradlew` não sobrescreve o `web.xml`

Confirmado no projeto de referência: nenhuma task Gradle (raiz, `model` ou `vc`) processa ou gera `web.xml`. O plugin `br.com.sankhya.addonstudio` gera/templiza outros arquivos do `WEB-INF` (`jboss-web.xml`, `mgemodule-cfg.xml`, `targets.xml`, `service-providers.xml`) para dentro de `vc/buildGradle/studioGenerated/`, mas `web.xml` é copiado como está, sem alteração — edite-o livremente.

## Passo a passo

### 1. Registrar o servlet no `web.xml` do módulo `vc`

```xml
<servlet>
    <servlet-name>WebhookExemplo</servlet-name>
    <servlet-class>br.com.suaempresa.seuaddon.servlet.WebhookExemploServlet</servlet-class>
</servlet>
<servlet-mapping>
    <servlet-name>WebhookExemplo</servlet-name>
    <url-pattern>/webhook/exemplo</url-pattern>
</servlet-mapping>
```
**Não** adicione esse `url-pattern` a nenhum `filter-mapping` de `loginFilter`. O DTD desse `web.xml` é Servlet 2.3 (`web-app_2_3.dtd`) — a anotação `@WebServlet` (Servlet 3.0) não é reconhecida aqui; o registro precisa ser mesmo via XML.

### 2. Implementar o servlet com validação própria (HMAC)

Nunca dependa só da ausência do filtro — o handler precisa validar a origem da chamada:

```java
package br.com.suaempresa.seuaddon.servlet;

import java.io.IOException;
import java.security.MessageDigest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

public class WebhookExemploServlet extends HttpServlet {

    private static final String SECRET = System.getProperty("webhook.exemplo.secret"); // configure via -D na JVM ou parâmetro do sistema

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        String assinaturaRecebida = req.getHeader("X-Signature");
        String corpo = req.getReader().lines().reduce("", (a, b) -> a + b);

        if (!assinaturaValida(corpo, assinaturaRecebida)) {
            resp.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Assinatura inválida.");
            return;
        }

        try {
            processarPayload(corpo); // delega para a camada de serviço/JAPE do add-on
            resp.setStatus(HttpServletResponse.SC_OK);
        } catch (Exception e) {
            resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, e.getMessage());
        }
    }

    private boolean assinaturaValida(String corpo, String assinaturaRecebida) {
        if (assinaturaRecebida == null || SECRET == null) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SECRET.getBytes(), "HmacSHA256"));
            byte[] esperado = mac.doFinal(corpo.getBytes());
            byte[] recebido = hexToBytes(assinaturaRecebida);
            return MessageDigest.isEqual(esperado, recebido); // comparação em tempo constante
        } catch (Exception e) {
            return false;
        }
    }

    private byte[] hexToBytes(String hex) {
        int len = hex.length();
        byte[] data = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            data[i / 2] = (byte) ((Character.digit(hex.charAt(i), 16) << 4) + Character.digit(hex.charAt(i + 1), 16));
        }
        return data;
    }

    private void processarPayload(String corpoJson) throws Exception {
        // aqui entra a lógica de negócio: JapeSession.open()/execWithTX + EntityFacade/JapeWrapper
        // (ver referências da skill sankhya-backend: jape-conceitos.md, entity-facade.md, japewrapper.md)
    }
}
```

### 3. Testar localmente

Com o add-on rodando no ambiente Docker/WildFly local (ver `ambiente-e-deploy.md`), o endpoint fica disponível em `http://<host>:<porta>/<context-root-do-addon>/webhook/exemplo` — o `context-root` é o `:name` templado em `jboss-web.xml`, geralmente o nome do módulo `vc` do add-on. Teste com `curl`/Postman calculando o HMAC do corpo com o mesmo segredo configurado.

## Boas práticas

- **Sempre valide a assinatura/segredo dentro do handler** — a ausência do `loginFilter` só remove a exigência de sessão Sankhya, não substitui autenticação alguma.
- **Não reaproveite a sessão HTTP do Sankhya** dentro desse tipo de servlet — o chamador não tem (nem pode ter) uma sessão de usuário logado; toda a identidade/autorização vem da validação da assinatura.
- **Abra sua própria `JapeSession`/transação** ao processar o payload (`JapeSession.open()` + `execWithTX`, ver `jape-conceitos.md` da skill `sankhya-backend`) — não existe transação ambiente automática para um servlet HTTP puro.
- **Rejeite corpos malformados/replay** cedo — valide tamanho, content-type e, se o provedor externo suportar, um timestamp/nonce para mitigar replay attacks.
- **Não exponha esse mecanismo "por acidente"** em outros servlets do add-on — sempre confira explicitamente se o novo `url-pattern` deveria ou não estar coberto por `loginFilter` antes de registrar.
