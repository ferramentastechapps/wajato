# Disparo Profissional com Agente por Empresa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each company (CineON for IPTV, a future achadinhos company) answers with its own agent, rules and templates over a shared pool of chips and contacts. Chips reconnect by themselves. The pending anti-ban plan ships. Each campaign shows its result: replies, trials and payments for IPTV, clicks for achadinhos.

**Architecture:** Chips have no company. The campaign carries `companyId`, and the agent resolves the company from the contact's most recent campaign `MessageLog`. Templates, rules, CRM stages and warmups get a nullable `companyId`, where empty means global. Reconnection runs inside the existing InstanceHealer loop in `scheduler-worker.ts`. Clicks go through a new public route `/api/r/<code>` backed by a `ClickLog` table. Trial creation runs only for companies whose `ChatbotConfig.trialPanelConfig` enables it.

**Tech Stack:** TypeScript, Next.js 16 App Router, Prisma 6 + PostgreSQL (schema applied with `prisma db push`), BullMQ + Redis, Evolution Go (with Evolution Node fallback), vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-disparo-profissional-design.md`

## Global Constraints

- No new npm dependencies.
- Schema changes only add nullable columns, columns with defaults, or new tables. The project applies its schema with `npx prisma db push --skip-generate` (see `deploy.sh:24`). Data backfills go in a flat SQL file under `prisma/migrations/`, following the existing files there (for example `add_optout_to_contact.sql`).
- Before every schema change, back up the database: `docker exec wajato-db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > backups/wajato-$(date +%Y%m%d-%H%M).sql`. Create `backups/` and add it to `.gitignore`.
- Run vitest from an uppercase-drive path: `powershell -NoProfile -Command "Set-Location 'C:\Users\jotas\wajato'; npx vitest run <files>"`. From `c:\...`, every file fails with "Vitest failed to find the runner".
- Baseline is 7 passing files with 69 tests. Three Sigma files fail with "No test suite found". That failure is pre-existing and out of scope.
- `next.config.ts` has `ignoreBuildErrors: true`, so every task ends with `npx tsc --noEmit`, and that run must show 0 errors.
- Tests mock `../prisma`, `../redis` and `../evolution` with `vi.mock`, following `src/lib/__tests__/company-chatbot.test.ts`. No test touches the real database.
- Do not touch `Contact.phone` (stays globally unique), `ContactGroup`, `ContactSegment`, or `chip-router.ts` company filtering. Contacts, groups and chips stay shared across companies.
- Opt-out stays global: `Contact.optOut` blocks every company.
- Evolution calls use the existing `evolutionClient` and `evolutionApi.getInstanceToken(name)` header pattern in `src/lib/evolution.ts`. They try the Go path first, then fall back to the Node path on 404.
- "Global" means `companyId: null`. A company-scoped query is `where: { OR: [{ companyId }, { companyId: null }] }`.

## Review Focus

- **A brand-new company with no `ChatbotConfig` row and no campaigns yet.** `resolveCompany` and `resolveChatbotConfig` must fall back to the default company and the `global` config, and must not throw. This is covered by a test in Task 2.
- **A cold inbound contact, who never received a campaign.** That contact must still resolve to the `isDefault` company, exactly as today. This is covered by a test in Task 2.
- **The same contact gets IPTV yesterday and achadinhos today, then replies.** The achadinhos agent must answer, and IPTV rules must not fire. This is covered by a test in Task 2.
- **The AI emits `[[SIGMA_ACTION:CREATE_TRIAL]]` for a company without trial integration.** `createTrialForLead` must not run, and the tag must not leak into the reply. This is covered by a test in Task 6.
- **`/api/r/<code>` is public.** An unknown code returns 404 as plain text. A repeated click still redirects and keeps the first `clickedAt`. A stored URL that is not `http(s)` is refused. This is covered by tests in Task 5.

---

### Task 1: Schema — company scoping, reply/click tracking, reconnect state

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/2026-12-01_company_scoping_backfill.sql`
- Modify: `.gitignore` (add `backups/`)

**Interfaces:**
- Produces:
  - `companyId: string | null`, with a relation to `Company` and `onDelete: SetNull`, on `Template`, `ChatbotRule`, `CrmStage`, `WarmupCampaign` and `WarmupPool`.
  - `MessageLog.repliedAt: Date | null`.
  - `WhatsAppInstance.reconnectAttempts: number` (default 0), `lastReconnectAt: Date | null`, and `needsNewQrCode: boolean` (default false).
  - A new model `ClickLog { id, code @unique, url, campaignId?, contactId?, clickedAt?, createdAt }`, with an index on `campaignId`, `onDelete: SetNull` relations to `Campaign` and `Contact`, and back-relations `clickLogs ClickLog[]`.
  - Back-relations on `Company`: `templates`, `chatbotRules`, `crmStages`, `warmupCampaigns`, `warmupPools`.

- [ ] **Step 1: Back up the database** with the command in Global Constraints. Expected: a non-empty `.sql` file in `backups/`.
- [ ] **Step 2: Edit `prisma/schema.prisma`** with the fields above. Copy the relation style of `Campaign.companyId`. `ChatbotRule.trigger` and `CrmStage.name` keep `@unique`. Two companies sharing a trigger word is out of scope.
- [ ] **Step 3: Apply it.** Run `npx prisma db push --skip-generate && npx prisma generate`. Expected: "Your database is now in sync", and no data-loss warning. If Prisma warns about data loss, stop.
- [ ] **Step 4: Write and run the backfill SQL.** In `2026-12-01_company_scoping_backfill.sql`, write one `UPDATE "<Table>" SET "companyId" = (SELECT id FROM "Company" WHERE name = 'CineON') WHERE "companyId" IS NULL;` for each of the 5 tables. Run it with `docker exec -i wajato-db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < prisma/migrations/2026-12-01_company_scoping_backfill.sql`. Expected: `UPDATE 2` for Template, `UPDATE 0` for ChatbotRule, and `UPDATE 6` for CrmStage. Those counts match the data on 2026-11-30. Warmup counts can be anything.
- [ ] **Step 5: Run `npx tsc --noEmit`.** Expected: 0 errors.
- [ ] **Step 6: Commit** `prisma/schema.prisma`, the SQL file and `.gitignore` with the message `feat(schema): companyId em templates/regras/CRM/aquecimento, repliedAt, ClickLog e estado de reconexao`.

---

### Task 2: Agent answers as the company of the contact's last campaign

**Files:**
- Modify: `src/lib/chatbot-processor.ts`. This covers `resolveCompany` (lines 195-240), `resolveChatbotConfig` (lines 247-290), the rules query (lines 379-382), and the two call sites at lines 345, 367 and 467.
- Modify: `src/app/api/webhook/route.ts`. Change the opt-out `companyName` lookup (lines 393-410). Drop the `contactCompanyId` lookup before `handleChatbotIncoming` (lines 550-560). Set `repliedAt` (see Step 5).
- Test: `src/lib/__tests__/resolve-company.test.ts` (new)

**Interfaces:**
- Produces: `export async function resolveCompany(contactRecord: any, overrideCompanyId?: string | null): Promise<Company | null>`. It is now exported, and the `instanceName` parameter is removed. Its order:
  1. `overrideCompanyId`.
  2. The company of the most recent `MessageLog` with a non-null `sentAt` for `contactRecord.id`, ordered by `sentAt` descending, where `campaign.companyId` is not null.
  3. The `isDefault` company.
  4. The first company by `createdAt`.
- Produces: `async function resolveChatbotConfig(companyId?: string | null)`. It returns that company's `ChatbotConfig`, or the `global` row (created if missing, as today).
- In `handleChatbotIncoming`, the company is resolved once, at the start of the try block. That single result feeds the config lookup, the rules lookup, the opt-in message and the knowledge section.
- The rules query becomes `where: { isActive: true, OR: [{ companyId: company?.id }, { companyId: null }] }`.

- [ ] **Step 1: Write the failing tests** in `resolve-company.test.ts`. Mock `prisma` the way `company-chatbot.test.ts` does.
  - `it('prefers the most recent campaign company over contact.companyId')`: set `contactRecord = { id: 'c1', companyId: 'A' }`, and have `messageLog.findFirst` return `{ campaign: { company: { id: 'B' } } }`. Expect `resolveCompany(contactRecord)` to resolve to `id === 'B'`.
  - `it('falls back to the isDefault company for a contact with no campaign')`: have `messageLog.findFirst` return `null` and `company.findFirst` return `{ id: 'DEF' }`. Expect `id === 'DEF'`.
  - `it('override wins over last campaign')`: call `resolveCompany({ id: 'c1' }, 'X')` with `company.findUnique` returning `{ id: 'X' }`. Expect `id === 'X'`, and expect `messageLog.findFirst` not to be called.
  - `it('uses only the resolved company rules plus global rules')`: drive `handleChatbotIncoming`, and assert that `chatbotRule.findMany` was called with `where.OR` equal to `[{ companyId: 'B' }, { companyId: null }]`.
  - `it('new company without ChatbotConfig falls back to global config')`: have `chatbotConfig.findUnique({ where: { companyId } })` return `null`. Expect the `global` row to be used, and nothing to throw.
- [ ] **Step 2: Run them.** Expected: FAIL, because `resolveCompany` is not exported.
- [ ] **Step 3: Implement** the Interfaces above. Keep the existing try/catch and `logger.warn`.
- [ ] **Step 4: Update the webhook.** Make the opt-out `companyName` lookup call `resolveCompany(contactRow)` instead of `contact.company`. Call `handleChatbotIncoming(phone, messageText, instanceName)` with no `companyId` option. Remove the code that writes `Contact.companyId` from the instance company at lines 266-306, because chips no longer carry company meaning.
- [ ] **Step 5: Record replies.** In the webhook, at the same point where `handleChatbotIncoming` is called (non-hook inbound message from a contact), run `prisma.messageLog.updateMany({ where: { contact: { phone }, sentAt: { not: null }, repliedAt: null }, data: { repliedAt: new Date() } })`. Also set `repliedAt` in the hook-reply branch at line 497, next to `hookRepliedAt`.
- [ ] **Step 6: Run the new file plus `chatbot-processor.test.ts` and `company-chatbot.test.ts`.** Expected: all pass. Update the old tests only where they asserted the removed instance-company priority.
- [ ] **Step 7: Run `npx tsc --noEmit`.** Expected: 0 errors.
- [ ] **Step 8: Commit** with the message `feat(agente): empresa da resposta = empresa da ultima campanha recebida; regras por empresa`.

---

### Task 3: Screens — company on campaigns, templates and rules; none on chips

**Files:**
- Modify: `src/app/api/campaigns/route.ts:91-110`. Remove the default-company fallback.
- Modify: `src/app/api/templates/route.ts` and `src/app/api/chatbot/rules/route.ts`. GET accepts `?companyId=` and filters with the global `OR`. POST accepts an optional `companyId`.
- Modify: `src/app/campaigns/page.tsx`. Add a required company select, and list only that company's templates plus global ones.
- Modify: `src/app/templates/page.tsx`, `src/app/chatbot/page.tsx`, `src/app/crm/page.tsx` and `src/app/warmup/page.tsx`. On each, add a company select when creating, and a company column in the list. Their APIs (`crm/stages`, `warmup`, `warmup/pools`) accept an optional `companyId` on create, the same way templates do.
- Modify: `src/app/connections/page.tsx:1371` and the handler `handleUpdateInstanceCompany` at line 427. Remove the company selector from each chip card.
- Test: `src/app/api/campaigns/__tests__/company-required.test.ts` (new)

**Interfaces:**
- Produces: `POST /api/campaigns` without `companyId` returns `400` with `{ message: 'Escolha a empresa da campanha' }`. Use the same response key as the route's other errors.
- Produces: `GET /api/templates?companyId=X` and `GET /api/chatbot/rules?companyId=X` return rows where `companyId` is X or null. Without the parameter they return everything, as today.

- [ ] **Step 1: Write the failing test.** Mock `getSessionUser` to return a user, and mock `prisma`. Write `it('rejects a campaign without companyId')`: POST a valid body with no `companyId`, and expect `status === 400` and `campaign.create` not to be called.
- [ ] **Step 2: Run it.** Expected: FAIL with status 200 or 201.
- [ ] **Step 3: Implement** the API changes.
- [ ] **Step 4: Implement** the screen changes. Reuse the select markup already on each page. The list of companies comes from `GET /api/companies`.
- [ ] **Step 5: Run the test, then `npx tsc --noEmit`.** Expected: PASS, and 0 errors.
- [ ] **Step 6: Commit** with the message `feat(telas): empresa obrigatoria na campanha, empresa em templates/regras, sem empresa no chip`.

---

### Task 4: Anti-ban — typing delay and daily-limit gate

This task covers the 2026-11-27 plan, with its tests ported from Jest to vitest. **It drops `saveContactOnChip`.** Evolution Go exposes no route that creates a contact: its contact-related routes are `/user/check`, `/user/contacts`, `/user/info` and `/send/contact`, checked on 2026-12-01. The Node fallback is not in use. Record this in the commit message.

**Files:**
- Modify: `src/lib/evolution.ts`. Add `computeTypingDelay`. Change `sendTextMessage` (line 400).
- Modify: `src/workers/message-worker.ts`. Export the processor. Add the gate after line 331.
- Test: `src/lib/__tests__/typing-delay.test.ts` (new) and `src/workers/__tests__/daily-limit-gate.test.ts` (new)

**Interfaces:**
- Produces: `export function computeTypingDelay(text: string): number`, which returns `Math.min(8000, Math.max(1000, text.length * 60))`.
- Produces: `sendTextMessage(instanceName, phone, text, delay?: number, quoted?)`. The default `1200` is removed, and the effective delay is `delay ?? computeTypingDelay(text)`.
  - Go path: first call `POST /message/presence` with body `{ number, state: 'composing', isAudio: false }` and the instance token header. This route and body were verified on 2026-12-01. Then wait for the delay, then call `/send/text`. If the presence call fails, log it and send anyway.
  - Node path: send `options.delay` with the effective delay.
- Produces: `export async function processMessageJob(job: Job<MessageJobData>): Promise<void>`. This is the former inline `Worker` callback, with its body unchanged.
- Gate: after `activeInstanceName` is chosen at line 331, read that chip's `dailyMsgCount`, `dailyLimitToday` and `maxDailyLimit` with `findUnique`. The cap is `dailyLimitToday || maxDailyLimit || 200`, the same as `chip-router.ts:66`. If `dailyMsgCount >= cap`, log a warning, call `queueMessage({ messageLogId, campaignId, contactId, phone }, 60_000)`, and return without sending.

- [ ] **Step 1: Write the failing tests.**
  - `computeTypingDelay('')` returns `1000`.
  - `computeTypingDelay('a'.repeat(50))` returns `3000`.
  - `computeTypingDelay('a'.repeat(200))` returns `8000`.
  - In `daily-limit-gate.test.ts`, `it('reschedules without sending when the chip is at its cap')`:
    - Mock prisma so the job reaches chip selection.
    - Mock `getNextWhatsAppInstance` to return `'chipA'`.
    - Mock `whatsAppInstance.findUnique` to return `{ dailyMsgCount: 200, dailyLimitToday: 200, maxDailyLimit: 200 }`.
    - Expect `evolutionApi.sendTextMessage` not to be called.
    - Expect `queueMessage` to be called with `expect.objectContaining({ messageLogId })` and `60_000`.
- [ ] **Step 2: Run them.** Expected: FAIL, because neither export exists yet.
- [ ] **Step 3: Implement** the Interfaces above. Importing `message-worker.ts` starts a BullMQ `Worker` and pulls in the other workers. In the test, mock `bullmq`, `./warmup-worker`, `./warmup-pool-worker` and `./scheduler-worker` with `vi.mock`.
- [ ] **Step 4: Check the callers.** Run `grep -rn "sendTextMessage(" src`. The callers that pass an explicit delay are `chatbot-processor.ts:718,721,723`, and they keep working. The callers that relied on the 1200 default now get the proportional delay, which is the intended change.
- [ ] **Step 5: Run both test files, then `npx tsc --noEmit`.** Expected: PASS, and 0 errors.
- [ ] **Step 6: Commit** with the message `feat(anti-ban): digitacao proporcional (60ms/char, 1-8s) no Go e Node + trava de limite diario; saveContactOnChip descartado (Evolution Go sem rota)`.
- [ ] **Step 7: Mark the old plan as done.** In `docs/superpowers/plans/2026-11-27-anti-ban-improvements.md`, add one line at the top saying it was executed by this plan, Task 4, without `saveContactOnChip`. Commit that change.

---

### Task 5: Automatic chip reconnection

**Files:**
- Modify: `src/lib/evolution.ts`. Add `reconnectInstance`.
- Modify: `src/workers/scheduler-worker.ts:394-443`. Export `syncWhatsAppInstancesWithEvolution`, and add the reconnect branch.
- Modify: `src/app/api/notifications/route.ts`. Add a "needs QR" notification.
- Modify: wherever a fresh QR or pairing connect succeeds, which is the webhook `CONNECTION_UPDATE` handler at `webhook/route.ts:673`. Reset `needsNewQrCode: false, reconnectAttempts: 0` when the state is open.
- Test: `src/workers/__tests__/instance-reconnect.test.ts` (new)

**Interfaces:**
- Produces: `evolutionApi.reconnectInstance(instanceName: string): Promise<'connected' | 'needs_qr' | 'failed'>`.
  - It sends `POST /instance/connect` with body `{}` and header `apikey: getInstanceToken(name)`. On 2026-12-01 this route reconnected 4 chips with saved sessions.
  - It then waits 8 s and calls `GET /instance/status` with the same header.
  - `data.LoggedIn === true` means `'connected'`. `data.Connected === true` with `LoggedIn === false` means `'needs_qr'`. That is the state carolina showed: Evolution was generating QR codes.
  - Any thrown error means `'failed'`.
- Produces: `export async function syncWhatsAppInstancesWithEvolution(): Promise<void>`. Its closed-instance branch now does this:
  - **Skip:** if `needsNewQrCode` is true, or `reconnectAttempts >= 3`, keep only today's DISCONNECTED marking.
  - **Wait:** the backoff is `[60_000, 300_000, 900_000][reconnectAttempts]` ms (1, 5 and 15 minutes). If `lastReconnectAt` is set and less than the backoff has passed, skip this round.
  - **On `'connected'`:** set `status: 'CONNECTED'`, `reconnectAttempts: 0`, `lastReconnectAt: null` and `healthScore: max(current, 90)`. Do not set `allowCampaigns`: the user turns it back on, as today.
  - **On `'needs_qr'`:** set `needsNewQrCode: true` and `lastReconnectAt: now`.
  - **On `'failed'`:** increment `reconnectAttempts` and set `lastReconnectAt: now`.
  - `chip-router.ts:31` already filters on `status: 'CONNECTED'`, so a reconnecting chip never gets picked. No change is needed there.
  - The startup call at `scheduler-worker.ts:440` already runs this function when the worker boots, which covers "reconnect after the PC or Evolution restarts". Do not add a second call.
  - The function loops over each instance sequentially, so the 8 s wait per reconnect is acceptable for up to about 5 chips.
  - `shortcut: sequential reconnect blocks the 60s loop ~8s per chip, move to parallel Promise.all if chips > 6`
- Notifications: add a query for `needsNewQrCode: true` instances, using the same shape as the `disconnectedInstances` block. Use the title `Chip precisa de novo QR Code` and the description `A instância "<name>" perdeu a sessão. Conecte de novo em Conexões.`

- [ ] **Step 1: Write the failing tests.** Mock `../../lib/prisma` and `../../lib/evolution`. Mock `fetchInstances` to return one instance with `connectionStatus: 'close'`.
  - `it('reconnects a closed chip with attempts=0')`: when `reconnectInstance` resolves `'connected'`, expect an update with `status: 'CONNECTED'` and `reconnectAttempts: 0`.
  - `it('does not retry after 3 attempts')`: with `reconnectAttempts: 3`, expect `reconnectInstance` not to be called.
  - `it('respects backoff')`: with `reconnectAttempts: 1` and `lastReconnectAt` 2 minutes ago, expect `reconnectInstance` not to be called, because the backoff is 5 minutes.
  - `it('marks needsNewQrCode and stops')`: when the result is `'needs_qr'`, expect an update with `needsNewQrCode: true`. On a second sync call with that state, expect `reconnectInstance` not to be called.
  - `it('counts a thrown connect as a failed attempt')`: when the result is `'failed'`, expect an update with `reconnectAttempts: 1`.
- [ ] **Step 2: Run them.** Expected: FAIL. Mock `setInterval` with `vi.useFakeTimers()` so importing the module doesn't start the loops.
- [ ] **Step 3: Implement** the Interfaces above.
- [ ] **Step 4: Run the tests, then `npx tsc --noEmit`.** Expected: PASS, and 0 errors.
- [ ] **Step 5: Commit** with the message `feat(reconexao): healer reconecta chip com sessao salva (1/5/15 min, 3 tentativas) e avisa quando precisa de QR`.

---

### Task 6: Trial creation only for companies with trial integration

**Files:**
- Modify: `src/lib/chatbot-processor.ts:660-688`, which is the action block.
- Modify: `src/lib/panel-links.ts`. Add `sigmaFallbackEnabled?: boolean` to `TrialPanelConfig` (line 35).
- Modify: `src/lib/sigma-agent.ts:100-118`. `createTrialForLead` already tries the company panel links first and then falls back to the global Sigma account. Gate that fallback.
- Test: `src/lib/__tests__/trial-gating.test.ts` (new)

**Interfaces:**
- Produces: `export function isTrialEnabled(raw?: string | null): boolean` in `panel-links.ts`. It returns true when `parseTrialPanelConfig(raw)` has `plusUrl` or `smartplayBase`, or has `sigmaFallbackEnabled === true`.
- In `chatbot-processor.ts`, the `CREATE_TRIAL`, `CHECK_EXPIRY` and `RESYNC` actions run only when `isTrialEnabled(config.trialPanelConfig)` is true. Otherwise `actionResult` stays `''`. The tag is still stripped from the text, which already happens at line 666. `SEND_MEDIA` is untouched, since it already depends only on `agentMedia`.
- In `sigma-agent.ts`, the global Sigma account path at line 169 runs only if `parseTrialPanelConfig(raw)?.sigmaFallbackEnabled === true`. Otherwise it returns `{ success: false, message: 'Não consegui gerar o teste agora. Já chamo alguém da equipe pra te ajudar!' }`.
- **CineON compatibility:** CineON's config already has panel links. Its `trialPanelConfig` is 1007 characters long (checked on 2026-11-30). If CineON relied on the Sigma fallback, the backfill would need `sigmaFallbackEnabled: true`. Step 4 checks this.

- [ ] **Step 1: Write the failing tests.**
  - `isTrialEnabled(null)` returns false.
  - `isTrialEnabled('{"plusUrl":"https://x"}')` returns true.
  - `isTrialEnabled('{"sigmaFallbackEnabled":true}')` returns true.
  - `it('does not call createTrialForLead when the company has no trial config')`: follow the AI mock in `company-chatbot.test.ts`. Set `config.trialPanelConfig = null`. Make the AI response `'Já vou gerar [[SIGMA_ACTION:CREATE_TRIAL:tv]]'`. Spy on `createTrialForLead`. Expect it not to be called, and expect the sent text not to contain `[[`.
  - `it('calls createTrialForLead when the company has panel links')`: expect it to be called once.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces above.
- [ ] **Step 4: Check CineON before deploying.** Run `docker exec wajato-db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select \"trialPanelConfig\"::json ? 'plusUrl' p, \"trialPanelConfig\"::json ? 'smartplayBase' s from \"ChatbotConfig\" where \"companyId\" = (select id from \"Company\" where name='CineON');"`. If both values are `f`, add `"sigmaFallbackEnabled": true` to CineON's JSON through the chatbot screen before you deploy. Otherwise CineON loses trial creation.
- [ ] **Step 5: Run the tests plus the existing `chatbot-processor.test.ts` and `company-chatbot.test.ts`, then `npx tsc --noEmit`.** Expected: all pass, and 0 errors.
- [ ] **Step 6: Commit** with the message `feat(agente): teste gratis so para empresa com integracao configurada`.

---

### Task 7: Click tracking for `{{link}}`

Templates already support `{{link}}`, which is filled from `campaign.group.description` (`message-worker.ts:242,328`, `webhook/route.ts:508,512`). This task keeps that placeholder and wraps the URL in a tracked short link. It does not add the `{link:<url>}` syntax the spec mentioned. That is my decision, made because one placeholder is simpler than two.

**Files:**
- Create: `src/lib/click-tracking.ts`
- Create: `src/app/r/[code]/route.ts`. It lives outside `/api`, so links are short and the `/api` login rule in `src/proxy.ts` never applies to it. `proxy.ts` matches only `/api/:path*`, so it needs no change.
- Modify: `src/workers/message-worker.ts:242` and `src/app/api/webhook/route.ts:508`. Both build the link through the helper.
- Test: `src/lib/__tests__/click-tracking.test.ts` and `src/app/r/__tests__/route.test.ts` (both new)

**Interfaces:**
- Produces: `export async function trackedLink(rawUrl: string, campaignId: string, contactId: string): Promise<string>`.
  - If `rawUrl` does not start with `http://` or `https://`, the function returns `rawUrl` unchanged. Group descriptions can hold plain text.
  - If a `ClickLog` already exists for this `(campaignId, contactId, url)`, the function reuses its code. This happens when the hook-reply path resends the message.
  - Otherwise it creates a row with `code = crypto.randomBytes(6).toString('base64url')`, using `node:crypto` (no new dependency).
  - It returns `` `${base}/r/${code}` ``, where `base` is `APP_URL_PUBLIC`. In `.env`, `APP_URL` and `NEXT_PUBLIC_APP_URL` point to localhost or `host.docker.internal`, so add `APP_URL_PUBLIC=https://wajato.ftech-apps.com.br` to `.env`. The fallback is `https://wajato.ftech-apps.com.br`, which matches `evolution.ts:464`.
- Produces: `GET /r/:code`.
  - An unknown code returns 404 with the plain text `Link não encontrado`.
  - On the first click, `clickedAt` is set to now. A later click does not overwrite it.
  - It redirects to `url` with status 302.
  - If the stored URL is not `http(s)`, it returns 400. This is defense in depth.
  - It never throws: a DB error returns 500 with plain text.

- [ ] **Step 1: Write the failing tests.**
  - `trackedLink('texto sem url', 'c', 'k')` returns `'texto sem url'`, and `clickLog.create` is not called.
  - `trackedLink('https://loja.com', 'c', 'k')` returns a string that matches `/\/r\/[A-Za-z0-9_-]{8}$/`.
  - When `clickLog.findFirst` returns `{ code: 'abc' }`, `trackedLink` returns a link ending in `/r/abc`, and `create` is not called.
  - For the route:
    - an unknown code returns 404;
    - a known code with `clickedAt: null` returns 302 to the stored URL, and `update` is called;
    - a known code with `clickedAt` already set returns 302, and `update` is not called;
    - a stored URL of `'javascript:alert(1)'` returns 400.
- [ ] **Step 2: Run them.** Expected: FAIL, because the modules don't exist yet.
- [ ] **Step 3: Implement** both files. Then replace `groupLink` in the worker (line 242, used in both lines 251 and 328) with `await trackedLink(log.campaign.group?.description || '', campaignId, contactId)`. In the webhook, change line 508 the same way, using `pendingHookLog.campaignId` and `pendingHookLog.contactId`.
- [ ] **Step 4: Add `APP_URL_PUBLIC` to `.env`.** This is the owner's file, so tell the owner. Do not commit `.env`.
- [ ] **Step 5: Run the tests, then `npx tsc --noEmit`.** Expected: PASS, and 0 errors.
- [ ] **Step 6: Commit** with the message `feat(achadinhos): {{link}} vira link curto /r/<code> com contagem de clique`.

---

### Task 8: Campaign results on screen

**Files:**
- Create: `src/lib/campaign-funnel.ts`
- Modify: `src/app/api/campaigns/route.ts` (GET list, the `formattedCampaigns` map at lines 26-40) and `src/app/api/campaigns/[id]/route.ts` (GET)
- Modify: `src/app/campaigns/page.tsx`. Show the numbers on each campaign.
- Modify: `src/app/page.tsx` (dashboard). Show a summary per company.
- Test: `src/lib/__tests__/campaign-funnel.test.ts` (new)

**Interfaces:**
- Produces: `export async function getCampaignFunnel(campaignId: string): Promise<{ sent: number; delivered: number; replied: number; trials: number; paid: number; clicks: number }>`.
  - `sent`: count of `MessageLog` rows with `status` in `['SENT','DELIVERED','READ']`.
  - `delivered`: count of `MessageLog` rows where `deliveredAt` is not null.
  - `replied`: count of `MessageLog` rows where `repliedAt` is not null. That field is written in Task 2.
  - `trials`: count of `Subscription` rows whose `phone` is one of the campaign's contact phones and whose `createdAt` is at or after that contact's `MessageLog.sentAt`. Trials are written as Subscription rows with status `'trial'` by `recordTrialSubscription` in `sigma-agent.ts:135,198`. Count any status.
  - `paid`: the same match, restricted to `status = 'active'`.
  - `clicks`: count of `ClickLog` rows for the campaign where `clickedAt` is not null.
  - Implement `trials` and `paid` as one `prisma.$queryRaw` that joins `MessageLog`, `Contact` and `Subscription` on `phone`. Use the tagged-template form so the query is parameterized. Do not use `$queryRawUnsafe`.
- Produces: `GET /api/campaigns` gives each campaign a `funnel` field. `GET /api/campaigns/:id` includes `funnel`.
  - `shortcut: funnel computed per request with N queries per campaign, cache or precompute if the campaign list passes ~50`
- Dashboard: for each company, add up the funnel of its campaigns from the last 30 days. Show this as a simple table with these columns: empresa, enviadas, responderam, testes, pagaram, cliques. Reuse the card or table styles already on `page.tsx`.
- Campaign screen: show 6 numbers. Hide any column that is zero for every campaign of that company, so achadinhos does not show trial and paid columns that are always zero.

- [ ] **Step 1: Write the failing tests.** Mock `prisma` `messageLog.count`, `clickLog.count` and `$queryRaw`. Write `it('returns all six counts')`: have the mocks return 10, 8, 3, 2 and 1, have `$queryRaw` return `[{ trials: 2n, paid: 1n }]`, and expect `{ sent: 10, delivered: 8, replied: 3, trials: 2, paid: 1, clicks: 1 }`. The values must be converted from `bigint` to `number`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** `getCampaignFunnel` and the API changes.
- [ ] **Step 4: Implement** the campaign screen and the dashboard.
- [ ] **Step 5: Run the test, then `npx tsc --noEmit`.** Expected: PASS, and 0 errors.
- [ ] **Step 6: Commit** with the message `feat(resultados): funil por campanha (enviadas, entregues, responderam, testes, pagaram, cliques) e resumo por empresa`.

---

### Task 9: Deploy and verify end to end

- [ ] **Step 1: Run the full suite** from the uppercase path. Expected: every new test passes. The only failures are the 3 pre-existing Sigma files.
- [ ] **Step 2: Run `npx tsc --noEmit && npm run build`.** Expected: 0 errors and a successful build.
- [ ] **Step 3: Restart.** Run `pm2 restart wajato-web wajato-worker`. After 15 s, `pm2 jlist` must show both processes `online`, and the restart count must not climb over the next minute.
- [ ] **Step 4: Check the services.**
  - `curl -s -o /dev/null -w "%{http_code}" https://wajato.ftech-apps.com.br/api/chat/send` returns `401`.
  - `curl -s -o /dev/null -w "%{http_code}" https://wajato.ftech-apps.com.br/r/naoexiste` returns `404`.
- [ ] **Step 5: Test reconnection.** Run `docker restart wajato-evolution`. Within 2 minutes the worker log must show the healer reconnecting the chips. Within 3 minutes `GET /instance/all` must show every chip with a saved session as `connected=true`. A chip without a session must appear in notifications as "precisa de novo QR Code".
- [ ] **Step 6: Run the IPTV check by hand.** This is the owner's step.
  - Send a CineON campaign to 1 test number. Replying from that number gets the CineON agent, and asking for a test generates one.
  - The campaign screen shows the counts going up: enviadas 1, responderam 1 and testes 1.
- [ ] **Step 7: Run the achadinhos check by hand.** This is the owner's step, after they create the company.
  - Send to the same test number. A template with `{{link}}` arrives as `/r/<code>`.
  - Opening the link counts 1 click.
  - Replying gets the achadinhos agent, with no mention of IPTV and no test generated.
