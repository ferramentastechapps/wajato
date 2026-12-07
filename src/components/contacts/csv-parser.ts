export interface ParsedCsvContact {
  name: string;
  phone: string;
  tags: string[];
  groupName?: string;
}

function findHeaderIndex(
  headers: string[],
  keywords: string[],
  excludeSubstring?: string
): number {
  for (const kw of keywords) {
    const exact = headers.findIndex((h) => h === kw);
    if (exact !== -1) return exact;
  }
  for (const kw of keywords) {
    const partial = headers.findIndex(
      (h) =>
        h.includes(kw) && (!excludeSubstring || !h.includes(excludeSubstring))
    );
    if (partial !== -1) return partial;
  }
  return -1;
}

export function parseContactsCsv(csvContent: string): ParsedCsvContact[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const separator = firstLine.includes(';') ? ';' : ',';
  const headers = firstLine
    .split(separator)
    .map((h) => h.trim().toLowerCase().replace(/["']/g, ''));

  let phoneIdx = findHeaderIndex(headers, [
    'phone number',
    'telefone',
    'phone',
    'celular',
    'number',
    'numero',
    'whatsapp',
    'formatted phone',
    'tel',
  ]);
  let nameIdx = findHeaderIndex(
    headers,
    [
      'saved name',
      'public name',
      'display name',
      'nome',
      'name',
      'contato',
      'contact',
    ],
    'country'
  );
  let tagsIdx = findHeaderIndex(headers, ['tags', 'tag', 'labels', 'label']);
  const groupNameIdx = findHeaderIndex(headers, [
    'group name',
    'nome do grupo',
    'group',
    'grupo',
  ]);

  const hasHeaders = nameIdx !== -1 || phoneIdx !== -1;
  const startIndex = hasHeaders ? 1 : 0;
  if (!hasHeaders) {
    nameIdx = 0;
    phoneIdx = 1;
    tagsIdx = 2;
  } else {
    if (phoneIdx === -1) phoneIdx = 0;
    if (nameIdx === -1) nameIdx = phoneIdx === 0 ? 1 : 0;
  }

  const parsed: ParsedCsvContact[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i];
    let parts: string[];
    if (line.includes('"') || line.includes("'")) {
      const regex = new RegExp(
        `\\s*${separator}\\s*(?=(?:[^"]*"[^"]*")*[^"]*$)`
      );
      parts = line
        .split(regex)
        .map((p) => p.trim().replace(/^["']|["']$/g, ''));
    } else {
      parts = line.split(separator).map((p) => p.trim());
    }
    const name = parts[nameIdx]?.trim() || '';
    const phone = parts[phoneIdx]?.trim() || '';
    const groupName =
      groupNameIdx !== -1 ? parts[groupNameIdx]?.trim() || '' : '';
    const rawTags = tagsIdx !== -1 ? parts[tagsIdx]?.trim() || '' : '';
    const tags = rawTags
      ? rawTags
          .split('|')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];
    if (phone.replace(/\D/g, '').length >= 8) {
      parsed.push({ name, phone, tags, groupName });
    }
  }
  return parsed;
}
