// Item description normalization for fuzzy matching.

const ABBREVIATIONS: Record<string, string> = {
  'sqmm': 'square mm',
  'sq mm': 'square mm',
  'sq.mm': 'square mm',
  'sq.mm.': 'square mm',
  'mm2': 'square mm',
  'nos': 'numbers',
  'no.': 'number',
  'nos.': 'numbers',
  'rmt': 'running metre',
  'r.mt': 'running metre',
  'rm': 'running metre',
  'mtr': 'metre',
  'mtrs': 'metres',
  'mt': 'metre',
  'set': 'set',
  'lot': 'lot',
  'pkt': 'packet',
  'qty': 'quantity',
  'dia': 'diameter',
  'pcs': 'pieces',
  'pc': 'piece',
  'amps': 'ampere',
  'amp': 'ampere',
  'kv': 'kilovolt',
  'kva': 'kilo volt ampere',
  'kw': 'kilo watt',
  'hp': 'horse power',
  'led': 'led',
  'mcb': 'mcb',
  'rccb': 'rccb',
  'mccb': 'mccb',
  'lt': 'low tension',
  'ht': 'high tension',
  'fr': 'fire retardant',
  'frls': 'fire retardant low smoke',
  'xlpe': 'cross linked polyethylene',
  'pvc': 'pvc',
  'al': 'aluminium',
  'cu': 'copper',
  'gi': 'galvanised iron',
};

export function normalizeItemDescription(input: string | null | undefined): string {
  if (!input) return '';
  let s = String(input).toLowerCase();

  // strip non-alphanumeric except spaces and dots
  s = s.replace(/[^a-z0-9\s.+/x-]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();

  // expand abbreviations (whole words only)
  const tokens = s.split(' ').map((tok) => ABBREVIATIONS[tok] ?? tok);
  s = tokens.join(' ');

  // collapse double spaces from substitutions
  s = s.replace(/\s+/g, ' ').trim();

  return s;
}

export function inferCategory(desc: string | null | undefined): string {
  const d = (desc || '').toLowerCase();
  if (/cable|wire|conductor/.test(d)) return 'Cables & Wires';
  if (/light|luminaire|highbay|fixture|lamp|panel light/.test(d)) return 'Lighting';
  if (/mcb|rccb|mccb|breaker|switchgear/.test(d)) return 'Switchgear';
  if (/panel|distribution board|db\b/.test(d)) return 'Panels & DB';
  if (/conduit|pipe|tray|raceway/.test(d)) return 'Conduits & Trays';
  if (/transformer/.test(d)) return 'Transformers';
  if (/motor|pump/.test(d)) return 'Motors';
  if (/fan|ac\b|hvac/.test(d)) return 'HVAC';
  if (/earthing|earth pit|lightning/.test(d)) return 'Earthing';
  if (/socket|switch|outlet/.test(d)) return 'Accessories';
  return 'Other';
}
