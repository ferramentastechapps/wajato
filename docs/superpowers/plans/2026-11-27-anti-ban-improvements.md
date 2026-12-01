# Anti-Ban Improvements Implementation Plan

> **Status:** ✅ CONCLUÍDO em 2026-12-01
> 
> **Implementado:**
> - ✅ Typing delay proporcional (60ms/char, 1-8s) em Evolution Go + Node
> - ✅ Daily limit gate por chip (bloqueia no limite, reagenda em 60s)
> - ✅ Persistência de sessões Evolution (volume Docker)
> - ❌ `saveContactOnChip` — endpoint `/contact/create` não existe na Evolution API
> 
> **Commits:**
> - d5023fd: feat(anti-ban): typing delay proporcional + daily limit gate
> - 643856b: feat(infra): persiste sessões Evolution entre restarts
> - 72f9dc7: fix(anti-ban): usa constante MAX_DAILY_MESSAGES_PER_CHIP
>
> **Smoke test pendente:** Reconectar chips via UI antes de testar campanha real

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce WhatsApp ban risk during campaign sends via three mechanisms: save contact to chip's address book before sending, proportional typing indicator delay, and per-chip daily limit gate.

**Architecture:** All three changes live in the campaign message worker (`src/workers/message-worker.ts`) and Evolution API client (`src/lib/evolution.ts`). No new files. No schema changes. The save-contact call is added to `evolution.ts`; the typing delay and daily-limit check are added to the worker's send path.

**Tech Stack:** TypeScript, BullMQ, Prisma (PostgreSQL), Evolution API (Go and Node flavors), Redis

**Spec:** This file is the spec.

## Global Constraints

- Do not add npm dependencies.
- Evolution API requests use the existing `evolutionClient` axios instance and `getInstanceToken()` pattern already in `evolution.ts`.
- Daily limit check reads `dailyMsgCount` and `dailyLimitToday` already on `WhatsAppInstance`; no schema migration required.
- Typing delay must use the same `delay` field already accepted by Evolution Node's `/message/sendText` and replicate the equivalent for Evolution Go's `/send/text`.
- Tests live alongside existing tests; use the same Jest/ts-jest setup.

## Review Focus

- Evolution Go path ignores the `delay` option today (no `options` field sent) — the typing delay fix must patch both Go and Node paths or the Go path will silently send without any indicator.
- `saveContactOnChip` must not throw and abort the send if the Evolution API rejects it (e.g., contact already exists); wrap in try/catch and log only.
- Daily limit check must reset correctly when `dailyMsgCount` rolls over at midnight (handled by existing scheduler); the gate must read the freshest value, not a cached one.
- If the chip has no `dailyLimitToday` set (zero or null), the gate must fall back to `maxDailyLimit` and then to the constant `MAX_DAILY_MESSAGES_PER_CHIP` — same logic already in `chip-router.ts:66`.
- `saveContactOnChip` is called with the formatted phone; if the number has no WhatsApp (caught by the pre-flight check) the save must still be guarded.

---

### Task 1: `saveContactOnChip` in Evolution API client

Add a method to `src/lib/evolution.ts` that sends a contact-save request to the chip before the first message, making the number appear in the chip's address book.

**Files:**
- Modify: `src/lib/evolution.ts` (add one method to the `EvolutionApiClient` class)
- Test: `src/lib/__tests__/evolution-save-contact.test.ts` (new)

**Interfaces:**
- Produces: `evolutionApi.saveContactOnChip(instanceName: string, phone: string, name: string): Promise<void>`
  - Never throws; logs warning on failure.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/__tests__/evolution-save-contact.test.ts
import { evolutionApi } from '../evolution';

jest.mock('axios'); // evolutionClient is built on the module-level axios instance

describe('saveContactOnChip', () => {
  it('does not throw when Evolution API rejects', async () => {
    // Arrange: make HTTP call fail
    const { evolutionClient } = require('../evolution');
    // patch: any POST to /contact/create throws
    jest.spyOn(require('axios'), 'create').mockReturnValue({
      post: jest.fn().mockRejectedValue(new Error('400 Bad Request')),
    });

    // Act + Assert: must resolve, not reject
    await expect(
      evolutionApi.saveContactOnChip('test-instance', '5511999990000', 'Test User')
    ).resolves.toBeUndefined();
  });
});
```

Run: `npx jest evolution-save-contact --no-coverage`
Expected: FAIL — method does not exist yet.

- [ ] **Step 2: Implement `saveContactOnChip` in `src/lib/evolution.ts`**

Add after the `checkWhatsAppNumbers` method (around line 1200):

```typescript
async saveContactOnChip(instanceName: string, phone: string, name: string): Promise<void> {
  try {
    const formattedPhone = this.formatPhone(phone);
    const token = this.getInstanceToken(instanceName);
    // Evolution Go path
    try {
      await evolutionClient.post(
        '/contact/create',
        { number: formattedPhone, fullName: name || formattedPhone },
        { headers: { apikey: token } }
      );
      return;
    } catch (goErr: any) {
      if (goErr?.response?.status && goErr?.response?.status !== 404) return; // accepted or already exists
    }
    // Evolution Node fallback
    await evolutionClient.post(`/contact/create/${instanceName}`, {
      number: formattedPhone,
      fullName: name || formattedPhone,
    });
  } catch (err: any) {
    console.warn(`[Evolution] saveContactOnChip falhou (não crítico): ${err?.message}`);
  }
}
```

- [ ] **Step 3: Run test to verify it passes**

Run: `npx jest evolution-save-contact --no-coverage`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/lib/evolution.ts src/lib/__tests__/evolution-save-contact.test.ts
git commit -m "feat(anti-ban): add saveContactOnChip to Evolution API client"
```

---

### Task 2: Proportional typing delay in `sendTextMessage`

Today the Evolution Node path uses a fixed `delay: 1200` ms. The Evolution Go path sends no `delay` at all. Scale delay with message length: ~60 ms per character, capped at 8000 ms, minimum 1000 ms.

**Files:**
- Modify: `src/lib/evolution.ts` — `sendTextMessage` signature and both send paths

**Interfaces:**
- Consumes: existing `sendTextMessage(instanceName, phone, text, delay?)` — the optional `delay` param already exists; change the default computation instead of adding a new param.
- Produces: `sendTextMessage` with delay computed from `text.length` when no explicit delay is passed.

- [ ] **Step 1: Write the failing test**

Add to `src/lib/__tests__/evolution-send-delay.test.ts` (new file):

```typescript
import { computeTypingDelay } from '../evolution';

describe('computeTypingDelay', () => {
  it('returns minimum 1000ms for empty text', () => {
    expect(computeTypingDelay('')).toBe(1000);
  });
  it('scales linearly at 60ms/char', () => {
    expect(computeTypingDelay('a'.repeat(50))).toBe(3000); // 50*60=3000
  });
  it('caps at 8000ms', () => {
    expect(computeTypingDelay('a'.repeat(200))).toBe(8000);
  });
});
```

Run: `npx jest evolution-send-delay --no-coverage`
Expected: FAIL — `computeTypingDelay` not exported.

- [ ] **Step 2: Export `computeTypingDelay` from `src/lib/evolution.ts`**

Add before the class definition:

```typescript
export function computeTypingDelay(text: string): number {
  return Math.min(8000, Math.max(1000, text.length * 60));
}
```

- [ ] **Step 3: Apply delay to Evolution Go path in `sendTextMessage`**

In `sendTextMessage`, the Go path (`/send/text`) currently sends no delay. Add it:

```typescript
// Go path body — add `delay` field
{
  number: formattedPhone,
  text: text,
  delay: computeTypingDelay(text),   // ← add this line
}
```

- [ ] **Step 4: Apply delay to Evolution Node fallback in `sendTextMessage`**

The Node fallback already passes `delay` from the parameter. Change the default from `1200` to `computeTypingDelay(text)`:

```typescript
// Node path options — replace hardcoded default
options: {
  delay: delay ?? computeTypingDelay(text),  // ← was: delay
  presence: 'composing',
},
```

Also update the function signature default:

```typescript
async sendTextMessage(instanceName: string, phone: string, text: string, delay?: number): Promise<any>
```

- [ ] **Step 5: Run tests**

Run: `npx jest evolution-send-delay --no-coverage`
Expected: PASS (3 tests)

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 6: Commit**

```bash
git add src/lib/evolution.ts src/lib/__tests__/evolution-send-delay.test.ts
git commit -m "feat(anti-ban): proportional typing delay in sendTextMessage (60ms/char, 1-8s)"
```

---

### Task 3: Per-chip daily limit gate + save-contact in message worker

In `src/workers/message-worker.ts`, before sending: (a) check the selected chip hasn't hit its daily limit and skip/reschedule if so; (b) call `saveContactOnChip` with the contact's name.

**Files:**
- Modify: `src/workers/message-worker.ts` — insert two blocks after instance selection (around line 331)

**Interfaces:**
- Consumes:
  - `evolutionApi.saveContactOnChip(instanceName, phone, name)` — from Task 1
  - `prisma.whatsAppInstance.findUnique({ where: { name }, select: { dailyMsgCount, dailyLimitToday, maxDailyLimit } })` — already in Prisma client
  - `MAX_DAILY_MESSAGES_PER_CHIP` constant — already in `chip-router.ts`, re-read from DB fields directly here
- Produces: no new exports; two inline blocks in the worker.

- [ ] **Step 1: Write the failing test**

Add test to `src/lib/__tests__/message-worker-anti-ban.test.ts` (new file) that verifies the worker skips to next contact when chip is at limit:

```typescript
// Minimal smoke test: if dailyMsgCount >= dailyLimitToday, scheduleNextInCampaign is called and send is not attempted
// Use existing mock patterns from src/lib/__tests__/chip-router.test.ts for prisma mock structure
it('skips send and reschedules when chip daily limit reached', async () => {
  // mock prisma.whatsAppInstance.findUnique to return dailyMsgCount >= dailyLimitToday
  // mock evolutionApi.sendTextMessage to track calls
  // run processJob (extracted helper or import worker's handler)
  // assert sendTextMessage was NOT called
  // assert scheduleNextInCampaign WAS called
});
```

> Note: The worker's processor is an inline closure; extract it to a named exported function `processMessageJob(job)` to make it testable. This is the only structural change to the worker.

Run: `npx jest message-worker-anti-ban --no-coverage`
Expected: FAIL — `processMessageJob` not exported yet.

- [ ] **Step 2: Extract `processMessageJob` from the worker closure**

In `src/workers/message-worker.ts`, change:

```typescript
const worker = new Worker('message-queue', async (job: Job<MessageJobData>) => {
  // ... all the logic ...
}, { ... });
```

to:

```typescript
export async function processMessageJob(job: Job<MessageJobData>): Promise<void> {
  // ... all the logic (unchanged) ...
}

const worker = new Worker('message-queue', processMessageJob, {
  connection: redisConfiguration,
  concurrency: 1,
});
```

- [ ] **Step 3: Add daily limit gate after instance selection (line ~331)**

After `let activeInstanceName = await getNextWhatsAppInstance(...)`, add:

```typescript
// Daily limit gate: skip chip if it already hit today's cap
const chipData = await prisma.whatsAppInstance.findUnique({
  where: { name: activeInstanceName },
  select: { dailyMsgCount: true, dailyLimitToday: true, maxDailyLimit: true },
});
if (chipData) {
  const cap = chipData.dailyLimitToday || chipData.maxDailyLimit || 200;
  if (chipData.dailyMsgCount >= cap) {
    logger.warn(`[Worker] Chip ${activeInstanceName} atingiu limite diário (${chipData.dailyMsgCount}/${cap}). Reagendando mensagem em 60s.`, { messageLogId, phone });
    await queueMessage({ messageLogId, campaignId, contactId, phone }, 60_000);
    return;
  }
}
```

- [ ] **Step 4: Add saveContactOnChip call before send**

Immediately after the daily limit gate (before the `try { if (log.campaign.template.imageUrl)` block), add:

```typescript
// Save contact to chip's address book — reduces "unknown sender" risk
await evolutionApi.saveContactOnChip(activeInstanceName, phone, log.contact.name || phone);
```

- [ ] **Step 5: Run the smoke test**

Run: `npx jest message-worker-anti-ban --no-coverage`
Expected: PASS

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 6: Run full test suite**

Run: `npx jest --no-coverage 2>&1 | tail -20`
Expected: no new failures

- [ ] **Step 7: Commit**

```bash
git add src/workers/message-worker.ts src/lib/__tests__/message-worker-anti-ban.test.ts
git commit -m "feat(anti-ban): daily limit gate + save contact to chip address book before send"
```

---

### Task 4: Rebuild and restart

- [ ] **Step 1: Stop PM2, rebuild, restart**

```bash
npx pm2 stop all && rm -rf .next && NODE_ENV=production npm run build && npx pm2 restart all
```

Expected: build completes with 0 TypeScript errors, both processes `online`.

- [ ] **Step 2: Smoke-test with a real campaign**

Watch logs: `npx pm2 logs wajato-worker --lines 50`

Confirm in logs:
- `saveContactOnChip` log line before each send (or warn if chip rejects)
- No `dailyMsgCount >= cap` reschedule on a fresh chip
- Send succeeds
