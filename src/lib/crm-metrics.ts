// ── Métricas do funil do CRM (Kanban) ────────────────────────────────────────
// Função pura: calcula os KPIs exibidos no topo do Kanban a partir dos
// estágios e dos contatos sem estágio retornados pela API.
//
// Os contatos "Sem Estágio" aparecem na tela (primeira coluna do funil),
// então entram no total de leads e no valor do pipeline — antes eles eram
// ignorados e os cartões mostravam 0 mesmo com a coluna cheia.

export interface PipelineMetrics {
  totalLeads: number;
  totalPipelineValue: number;
  totalWonValue: number;
  wonCount: number;
  unassignedCount: number;
}

interface MetricsContact {
  value?: number | null;
}

interface MetricsStage {
  name: string;
  contacts: MetricsContact[];
}

export function computePipelineMetrics(
  stages: MetricsStage[],
  unassignedContacts: MetricsContact[]
): PipelineMetrics {
  let totalLeads = 0;
  let totalPipelineValue = 0;
  let totalWonValue = 0;
  let wonCount = 0;

  for (const stage of stages) {
    totalLeads += stage.contacts.length;
    const lowerName = stage.name.toLowerCase();
    const isWon =
      lowerName.includes('ganho') ||
      lowerName.includes('fechado') ||
      lowerName.includes('assinou');
    for (const c of stage.contacts) {
      const v = Number(c.value) || 0;
      totalPipelineValue += v;
      if (isWon) {
        totalWonValue += v;
        wonCount++;
      }
    }
  }

  // Sem estágio: visíveis no funil, contam como lead e somam no pipeline
  for (const c of unassignedContacts) {
    totalLeads += 1;
    totalPipelineValue += Number(c.value) || 0;
  }

  return {
    totalLeads,
    totalPipelineValue,
    totalWonValue,
    wonCount,
    unassignedCount: unassignedContacts.length,
  };
}
