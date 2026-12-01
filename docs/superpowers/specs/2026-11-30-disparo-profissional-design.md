# WaJato: disparo em massa profissional com agente de IA por empresa

Data: 30/11/2026

## Intenção

O dono usa o WaJato sozinho, com várias empresas próprias, para disparar mensagens no WhatsApp:

- **IPTV:** a mensagem pede para a pessoa responder no privado. O agente de IA atende e gera o teste grátis no painel (Sigma, Zuxo etc.).
- **Achadinhos:** divulga listas de canais e grupos de achadinhos. O destino ainda não está definido. Pode ser entrar no grupo ou visitar um site.

O dono está começando com pouco volume e quer crescer aos poucos. "Profissional" aqui quer dizer três coisas: disparar sem tomar ban, não cair no meio do caminho, e saber se o disparo deu resultado. Hoje o sistema só mostra que a mensagem foi entregue.

O que cada agente faz é definido pela base de conhecimento da empresa. O agente não tem papel fixo no código.

## Objetivos

1. Quem responde a uma campanha é atendido pelo agente da empresa daquela campanha. Cada empresa usa só os próprios templates, regras e agente. Os chips são compartilhados.
2. Diminuir o risco de ban, seguindo o plano `docs/superpowers/plans/2026-11-27-anti-ban-improvements.md`.
3. Reconectar sozinho o chip que cair.
4. Mostrar o resultado de cada campanha.
5. Tirar do código a lógica fixa de IPTV, para o agente depender só da configuração da empresa.

## Fora do escopo agora

- Vender o sistema para outras empresas: cadastro de clientes de fora, planos, cobrança e limites por plano.
- Papel de superadmin. O dono é o ADMIN de tudo.
- Capacidade para milhares de envios por hora (vários workers, sharding).

## O que seria um fracasso

- O agente de uma empresa responde com o conhecimento de outra, por exemplo oferecer IPTV para quem respondeu à campanha de achadinhos.
- Uma mudança quebra o fluxo de IPTV que funciona hoje: resposta, agente e teste grátis.
- Uma mudança perde dados existentes: contatos, campanhas, chips conectados ou sessões da Evolution.

## Estado atual

Isto foi levantado no código em 30/11/2026.

- **Stack:** Next 16.2, Prisma com Postgres, BullMQ com Redis, Evolution Go (com fallback para Evolution Node) e PM2 com os processos `wajato-web` e `wajato-worker`.
- **Onde roda:** no PC do dono, exposto em `https://wajato.ftech-apps.com.br` por um túnel do Cloudflare (cloudflared). Se o PC desligar ou entrar em suspensão, os envios param e os chips caem.

### O disparo já tem

- Fila com intervalo aleatório entre mensagens e pausa a cada lote.
- Janela de horário permitido.
- Variação de texto e mensagem de abertura ("hook").
- Limite diário por chip, com variação aleatória.
- Escolha de chip pela pontuação de saúde.
- Pausa automática quando a taxa de falha passa de 35%.
- Retomada da campanha depois de reiniciar o servidor (auto-healer a cada 30s).
- Opt-out e aquecimento entre chips com IA.

### Problemas

- **Mistura entre empresas:**
  - `Template`, `ChatbotRule`, `ContactGroup`, `ContactSegment`, `CrmStage`, `WarmupCampaign` e `WarmupPool` não têm `companyId`.
- **Desconexão:** `scheduler-worker.ts` (InstanceHealer) só marca o chip como DISCONNECTED. Nada tenta reconectar.
- **Resultado:** não existe registro de resposta, teste gerado ou clique ligado à campanha.
- **Agente:** `src/lib/sigma-agent.ts` e `chatbot-processor.ts` têm lógica fixa de CineON, Zuxo, MSX e Sigma.

### Segurança

Isto foi feito em 30/11/2026, antes deste documento.

- O arquivo `src/proxy.ts` passou a exigir login em todas as rotas `/api`. As exceções são login, logout, Google, health, o webhook do Sigma (que tem HMAC) e o GET de uploads.
- `/api/webhook` recusa pedidos que chegam pelo Cloudflare.
- As chaves padrão saíram do código e do `docker-compose.yml`.
- As portas do Postgres, do Redis e da Evolution ficaram presas em 127.0.0.1.
- O GET de uploads agora bloqueia `../` no nome do arquivo.

Pendências de segurança:

- Trocar o `EVOLUTION_API_KEY` do `.env`, que ainda usa o valor padrão antigo.
- O token de instância ainda dá para deduzir pelo nome da instância (`evolution.ts` `getInstanceToken`).
- Dentro do sistema, qualquer usuário logado ainda acessa os dados de qualquer empresa. Isso só importa quando houver outros usuários. Hoje só o dono usa.

## Decisões do dono

- Por enquanto, só o dono usa o sistema, com as empresas dele.
- O volume começa pequeno e cresce aos poucos.
- O papel do agente vem da base de conhecimento de cada empresa.
- O sistema continua no PC, com o Cloudflare na frente. A VPS fica para outros sistemas.
- Opt-out vale para todas as empresas. Quem pedir para sair não recebe mais nenhuma mensagem, de nenhuma empresa. Isso já funciona assim hoje, porque `Contact.optOut` é um campo único por contato. A regra precisa continuar valendo depois da separação.
- Os chips não pertencem a nenhuma empresa. O dono pode apagar e reconectar chips se isso ajudar no trabalho.
- Os mesmos contatos servem para várias empresas. O fluxo de hoje: extrair contatos de grupos de achadinhos, oferecer IPTV e, depois, oferecer o grupo de achadinhos e o site para os mesmos contatos.

## Partes do trabalho

Esta é a ordem sugerida. Cada parte pode ir para produção sozinha.

### 1. Separar as empresas

- Dados do banco em 30/11/2026:
  - Existem 2 empresas: "Minha Empresa" (`isDefault`) e CineON, que é a empresa de IPTV. Zuxo e MSX são apps que fazem parte do fluxo da CineON. Eles não são empresas.
  - No banco, os chips bernardo, caio, carolina e michelle aparecem ligados à CineON. Isso deixa de importar, como está explicado abaixo.
  - As 2 campanhas existentes são da CineON.
  - Há 1840 contatos, nenhum com opt-out.
  - A empresa de achadinhos ainda não existe. O dono vai criá-la pela tela.
- Adicionar `companyId` (que pode ficar vazio) em `Template`, `ChatbotRule`, `CrmStage`, `WarmupCampaign` e `WarmupPool`.
- `ContactGroup` e `ContactSegment` continuam compartilhados e não recebem `companyId`, porque a lista de contatos é uma só. Uma campanha de qualquer empresa pode usar qualquer grupo.
- Preencher os dados que já existem por uma migração. Onde não for possível deduzir a empresa, o registro fica vazio e passa a valer como "global", como hoje.
- Decisão do dono (01/12): o chip não tem empresa. Qualquer chip envia campanha de qualquer empresa. Quando cria a campanha, o dono escolhe a empresa. É essa empresa que responde quando alguém manda mensagem.
  - O `chip-router` continua sem filtro por empresa.
  - A empresa deixa de aparecer na tela de chips. O campo `WhatsAppInstance.companyId` é ignorado pela lógica de resposta. Pode ser removido depois, se não houver outro uso.
  - A tela de campanha passa a exigir a escolha da empresa. Hoje, `Campaign.companyId` pode ficar vazio.
- O agente e as regras de palavra-chave usam só os dados da empresa resolvida em `chatbot-processor.ts`, mais os registros globais.
- Contatos continuam compartilhados entre empresas. `Contact.phone` segue único no banco inteiro. O mesmo contato recebe campanhas de empresas diferentes, uma depois da outra.
- O agente escolhe a empresa pela última campanha enviada a esse contato. Ele usa o último `MessageLog` enviado ao telefone, e a empresa vem de `Campaign.companyId`.
  - A campanha que vale é a última enviada ao contato por qualquer chip, não só pelo chip que recebeu a resposta.
  - O `companyId` do contato e o do chip deixam de decidir a empresa.
  - Mudar a ordem em `chatbot-processor.ts` (linhas 210-254). O override por campanha que já existe continua valendo primeiro.
  - Decisão do Claude: se o mesmo contato recebeu IPTV ontem e achadinhos hoje, a resposta vai para achadinhos, porque vale a campanha mais recente.
- Decisão do Claude: templates, regras de palavra-chave, estágios de CRM e aquecimentos que já existem passam para a CineON, porque até 30/11 só houve disparo de IPTV. Assim, as regras de IPTV não respondem contatos de achadinhos. O dono confere a lista depois da migração.
- Decisão do Claude: a última opção de fallback da empresa, que hoje é `isDefault` ou a primeira empresa, continua existindo. Ela vale para quem manda mensagem sem nunca ter recebido uma campanha. Isso garante que o agente da CineON siga respondendo como faz hoje.
- Nas telas, adicionar o filtro ou seletor de empresa onde ele faltar: templates, regras, grupos, segmentos, CRM e aquecimento.

### 2. Anti-ban e reconexão

- Executar o plano de 27/11, que ainda não foi feito:
  - salvar o contato no chip antes de enviar;
  - simular digitação, com 60ms por caractere, entre 1s e 8s;
  - travar o envio quando o chip atinge o limite diário.

  Os testes do plano estão em Jest, mas o projeto usa vitest. Os testes precisam ser convertidos.
- Fazer o InstanceHealer tentar reconectar o chip caído, com espera crescente: 1, 5 e 15 minutos, no máximo 3 tentativas.
- Se a reconexão exigir um novo QR code, o sistema para de tentar. Ele sabe disso quando a Evolution gera QR em vez de conectar, como aconteceu com a carolina em 01/12. O chip fica marcado "precisa de QR".
- Decisão do Claude: o aviso aparece na lista de notificações que já existe. Essa lista é calculada em `src/app/api/notifications/route.ts`, a partir dos chips DISCONNECTED, e não existe tabela de notificações. Fica fora do escopo um alerta por WhatsApp para o dono.
- A reconexão também precisa rodar quando o worker inicia. Se a Evolution ou o PC reiniciar, os chips com sessão salva voltam sem ação manual. Em 01/12, isso foi feito à mão com `POST /instance/connect`, usando o token de cada instância.
- Enquanto o chip estiver desconectado, o `chip-router` já não o escolhe. Confirmar isso.

### 3. Medir resultados

- **IPTV:** mostrar o funil por campanha: enviadas, entregues, responderam, pegaram teste e pagaram.
  - "Respondeu" é a primeira mensagem do contato depois do envio da campanha. O webhook já recebe essa mensagem.
  - "Pegou teste" vem da criação do teste pelo agente.
  - "Pagou" é uma `Subscription` com o mesmo `phone` do contato, com `status = 'active'` e criada ou ativada depois do envio da campanha.
  - Decisão do Claude: o webhook do Sigma hoje só confere a assinatura e não trata nenhum evento. Por isso, tratar eventos do Sigma fica fora do escopo. "Pagou" depende do status que já é marcado hoje na `Subscription`.
  - Fica a cargo do builder ligar cada evento à campanha. Uma opção é usar o último `MessageLog` enviado ao contato.
- **Achadinhos:** criar um link curto próprio, `/r/<código>`, que registra o clique e redireciona.
  - Esse link fica fora do login, como exceção no `src/proxy.ts`.
  - O template pode usar `{link:<url>}`, e o envio troca isso por um link único por contato e campanha.
  - O destino (grupo ou site) é só a URL configurada.
- Mostrar os números na tela da campanha, e um resumo por empresa no dashboard.

### 4. Agente sem lógica fixa

- Mapear tudo o que `sigma-agent.ts` e `chatbot-processor.ts` fazem de forma fixa para CineON, Zuxo, MSX e Sigma.
- Levar isso para a configuração da empresa: `ChatbotConfig.flowScript`, `trialPanelConfig` e `agentMedia`, que já existem.
- A geração de teste continua sendo feita por código, porque precisa chamar a API do painel. O que muda é que ela só é ativada quando a empresa tem essa integração configurada.
  - Decisão do Claude: as credenciais do Sigma continuam no `.env` (`SIGMA_API_TOKEN`), em uma conta só. Cada empresa liga ou desliga o uso dessa conta por uma chave no `trialPanelConfig`. Não serão guardadas credenciais por empresa no banco.
- **Critério:** o fluxo de IPTV continua igual para a empresa que o usa hoje. Uma empresa de achadinhos com outra base de conhecimento não recebe nada de IPTV.

## Fica a critério do builder

- Detalhes de UI, nomes de campos e formato das migrações. As migrações não podem apagar dados, e é preciso fazer backup antes de cada uma.
- Como ligar resposta e teste à campanha.
- A biblioteca ou o formato do código do link curto.

## Como verificar

- Rodar `npx vitest run` e `npm run build`, que precisam passar. Atenção: `next.config.ts` tem `ignoreBuildErrors: true`, então rodar também `npx tsc --noEmit`.
- Para cada parte, escrever um teste do comportamento principal:
  - quem respondeu recebe o agente da empresa da última campanha que recebeu;
  - a reconexão para depois de 3 tentativas;
  - o link curto conta o clique e redireciona;
  - o agente de uma empresa sem integração não gera teste.
- Fazer um teste manual de ponta a ponta do fluxo de IPTV depois das partes 1 e 4.
