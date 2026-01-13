
import { LogEntry, VolumeType, UserStats } from './types';

export const calculateStats = (logs: LogEntry[]): UserStats => {
  let upper = 0, middle = 0, lower = 0, fullDirect = 0, holyNames = 0;

  logs.forEach(log => {
    if (log.type === 'SUTRA') {
      if (log.volume === VolumeType.UPPER) upper++;
      else if (log.volume === VolumeType.MIDDLE) middle++;
      else if (log.volume === VolumeType.LOWER) lower++;
      else if (log.volume === VolumeType.FULL) fullDirect++;
    } else if (log.type === 'HOLY_NAME') {
      holyNames += (log.count || 0);
    }
  });

  const setsFromVolumes = Math.min(upper, middle, lower);
  return {
    totalFullSutras: fullDirect + setsFromVolumes,
    totalHolyNames: holyNames,
    pendingVolumes: {
      [VolumeType.UPPER]: upper - setsFromVolumes,
      [VolumeType.MIDDLE]: middle - setsFromVolumes,
      [VolumeType.LOWER]: lower - setsFromVolumes,
    }
  };
};

export const formatDateFull = (dateInput: string) => {
  if (!dateInput) return "";
  try {
    const datePart = dateInput.includes('T') ? dateInput.split('T')[0] : dateInput;
    const [year, month, day] = datePart.split('-').map(Number);
    return `${year}年${month}月${day}日`;
  } catch (e) {
    return "日期错误";
  }
};

export const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
