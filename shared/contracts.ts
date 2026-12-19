export const PROPERTY_TYPES = ['apartment', 'villa', 'commercial', 'land', 'other'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_STATUSES = ['available', 'reserved', 'sold'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const USER_ROLES = ['admin', 'agent'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const MAX_PROPERTY_IMAGES = 6;
export const EMBEDDING_DIMENSIONS = 768;

export interface PropertyContract {
  _id: string;
  workspaceId: string;
  title: string;
  propertyType: PropertyType;
  district: string;
  area: number;
  price: number;
  status: PropertyStatus;
  publicDescription: string;
  privateNotes: string;
  imageUrls: string[];
  createdAt: string;
  updatedAt: string;
}
