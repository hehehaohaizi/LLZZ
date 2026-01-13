
export enum VolumeType {
  UPPER = '卷上',
  MIDDLE = '卷中',
  LOWER = '卷下',
  FULL = '全本'
}

export type RecordType = 'SUTRA' | 'HOLY_NAME';

export interface LogEntry {
  id: string;
  date: string; // ISO format
  type: RecordType;
  volume?: VolumeType;
  count?: number; // For Holy Name
  note?: string;
}

export interface UserStats {
  totalFullSutras: number;
  totalHolyNames: number;
  pendingVolumes: {
    [VolumeType.UPPER]: number;
    [VolumeType.MIDDLE]: number;
    [VolumeType.LOWER]: number;
  };
}
