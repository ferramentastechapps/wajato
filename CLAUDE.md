# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Overview

WaJato is a WhatsApp mass messaging and CRM platform with intelligent anti-ban protection. Sistema roda localmente via Cloudflare Tunnel, integra Evolution API (Go version) para múltiplas conexões WhatsApp, e usa filas BullMQ para processamento assíncrono.

## Architecture

### Core Stack
- **Frontend/Backend**: Next.js 16 (App Router) com React 19
- **Database**: PostgreSQL via Prisma ORM
- **Queue**: BullMQ + Redis (IORedis)
- **WhatsApp**: Evolution API Go (container Docker `wajato-evolution`)
- **AI**: Google Gemini Flash 2.0 para chatbot e processamento NL

### Key Components

**Workers (Background Processing):**
- `message-worker.ts`: Processa fila de envio de mensagens de campanhas
- `warmup-worker.ts`: Executa campanhas de aquecimento de chips (gradual messaging)
- `warmup-pool-worker.ts`: Gerencia pools de aquecimento compartilhados
- `scheduler-worker.ts`: Auto-healing de campanhas pausadas, cleanup de QR codes expirados

**Core Libraries (`src/lib/`):**
- `chip-router.ts`: Roteador inteligente que seleciona melhor chip disponível para envio (considera saúde, limites, aquecimento)
- `evolution.ts`: Client Evolution API (cria instâncias, envia mensagens, gerencia QR codes)
- `chatbot-processor.ts`: Processador de mensagens recebidas com IA contextual por empresa
- `warmup-ai.ts`: Geração de mensagens naturais para aquecimento via Gemini
- `sent-messages-cache.ts`: Cache Redis de mensagens enviadas (evita duplicatas, rastreia conversas)
- `proxy-healer.ts`: Monitora e reconecta automaticamente chips com proxy

**Data Models (Prisma):**
- `WhatsAppInstance`: Chips WhatsApp com saúde, limites diários, proxy, estado de aquecimento
- `Campaign`: Disparos em massa com targeting (groups/segments), rate limiting, horários permitidos
- `WarmupCampaign`: Campanhas de aquecimento graduais (FOUNDATION → EXPANSION → MATURED)
- `WarmupPool`: Pools compartilhados de aquecimento entre múltiplos chips
- `Contact`: Contatos com opt-out global, tags, notes, CRM stage
- `Proxy`: Proxies HTTP/SOCKS5 cadastrados para rotação anti-ban
- `Company`: Multi-tenancy com agente IA customizado por empresa

### Anti-Ban Protection System

Sistema possui múltiplas camadas de proteção:

1. **Warmup System**: Chips novos passam por aquecimento de 7-30 dias antes de campanhas (mensagens graduais, conversas naturais via IA)
2. **Chip Router**: Distribui envios entre chips saudáveis, respeita limites diários/horários, bloqueia chips degradados
3. **Rate Limiting**: 200 msgs/dia por chip (randomizado ±5%), 60 msgs/hora sliding window, pausas entre lotes
4. **Proxy Rotation**: Cada chip pode ter proxy dedicado (evita detecção de múltiplos números no mesmo IP)
5. **Message Variation**: Templates com variantes rotativas (spintax), delays randomizados entre envios
6. **Unreplied Protection**: Pausa chip automaticamente se enviar N mensagens seguidas sem resposta

## Common Commands

### Development
```bash
npm run dev          # Next.js dev server (porta 3000)
npm run build        # Build produção
npm run start        # Produção (após build)
npm run lint         # ESLint flat config
npm run format       # Prettier write
```

### Database
```bash
npx prisma generate              # Gera Prisma Client após schema changes
npx prisma db push              # Aplica schema ao DB sem migração (dev)
npx prisma migrate dev          # Cria e aplica migração
npx prisma studio               # GUI do banco
npx prisma db seed              # Seed inicial (cria admin, stages CRM)
```

### Process Management (PM2 on Windows)

**IMPORTANTE**: No Windows, PM2 falha ao executar `npm start` ou scripts bash. Usar `node` direto:

```bash
# Parar processo travado na porta 3000
netstat -ano | findstr :3000
taskkill //F //PID <PID>

# Iniciar Next.js (correto no Windows)
pm2 start node --name wajato-web -- node_modules/next/dist/bin/next start

# Workers
pm2 start tsx --name wajato-worker -- src/workers/message-worker.ts
pm2 start tsx --name wajato-warmup -- src/workers/scheduler-worker.ts

# Status
pm2 status
pm2 logs wajato-web --lines 50
pm2 restart wajato-web
```

Ver `c:/Users/jotas/.claude/projects/c--Users-jotas-wajato/memory/pm2-restart-wajato.md` para detalhes.

### Docker (Evolution API)
```bash
docker compose up -d              # Sobe PostgreSQL, Redis, Evolution
docker logs wajato-evolution      # Logs Evolution API
docker exec -it wajato-db psql -U wajato -d wajato_db  # Acesso direto ao DB
```

## Code Patterns

### API Routes (Next.js App Router)
Todos endpoints em `src/app/api/`. Autenticação via JWT em cookie `auth-token` (checked via `src/lib/auth.ts`).

### Queue Jobs
Jobs criados via `src/lib/queue.ts`. Processados por workers correspondentes. Sempre usar `removeOnComplete: { count: 50 }` para evitar crescimento infinito do Redis.

### Evolution API Integration
Usar `src/lib/evolution.ts` client. Cada instância tem token próprio (`wajato_token_<name>`). API key global: `process.env.EVOLUTION_API_KEY`.

### Chatbot IA
Memória de conversa em `src/lib/chatbot-memory.ts` (sliding window). Contexto empresarial em `Company` model. Processamento em `chatbot-processor.ts` com Gemini Flash 2.0.

### Chip Health Tracking
`chip-router.ts` calcula score de saúde (0-100) baseado em: taxa de entregas, bloqueios, mensagens não respondidas, tempo desde última mensagem. Score < 40 = chip pausado automaticamente.

## Important Notes

- Sistema usa **opt-out global**: se contato marca opt-out, nenhuma campanha envia (verificado em `chip-router.ts`)
- **Chips devem ser reconectados após reiniciar PC/Docker**: Evolution API perde sessões em memória, precisa re-parear via QR ou código
- **Proxies no formato**: `http://user:pass@host:port` ou `socks5://user:pass@host:port`
- **Warmup obrigatório**: chips sem aquecimento completo (`warmupStage !== 'MATURED'`) não são usados em campanhas (exceto se `allowCampaigns` manual)
- **Multi-company**: Chatbot usa config da empresa vinculada ao chip. Sem vínculo, usa config global default

## Environment Variables

Ver `.env`:
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis para filas BullMQ
- `EVOLUTION_API_KEY`: Chave global Evolution API (deve ser igual em docker-compose.yml)
- `GOOGLE_AI_API_KEY`: Gemini API key para chatbot
- `JWT_SECRET`: Secret para tokens de autenticação
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth Google
