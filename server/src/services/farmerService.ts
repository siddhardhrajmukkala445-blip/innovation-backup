import mongoose from 'mongoose';
import {
  DEMO_PERSISTENCE_DISCLAIMER,
  DEMO_PERSISTENCE_SOURCE,
  demoPersistenceAdapter,
} from '../adapters/demoPersistenceAdapter';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { FarmerProfile, type IFarmerProfile } from '../models';
import type { DataMode, FarmerProfileDTO } from '../types';
import type { CreateFarmerInput, UpdateFarmerInput } from '../validators/farmerValidators';

interface ServiceResult<T> {
  data: T;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}

function isLiveDatabaseActive(): boolean {
  return getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
}

function toFarmerDTO(doc: IFarmerProfile): FarmerProfileDTO {
  return {
    id: String(doc._id),
    displayName: doc.displayName,
    preferredLanguage: doc.preferredLanguage,
    village: doc.village,
    district: doc.district,
    state: doc.state,
    ...(doc.coordinates ? { coordinates: doc.coordinates } : {}),
    landAreaAcres: doc.landAreaAcres,
    crop: doc.crop,
    ...(doc.cropStage ? { cropStage: doc.cropStage } : {}),
    soilType: doc.soilType,
    irrigationMethod: doc.irrigationMethod,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function createFarmerProfile(
  input: CreateFarmerInput
): Promise<ServiceResult<FarmerProfileDTO>> {
  if (!isLiveDatabaseActive()) {
    const created = demoPersistenceAdapter.createFarmer(input);
    return {
      data: created,
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  const created = await FarmerProfile.create({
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
  });

  return {
    data: toFarmerDTO(created),
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}

export async function getFarmerProfileById(
  id: string
): Promise<ServiceResult<FarmerProfileDTO>> {
  if (!isLiveDatabaseActive()) {
    const farmer = demoPersistenceAdapter.getFarmerById(id);
    if (!farmer) {
      throw new AppError(`Demo farmer profile not found for ID: ${id}`, 404, 'FARMER_NOT_FOUND');
    }
    return {
      data: farmer,
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid farmer profile ID format.', 400, 'INVALID_FARMER_ID');
  }

  const farmer = await FarmerProfile.findById(id);
  if (!farmer) {
    throw new AppError(`Farmer profile not found for ID: ${id}`, 404, 'FARMER_NOT_FOUND');
  }

  return {
    data: toFarmerDTO(farmer),
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}

export async function updateFarmerProfile(
  id: string,
  input: UpdateFarmerInput
): Promise<ServiceResult<FarmerProfileDTO>> {
  if (!isLiveDatabaseActive()) {
    const updated = demoPersistenceAdapter.updateFarmer(id, input);
    if (!updated) {
      throw new AppError(`Demo farmer profile not found for ID: ${id}`, 404, 'FARMER_NOT_FOUND');
    }
    return {
      data: updated,
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid farmer profile ID format.', 400, 'INVALID_FARMER_ID');
  }

  const updateFields: Record<string, unknown> = {};
  if (input.displayName !== undefined) updateFields.displayName = input.displayName;
  if (input.preferredLanguage !== undefined) {
    updateFields.preferredLanguage = input.preferredLanguage;
  }
  if (input.village !== undefined) updateFields.village = input.village;
  if (input.district !== undefined) updateFields.district = input.district;
  if (input.state !== undefined) updateFields.state = input.state;
  if (input.coordinates !== undefined) updateFields.coordinates = input.coordinates;
  if (input.landAreaAcres !== undefined) updateFields.landAreaAcres = input.landAreaAcres;
  if (input.crop !== undefined) updateFields.crop = input.crop;
  if (input.cropStage !== undefined) updateFields.cropStage = input.cropStage;
  if (input.soilType !== undefined) updateFields.soilType = input.soilType;
  if (input.irrigationMethod !== undefined) {
    updateFields.irrigationMethod = input.irrigationMethod;
  }

  const updated = await FarmerProfile.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError(`Farmer profile not found for ID: ${id}`, 404, 'FARMER_NOT_FOUND');
  }

  return {
    data: toFarmerDTO(updated),
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}
