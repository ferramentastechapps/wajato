import {
  buildPersonResolver,
  contactHasClientMarker,
  contactHasTrialMarker,
  isClientSubscription,
  isTrialOriginSubscription,
  isWithinSinceDate,
  resolveClientConversionDate,
  type ConversionContactMeta,
  type ConversionDispatchLogRow,
  type ConversionSubscriptionRow,
  type PersonResolver,
} from './conversion-metrics-helpers';

export type {
  ConversionContactMeta,
  ConversionDispatchLogRow,
  ConversionSubscriptionRow,
};
export { normalizeCanonicalPhone } from './conversion-metrics-helpers';

export interface ConversionMetricsSummary {
  dispatchReplies: number;
  dispatchHookReplies: number;
  dispatchMainReplies: number;
  dispatchContactsReached: number;
  dispatchReplyRate: number;
  trialsGenerated: number;
  trialsFromDispatches: number;
  clientsConverted: number;
  clientsFromTrials: number;
  clientsFromDispatches: number;
  trialToClientRate: number;
}

function computeDispatchSummary(
  dispatchLogs: ConversionDispatchLogRow[],
  sinceDate: Date | null,
  resolvePerson: PersonResolver
) {
  let dispatchReplies = 0;
  let dispatchHookReplies = 0;
  let dispatchMainReplies = 0;
  let dispatchContactsReached = 0;
  const dispatchedPersonKeys = new Set<string>();

  for (const log of dispatchLogs) {
    const reached = Boolean(log.sentAt || log.hookSentAt);
    const key = reached ? resolvePerson(log.contactId, log.contactPhone) : null;
    if (key) dispatchedPersonKeys.add(key);

    if (
      !isWithinSinceDate(
        log.hookSentAt ?? log.sentAt ?? log.updatedAt,
        sinceDate
      )
    ) {
      continue;
    }
    dispatchContactsReached += Number(reached);
    dispatchHookReplies += Number(Boolean(log.hookRepliedAt));
    dispatchMainReplies += Number(Boolean(log.repliedAt));
    dispatchReplies += Number(Boolean(log.hookRepliedAt || log.repliedAt));
  }

  return {
    dispatchReplies,
    dispatchHookReplies,
    dispatchMainReplies,
    dispatchContactsReached,
    dispatchReplyRate:
      dispatchContactsReached > 0
        ? dispatchReplies / dispatchContactsReached
        : 0,
    dispatchedPersonKeys,
  };
}

function indexKnownPersons(
  subscriptions: ConversionSubscriptionRow[],
  contacts: ConversionContactMeta[],
  resolvePerson: PersonResolver
) {
  const personsWithSubscription = new Set<string>();
  const personsWithTrialAllTime = new Set<string>();

  for (const sub of subscriptions) {
    const pKey = resolvePerson(sub.contactId, sub.contact?.phone || sub.phone);
    if (!pKey) continue;
    personsWithSubscription.add(pKey);
    if (isTrialOriginSubscription(sub)) personsWithTrialAllTime.add(pKey);
  }
  for (const c of contacts) {
    const pKey = resolvePerson(c.id, c.phone);
    if (pKey && contactHasTrialMarker(c)) personsWithTrialAllTime.add(pKey);
  }

  return { personsWithSubscription, personsWithTrialAllTime };
}

function collectTrialDates(params: {
  subscriptions: ConversionSubscriptionRow[];
  contacts: ConversionContactMeta[];
  restrictToDispatches: boolean;
  dispatchedPersonKeys: Set<string>;
  resolvePerson: PersonResolver;
}) {
  const {
    subscriptions,
    contacts,
    restrictToDispatches,
    dispatchedPersonKeys,
    resolvePerson,
  } = params;
  const events: Array<{ pKey: string; date: Date | string }> = [];
  const trialPersonsWithSub = new Set<string>();
  const allowed = (pKey: string) =>
    !restrictToDispatches || dispatchedPersonKeys.has(pKey);

  for (const sub of subscriptions) {
    const pKey = isTrialOriginSubscription(sub)
      ? resolvePerson(sub.contactId, sub.contact?.phone || sub.phone)
      : null;
    if (!pKey || !allowed(pKey)) continue;
    trialPersonsWithSub.add(pKey);
    events.push({ pKey, date: sub.createdAt });
  }

  for (const c of contacts) {
    const pKey = contactHasTrialMarker(c) ? resolvePerson(c.id, c.phone) : null;
    if (!pKey || trialPersonsWithSub.has(pKey) || !allowed(pKey)) continue;
    events.push({ pKey, date: c.updatedAt });
  }

  return events;
}

function computeTrialsSummary(params: {
  subscriptions: ConversionSubscriptionRow[];
  contacts: ConversionContactMeta[];
  sinceDate: Date | null;
  restrictToDispatches: boolean;
  dispatchedPersonKeys: Set<string>;
  resolvePerson: PersonResolver;
}) {
  const events = collectTrialDates(params).filter((ev) =>
    isWithinSinceDate(ev.date, params.sinceDate)
  );
  const trialsFromDispatches = events.filter((ev) =>
    params.dispatchedPersonKeys.has(ev.pKey)
  ).length;
  return { trialsGenerated: events.length, trialsFromDispatches };
}

function computeClientsSummary(params: {
  subscriptions: ConversionSubscriptionRow[];
  contacts: ConversionContactMeta[];
  sinceDate: Date | null;
  restrictToDispatches: boolean;
  dispatchedPersonKeys: Set<string>;
  personsWithSubscription: Set<string>;
  personsWithTrialAllTime: Set<string>;
  resolvePerson: PersonResolver;
}) {
  const {
    subscriptions,
    contacts,
    sinceDate,
    restrictToDispatches,
    dispatchedPersonKeys,
    personsWithSubscription,
    personsWithTrialAllTime,
    resolvePerson,
  } = params;

  const clientsMap = new Map<string, boolean>();
  const recordClient = (
    pKey: string | null,
    date: Date | string,
    fromTrial: boolean
  ) => {
    if (!pKey || !isWithinSinceDate(date, sinceDate)) return;
    if (restrictToDispatches && !dispatchedPersonKeys.has(pKey)) return;
    clientsMap.set(pKey, Boolean(clientsMap.get(pKey) || fromTrial));
  };

  for (const sub of subscriptions) {
    if (!isClientSubscription(sub)) continue;
    const pKey = resolvePerson(sub.contactId, sub.contact?.phone || sub.phone);
    const fromTrial =
      isTrialOriginSubscription(sub) ||
      Boolean(pKey && personsWithTrialAllTime.has(pKey));
    recordClient(pKey, resolveClientConversionDate(sub), fromTrial);
  }

  for (const c of contacts) {
    if (!contactHasClientMarker(c)) continue;
    const pKey = resolvePerson(c.id, c.phone);
    if (pKey && !personsWithSubscription.has(pKey)) {
      recordClient(pKey, c.updatedAt, personsWithTrialAllTime.has(pKey));
    }
  }

  const keys = Array.from(clientsMap.keys());
  return {
    clientsConverted: clientsMap.size,
    clientsFromTrials: Array.from(clientsMap.values()).filter(Boolean).length,
    clientsFromDispatches: keys.filter((k) => dispatchedPersonKeys.has(k))
      .length,
  };
}

export function computeConversionMetrics(params: {
  subscriptions: ConversionSubscriptionRow[];
  contacts: ConversionContactMeta[];
  dispatchLogs: ConversionDispatchLogRow[];
  sinceDate: Date | null;
  restrictToDispatches?: boolean;
}): ConversionMetricsSummary {
  const {
    subscriptions,
    contacts,
    dispatchLogs,
    sinceDate,
    restrictToDispatches = false,
  } = params;

  const resolvePerson = buildPersonResolver(
    subscriptions,
    contacts,
    dispatchLogs
  );
  const dispatchSummary = computeDispatchSummary(
    dispatchLogs,
    sinceDate,
    resolvePerson
  );
  const { personsWithSubscription, personsWithTrialAllTime } =
    indexKnownPersons(subscriptions, contacts, resolvePerson);

  const { trialsGenerated, trialsFromDispatches } = computeTrialsSummary({
    subscriptions,
    contacts,
    sinceDate,
    restrictToDispatches,
    dispatchedPersonKeys: dispatchSummary.dispatchedPersonKeys,
    resolvePerson,
  });

  const { clientsConverted, clientsFromTrials, clientsFromDispatches } =
    computeClientsSummary({
      subscriptions,
      contacts,
      sinceDate,
      restrictToDispatches,
      dispatchedPersonKeys: dispatchSummary.dispatchedPersonKeys,
      personsWithSubscription,
      personsWithTrialAllTime,
      resolvePerson,
    });

  return {
    dispatchReplies: dispatchSummary.dispatchReplies,
    dispatchHookReplies: dispatchSummary.dispatchHookReplies,
    dispatchMainReplies: dispatchSummary.dispatchMainReplies,
    dispatchContactsReached: dispatchSummary.dispatchContactsReached,
    dispatchReplyRate: dispatchSummary.dispatchReplyRate,
    trialsGenerated,
    trialsFromDispatches,
    clientsConverted,
    clientsFromTrials,
    clientsFromDispatches,
    trialToClientRate:
      trialsGenerated > 0 ? clientsFromTrials / trialsGenerated : 0,
  };
}
