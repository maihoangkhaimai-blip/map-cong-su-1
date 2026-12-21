import { DayId, StorySaveData } from './storyTypes';

const STORY_SAVE_KEY = 'hanhTrinhAnToanSave_v1';

export function createDefaultStorySave(): StorySaveData {
  return {
    version: 1,
    unlockedDay: 1,
    currentDay: 1,
    hasStarted: false,
    safetyPoints: 0,
    coins: 0,
    dayStars: {},
    completedDays: [],
    completedQuests: [],
    unlockedSigns: ['sign_crosswalk', 'sign_ped_light'],
    unlockedBadges: [],
    ownedCosmetics: ['helmet_yellow', 'bike_teal'],
    equippedHelmet: 'helmet_yellow',
    equippedBikeColor: 'bike_teal',
    safeChoicesCount: 0,
    thanTocChoicesCount: 0,
  };
}

export function loadStorySave(): StorySaveData {
  const def = createDefaultStorySave();
  try {
    const raw = localStorage.getItem(STORY_SAVE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<StorySaveData>;
    const unlockedDay =
      typeof parsed.unlockedDay === 'number' && parsed.unlockedDay >= 1 && parsed.unlockedDay <= 7
        ? (Math.min(7, parsed.unlockedDay) as DayId)
        : 1;
    const currentDay =
      typeof parsed.currentDay === 'number' && parsed.currentDay >= 1 && parsed.currentDay <= 7
        ? (Math.min(unlockedDay, parsed.currentDay) as DayId)
        : 1;
    return {
      ...def,
      ...parsed,
      version: 1,
      unlockedDay,
      currentDay,
      hasStarted: Boolean(parsed.hasStarted),
      safetyPoints: typeof parsed.safetyPoints === 'number' ? Math.max(0, parsed.safetyPoints) : 0,
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : 0,
      dayStars: parsed.dayStars && typeof parsed.dayStars === 'object' ? parsed.dayStars : {},
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
      completedQuests: Array.isArray(parsed.completedQuests) ? parsed.completedQuests : [],
      unlockedSigns:
        Array.isArray(parsed.unlockedSigns) && parsed.unlockedSigns.length > 0
          ? parsed.unlockedSigns
          : def.unlockedSigns,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      ownedCosmetics:
        Array.isArray(parsed.ownedCosmetics) && parsed.ownedCosmetics.length > 0
          ? parsed.ownedCosmetics
          : def.ownedCosmetics,
      equippedHelmet: typeof parsed.equippedHelmet === 'string' ? parsed.equippedHelmet : 'helmet_yellow',
      equippedBikeColor:
        typeof parsed.equippedBikeColor === 'string' ? parsed.equippedBikeColor : 'bike_teal',
      safeChoicesCount: typeof parsed.safeChoicesCount === 'number' ? parsed.safeChoicesCount : 0,
      thanTocChoicesCount: typeof parsed.thanTocChoicesCount === 'number' ? parsed.thanTocChoicesCount : 0,
    };
  } catch {
    return def;
  }
}

export function saveStorySave(data: StorySaveData): void {
  try {
    localStorage.setItem(STORY_SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function resetStorySave(): StorySaveData {
  const fresh = createDefaultStorySave();
  saveStorySave(fresh);
  return fresh;
}
