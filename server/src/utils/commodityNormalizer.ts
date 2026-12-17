export interface NormalizedCommodity {
  canonical: string;
  displayLabel: string;
  agmarknetQuery: string;
  matchedAliasGroup: boolean;
}

interface CommodityAliasGroup {
  canonical: string;
  displayLabel: string;
  agmarknetQuery: string;
  aliases: string[];
}

const COMMODITY_ALIAS_GROUPS: CommodityAliasGroup[] = [
  {
    canonical: 'paddy',
    displayLabel: 'Paddy (Dhan)',
    agmarknetQuery: 'Paddy(Dhan)(Common)',
    aliases: [
      'paddy',
      'paddy dhan common',
      'paddy dhan',
      'paddy common',
      'dhan',
      'paddy basmati',
      'paddy superfine',
    ],
  },
  {
    canonical: 'maize',
    displayLabel: 'Maize',
    agmarknetQuery: 'Maize',
    aliases: ['maize', 'corn', 'makka', 'maize corn', 'sweet corn'],
  },
  {
    canonical: 'turmeric',
    displayLabel: 'Turmeric',
    agmarknetQuery: 'Turmeric',
    aliases: ['turmeric', 'haldi', 'pasupu', 'turmeric finger', 'turmeric bulb'],
  },
  {
    canonical: 'chilli',
    displayLabel: 'Dry Chillies',
    agmarknetQuery: 'Dry Chillies',
    aliases: [
      'chilli',
      'chillies',
      'dry chillies',
      'dry chilli',
      'red chilli',
      'red chillies',
      'chilli red',
      'chillies red',
      'mirchi',
    ],
  },
  {
    canonical: 'cotton',
    displayLabel: 'Cotton',
    agmarknetQuery: 'Cotton',
    aliases: ['cotton', 'kapas', 'raw cotton', 'narma', 'cotton lint', 'cotton unginned'],
  },
  {
    canonical: 'groundnut',
    displayLabel: 'Groundnut',
    agmarknetQuery: 'Groundnut',
    aliases: [
      'groundnut',
      'groundnut pods',
      'groundnut shelled',
      'peanut',
      'moongphali',
    ],
  },
  {
    canonical: 'wheat',
    displayLabel: 'Wheat',
    agmarknetQuery: 'Wheat',
    aliases: ['wheat', 'gehun', 'wheat lokwan', 'wheat sharbati'],
  },
];

export function cleanCommodityToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[()[\]/_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALIAS_LOOKUP = new Map<string, CommodityAliasGroup>();
for (const group of COMMODITY_ALIAS_GROUPS) {
  for (const alias of group.aliases) {
    ALIAS_LOOKUP.set(cleanCommodityToken(alias), group);
  }
}

export function normalizeCommodityName(raw: string): NormalizedCommodity {
  const cleaned = cleanCommodityToken(raw);
  const direct = ALIAS_LOOKUP.get(cleaned);
  if (direct) {
    return {
      canonical: direct.canonical,
      displayLabel: direct.displayLabel,
      agmarknetQuery: direct.agmarknetQuery,
      matchedAliasGroup: true,
    };
  }

  return {
    canonical: cleaned,
    displayLabel: raw.trim(),
    agmarknetQuery: raw.trim(),
    matchedAliasGroup: false,
  };
}

export function commoditiesMatch(queryCommodity: string, recordCommodity: string): boolean {
  const qNorm = normalizeCommodityName(queryCommodity);
  const rNorm = normalizeCommodityName(recordCommodity);
  if (!qNorm.canonical || !rNorm.canonical) {
    return false;
  }
  return qNorm.canonical === rNorm.canonical;
}
