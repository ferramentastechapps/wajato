import type { InboundMessageRow } from './variant-replies';
import {
  buildChipAnalytics,
  buildHourlyPerformance,
  computeOverview,
} from './analytics/chips-and-overview';
import {
  buildSaudacaoAnalytics,
  buildTemplateAnalytics,
} from './analytics/templates-and-hooks';
import type {
  AnalyticsChipMeta,
  AnalyticsLogInput,
  AnalyticsTemplateMeta,
  CompleteAnalyticsResult,
} from './analytics/types';

export * from './analytics/types';
export { resolveCanonicalHook } from './analytics/helpers';

export function computeCompleteAnalytics(params: {
  logs: AnalyticsLogInput[];
  templatesMeta: AnalyticsTemplateMeta[];
  chipsMeta: AnalyticsChipMeta[];
  inboundMessages: InboundMessageRow[];
}): CompleteAnalyticsResult {
  const templateMap = new Map(params.templatesMeta.map((t) => [t.id, t]));
  const chipMap = new Map(params.chipsMeta.map((c) => [c.name, c]));

  const templates = buildTemplateAnalytics(
    params.logs,
    templateMap,
    params.inboundMessages
  );
  const { saudacaoSummary, hookVariants, hookVsDirect } =
    buildSaudacaoAnalytics(params.logs, templateMap, params.inboundMessages);
  const { chips, chipTemplateMatrix } = buildChipAnalytics(
    params.logs,
    chipMap
  );
  const hourlyPerformance = buildHourlyPerformance(params.logs);
  const overview = computeOverview(params.logs, templates, chips, hookVariants);

  return {
    overview,
    templates,
    saudacaoSummary,
    hookVariants,
    hookVsDirect,
    chips,
    chipTemplateMatrix,
    hourlyPerformance,
  };
}
