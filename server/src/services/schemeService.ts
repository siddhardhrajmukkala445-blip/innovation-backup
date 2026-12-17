import { getDatabaseStatus } from '../config/database';
import { AVAILABLE_SCHEME_STATES, VERIFIED_SCHEMES_CATALOGUE } from '../data/schemesCatalogue';
import { AppError } from '../middleware/errorHandler';
import { Scheme, type IScheme } from '../models';
import type { DataMode, SchemeCatalogueItem } from '../types';
import type { SchemesListQuery } from '../validators/moduleValidators';

export const SCHEME_INDICATIVE_DISCLAIMER =
  'INDICATIVE INFORMATION ONLY: Eligibility criteria and benefit slabs depend on official government notifications and state-level verification. Always confirm final eligibility on the official scheme portal, CSC, or local Agriculture Office.';

function computeStateTags(item: SchemeCatalogueItem): string[] {
  if (item.level === 'central') {
    return ['All India'];
  }
  return [item.stateApplicability.trim()];
}

function mapDocToCatalogueItem(doc: IScheme): SchemeCatalogueItem {
  return {
    id: doc.slugId,
    code: doc.code,
    schemeName: doc.schemeName,
    category: doc.category as SchemeCatalogueItem['category'],
    level: doc.level,
    stateApplicability: doc.stateApplicability,
    description: doc.description,
    eligibilityCriteria: doc.eligibilityCriteria ?? [],
    benefits: doc.benefits ?? [],
    requiredDocuments: doc.requiredDocuments ?? [],
    applicationProcess: doc.applicationProcess ?? [],
    officialSourceUrl: doc.officialSourceUrl,
    lastVerifiedDate: doc.lastVerifiedDate,
  };
}

function matchesSchemeFilters(
  item: SchemeCatalogueItem,
  query: SchemesListQuery
): boolean {
  const q = query.q?.trim().toLowerCase();
  const category = query.category?.trim().toLowerCase();
  const state = query.state?.trim().toLowerCase();
  const level = query.level;

  const matchesQ =
    !q ||
    item.schemeName.toLowerCase().includes(q) ||
    item.code.toLowerCase().includes(q) ||
    item.description.toLowerCase().includes(q) ||
    item.category.toLowerCase().includes(q) ||
    item.stateApplicability.toLowerCase().includes(q);

  const matchesCategory = !category || item.category.toLowerCase() === category;
  const matchesLevel = !level || item.level === level;

  // State matching:
  // - Central schemes apply nationwide, unless the caller explicitly filtered level='state'.
  // - State schemes must match the requested state cleanly.
  const matchesState =
    !state ||
    (item.level === 'central' && level !== 'state') ||
    item.stateApplicability.toLowerCase() === state ||
    item.stateApplicability.toLowerCase().includes(state);

  return matchesQ && matchesCategory && matchesLevel && matchesState;
}

export async function syncCatalogueToDbIfNeeded(): Promise<boolean> {
  if (!getDatabaseStatus().connected) return false;
  try {
    const ops = VERIFIED_SCHEMES_CATALOGUE.map((item) => ({
      updateOne: {
        filter: { slugId: item.id },
        update: {
          $set: {
            slugId: item.id,
            code: item.code,
            schemeName: item.schemeName,
            category: item.category,
            level: item.level,
            stateApplicability: item.stateApplicability,
            stateTags: computeStateTags(item),
            description: item.description,
            eligibilityCriteria: item.eligibilityCriteria,
            benefits: item.benefits,
            requiredDocuments: item.requiredDocuments,
            applicationProcess: item.applicationProcess,
            officialSourceUrl: item.officialSourceUrl,
            lastVerifiedDate: item.lastVerifiedDate,
            lastVerifiedAt: new Date(item.lastVerifiedDate),
            isActive: true,
          },
        },
        upsert: true,
      },
    }));

    await Scheme.bulkWrite(ops, { ordered: false });
    return true;
  } catch {
    // Non-fatal: static verified catalogue remains available
    return false;
  }
}

export async function listSchemes(query: SchemesListQuery): Promise<{
  data: {
    schemes: SchemeCatalogueItem[];
    total: number;
    categories: string[];
    states: string[];
  };
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer: string;
}> {
  const dbReady = await syncCatalogueToDbIfNeeded();

  let sourceCatalogue: SchemeCatalogueItem[] = VERIFIED_SCHEMES_CATALOGUE;
  let readFromMongo = false;

  if (dbReady) {
    try {
      const dbDocs = await Scheme.find({ isActive: true }).sort({
        level: 1,
        schemeName: 1,
      });
      if (dbDocs.length > 0) {
        sourceCatalogue = dbDocs.map(mapDocToCatalogueItem);
        readFromMongo = true;
      }
    } catch {
      readFromMongo = false;
    }
  }

  const filtered = sourceCatalogue.filter((item) => matchesSchemeFilters(item, query));
  const categories = Array.from(new Set(sourceCatalogue.map((s) => s.category)));
  const states = Array.from(
    new Set(
      sourceCatalogue
        .filter((s) => s.level === 'state')
        .map((s) => s.stateApplicability)
        .concat(AVAILABLE_SCHEME_STATES)
    )
  );

  return {
    data: {
      schemes: filtered,
      total: filtered.length,
      categories,
      states,
    },
    mode: 'live',
    source: readFromMongo
      ? 'MongoDB Verified Government Scheme Catalogue (gov.in portals)'
      : 'Verified Official Government Scheme Catalogue (gov.in portals)',
    persisted: readFromMongo,
    disclaimer: SCHEME_INDICATIVE_DISCLAIMER,
  };
}

export async function getSchemeById(id: string): Promise<{
  data: SchemeCatalogueItem;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer: string;
}> {
  const normalized = id.trim().toLowerCase();
  const dbReady = await syncCatalogueToDbIfNeeded();

  let found: SchemeCatalogueItem | undefined;
  let readFromMongo = false;

  if (dbReady) {
    try {
      const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dbDoc = await Scheme.findOne({
        isActive: true,
        $or: [
          { slugId: normalized },
          { code: new RegExp(`^${escaped}$`, 'i') },
        ],
      });
      if (dbDoc) {
        found = mapDocToCatalogueItem(dbDoc);
        readFromMongo = true;
      }
    } catch {
      readFromMongo = false;
    }
  }

  if (!found) {
    found = VERIFIED_SCHEMES_CATALOGUE.find(
      (s) => s.id.toLowerCase() === normalized || s.code.toLowerCase() === normalized
    );
  }

  if (!found) {
    throw new AppError(`Scheme not found for ID: ${id}`, 404, 'SCHEME_NOT_FOUND');
  }

  return {
    data: found,
    mode: 'live',
    source: readFromMongo
      ? `MongoDB Official Scheme Reference (${found.officialSourceUrl})`
      : `Official Scheme Reference (${found.officialSourceUrl})`,
    persisted: readFromMongo,
    disclaimer: SCHEME_INDICATIVE_DISCLAIMER,
  };
}
