/**
 * Busca global (Ctrl+K) — padrão "20 coisas" itens 3 e 13.
 * Só destinos que já existem no menu lateral; nenhum plano/indicação inventado.
 * Contatos são buscados à parte na API /api/contacts (já respeita permissão).
 */
export interface GlobalSearchDestination {
  label: string;
  href: string;
  keywords: string;
}

export const GLOBAL_SEARCH_DESTINATIONS: GlobalSearchDestination[] = [
  { label: 'Dashboard', href: '/', keywords: 'inicio home painel' },
  { label: 'Conexões', href: '/connections', keywords: 'chips whatsapp instancias qr' },
  { label: 'Proxies', href: '/settings/proxies', keywords: 'proxy rede' },
  { label: 'Conversas', href: '/chat', keywords: 'chat mensagens inbox' },
  { label: 'Contatos', href: '/contacts', keywords: 'clientes leads numeros' },
  { label: 'Segmentações', href: '/contacts/segments', keywords: 'segmentos grupos listas' },
  { label: 'CRM Kanban', href: '/crm', keywords: 'funil vendas etapas' },
  { label: 'Empresas & IA', href: '/companies', keywords: 'empresas agente chatbot roteiro' },
  { label: 'Assinaturas', href: '/subscriptions', keywords: 'assinantes planos vencimento testes' },
  { label: 'Templates', href: '/templates', keywords: 'modelos mensagens saudacao' },
  { label: 'Campanhas', href: '/campaigns', keywords: 'disparos envio massa' },
  { label: 'Auto-Responder', href: '/chatbot', keywords: 'chatbot regras respostas' },
  { label: 'Aquecimento', href: '/warmup', keywords: 'warmup chips maturacao' },
  { label: 'Métricas', href: '/metrics', keywords: 'numeros desempenho' },
  { label: 'Análises', href: '/analytics', keywords: 'relatorios analytics' },
];

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterGlobalSearchDestinations(
  query: string
): GlobalSearchDestination[] {
  const q = normalizeSearchText(query);
  if (!q) return GLOBAL_SEARCH_DESTINATIONS;
  return GLOBAL_SEARCH_DESTINATIONS.filter((d) =>
    normalizeSearchText(`${d.label} ${d.keywords}`).includes(q)
  );
}

export function isGlobalSearchShortcut(event: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): boolean {
  return (
    (Boolean(event.ctrlKey) || Boolean(event.metaKey)) &&
    event.key.toLowerCase() === 'k'
  );
}
