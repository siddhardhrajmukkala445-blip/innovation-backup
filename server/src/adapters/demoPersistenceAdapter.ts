import crypto from 'crypto';
import type {
  ConversationDTO,
  ConversationMessageDTO,
  CropReportDTO,
  FarmerProfileDTO,
  SavedProsperityRecommendationDTO,
} from '../types';
import type {
  ConversationListQuery,
  CreateConversationMessageInput,
} from '../validators/conversationValidators';
import type { CreateFarmerInput, UpdateFarmerInput } from '../validators/farmerValidators';

export const DEMO_PERSISTENCE_DISCLAIMER =
  'DEMO DATA / NON-PERSISTENT: MongoDB is unavailable or Demo Mode is active. Records are stored in temporary process memory only and will not survive server restarts.';

export const DEMO_PERSISTENCE_SOURCE = 'Demo In-Memory Persistence Adapter (Non-Persistent)';

class DemoPersistenceAdapter {
  private readonly farmers = new Map<string, FarmerProfileDTO>();
  private readonly conversations = new Map<string, ConversationDTO[]>();
  private readonly cropReports = new Map<string, CropReportDTO[]>();
  private readonly prosperityRecommendations = new Map<
    string,
    SavedProsperityRecommendationDTO[]
  >();

  constructor() {
    this.seedDemoRecords();
  }

  private seedDemoRecords(): void {
    const now = new Date().toISOString();

    const sampleFarmers: FarmerProfileDTO[] = [
      {
        id: 'demo-farmer-1',
        displayName: '[DEMO DATA] Venkata Rao',
        preferredLanguage: 'te',
        village: 'Kothapalli (Sample)',
        district: 'Guntur',
        state: 'Andhra Pradesh',
        coordinates: { latitude: 16.3067, longitude: 80.4365 },
        landAreaAcres: 2.5,
        crop: 'Paddy',
        cropStage: 'Vegetative',
        soilType: 'Alluvial',
        irrigationMethod: 'Canal / Borewell',
        createdAt: now,
        updatedAt: now,
        isDemoData: true,
      },
      {
        id: 'demo-farmer-2',
        displayName: '[DEMO DATA] Savita Devi',
        preferredLanguage: 'hi',
        village: 'Bichpuri (Sample)',
        district: 'Indore',
        state: 'Madhya Pradesh',
        landAreaAcres: 1.8,
        crop: 'Wheat',
        cropStage: 'Crown Root Initiation',
        soilType: 'Black Cotton',
        irrigationMethod: 'Sprinkler',
        createdAt: now,
        updatedAt: now,
        isDemoData: true,
      },
    ];

    for (const farmer of sampleFarmers) {
      this.farmers.set(farmer.id, farmer);
    }

    this.conversations.set('demo-farmer-1', [
      {
        id: 'demo-conv-1',
        farmerId: 'demo-farmer-1',
        module: 'voice-krishi',
        language: 'te',
        title: '[DEMO DATA] Sample Conversation Thread',
        messages: [
          {
            role: 'system',
            content:
              '[DEMO DATA] Sample conversation history. Live AI responses will appear once Gemini and MongoDB are connected.',
            language: 'te',
            mode: 'demo',
            source: DEMO_PERSISTENCE_SOURCE,
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
        isDemoData: true,
      },
    ]);

    this.cropReports.set('demo-farmer-1', [
      {
        id: 'demo-crop-sample-1',
        farmerId: 'demo-farmer-1',
        crop: 'Paddy',
        cropStage: 'Vegetative',
        language: 'te',
        symptoms: ['[DEMO DATA] Yellowing leaves (Sample entry)'],
        imageAnalyzed: false,
        possibleConditions: [
          '[DEMO DATA] Sample report only. Live Gemini Vision diagnosis requires GEMINI_API_KEY and MongoDB.',
        ],
        confidenceLevel: 'unavailable',
        uncertaintyNote:
          'Confidence is unavailable in Demo Mode because no live AI vision call was executed.',
        preventiveMeasures: [
          'Inspect leaf underside and field drainage before taking action.',
          'Consult your local Krishi Vigyan Kendra (KVK) for verified guidance.',
        ],
        expertReferral:
          'Visit your nearest Krishi Vigyan Kendra (KVK) or Mandal Agriculture Officer.',
        triageSummary:
          '[DEMO DATA] Sample report only. Live Gemini Vision diagnosis requires GEMINI_API_KEY and MongoDB.',
        safetyNotice:
          'DEMO DATA / NON-PERSISTENT: Sample crop report stored in temporary memory only.',
        mode: 'demo',
        source: DEMO_PERSISTENCE_SOURCE,
        createdAt: now,
        updatedAt: now,
        isDemoData: true,
      },
    ]);
  }

  createFarmer(input: CreateFarmerInput): FarmerProfileDTO {
    const now = new Date().toISOString();
    const id = `demo-farmer-${crypto.randomUUID().slice(0, 8)}`;

    const record: FarmerProfileDTO = {
      id,
      displayName: input.displayName,
      preferredLanguage: input.preferredLanguage,
      village: input.village,
      district: input.district,
      state: input.state,
      ...(input.coordinates ? { coordinates: input.coordinates } : {}),
      landAreaAcres: input.landAreaAcres,
      crop: input.crop,
      ...(input.cropStage ? { cropStage: input.cropStage } : {}),
      soilType: input.soilType,
      irrigationMethod: input.irrigationMethod,
      createdAt: now,
      updatedAt: now,
      isDemoData: true,
    };

    this.farmers.set(id, record);
    return record;
  }

  getFarmerById(id: string): FarmerProfileDTO | null {
    return this.farmers.get(id) ?? null;
  }

  updateFarmer(id: string, input: UpdateFarmerInput): FarmerProfileDTO | null {
    const existing = this.farmers.get(id);
    if (!existing) return null;

    const updated: FarmerProfileDTO = {
      ...existing,
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.preferredLanguage !== undefined
        ? { preferredLanguage: input.preferredLanguage }
        : {}),
      ...(input.village !== undefined ? { village: input.village } : {}),
      ...(input.district !== undefined ? { district: input.district } : {}),
      ...(input.state !== undefined ? { state: input.state } : {}),
      ...(input.coordinates !== undefined ? { coordinates: input.coordinates } : {}),
      ...(input.landAreaAcres !== undefined ? { landAreaAcres: input.landAreaAcres } : {}),
      ...(input.crop !== undefined ? { crop: input.crop } : {}),
      ...(input.cropStage !== undefined ? { cropStage: input.cropStage } : {}),
      ...(input.soilType !== undefined ? { soilType: input.soilType } : {}),
      ...(input.irrigationMethod !== undefined ? { irrigationMethod: input.irrigationMethod } : {}),
      updatedAt: new Date().toISOString(),
      isDemoData: true,
    };

    this.farmers.set(id, updated);
    return updated;
  }

  getConversationsByFarmerId(
    farmerId: string,
    query: ConversationListQuery
  ): ConversationDTO[] {
    const list = this.conversations.get(farmerId) ?? [];
    const filtered = query.module
      ? list.filter((conv) => conv.module === query.module)
      : list;
    return filtered.slice(0, query.limit);
  }

  addConversationMessage(
    farmerId: string,
    input: CreateConversationMessageInput
  ): { farmerExists: boolean; conversation: ConversationDTO | null } {
    const farmer = this.farmers.get(farmerId);
    if (!farmer) {
      return { farmerExists: false, conversation: null };
    }

    const now = new Date().toISOString();
    const list = this.conversations.get(farmerId) ?? [];
    const newMessage: ConversationMessageDTO = {
      role: input.role,
      content: input.content,
      language: input.language ?? farmer.preferredLanguage,
      mode: 'demo',
      source: input.source ?? DEMO_PERSISTENCE_SOURCE,
      createdAt: now,
    };

    let target = input.conversationId
      ? list.find((conv) => conv.id === input.conversationId)
      : undefined;

    if (target) {
      target.messages.push(newMessage);
      target.updatedAt = now;
    } else {
      target = {
        id: `demo-conv-${crypto.randomUUID().slice(0, 8)}`,
        farmerId,
        module: input.module,
        language: input.language ?? farmer.preferredLanguage,
        ...(input.title ? { title: input.title } : {}),
        messages: [newMessage],
        createdAt: now,
        updatedAt: now,
        isDemoData: true,
      };
      list.unshift(target);
      this.conversations.set(farmerId, list);
    }

    return { farmerExists: true, conversation: target };
  }

  addCropReport(
    farmerId: string,
    report: Omit<CropReportDTO, 'id' | 'farmerId' | 'createdAt' | 'updatedAt' | 'isDemoData'>
  ): CropReportDTO | null {
    const farmer = this.farmers.get(farmerId);
    if (!farmer) {
      return null;
    }

    const now = new Date().toISOString();
    const record: CropReportDTO = {
      ...report,
      id: `crop-demo-${crypto.randomUUID().slice(0, 8)}`,
      farmerId,
      createdAt: now,
      updatedAt: now,
      isDemoData: true,
    };

    const existing = this.cropReports.get(farmerId) ?? [];
    // Prepend newest report so reverse-chronological order holds even within the same millisecond
    existing.unshift(record);
    this.cropReports.set(farmerId, existing);
    return record;
  }

  getCropReportsByFarmerId(
    farmerId: string,
    page: number,
    limit: number
  ): { reports: CropReportDTO[]; total: number } {
    const list = this.cropReports.get(farmerId) ?? [];
    const sorted = [...list].sort((a, b) => {
      const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return diff !== 0 ? diff : 0;
    });
    const total = sorted.length;
    const start = (page - 1) * limit;
    return {
      reports: sorted.slice(start, start + limit),
      total,
    };
  }

  addProsperityRecommendation(
    farmerId: string,
    item: Omit<
      SavedProsperityRecommendationDTO,
      'id' | 'farmerId' | 'createdAt' | 'updatedAt' | 'isDemoData'
    >
  ): SavedProsperityRecommendationDTO | null {
    const farmer = this.farmers.get(farmerId);
    if (!farmer) {
      return null;
    }

    const now = new Date().toISOString();
    const record: SavedProsperityRecommendationDTO = {
      ...item,
      id: `rec-demo-${crypto.randomUUID().slice(0, 8)}`,
      farmerId,
      createdAt: now,
      updatedAt: now,
      isDemoData: true,
    };

    const existing = this.prosperityRecommendations.get(farmerId) ?? [];
    existing.unshift(record);
    this.prosperityRecommendations.set(farmerId, existing);
    return record;
  }

  getProsperityRecommendationsByFarmerId(
    farmerId: string,
    limit: number
  ): SavedProsperityRecommendationDTO[] {
    const list = this.prosperityRecommendations.get(farmerId) ?? [];
    return [...list]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
  }
}

export const demoPersistenceAdapter = new DemoPersistenceAdapter();
