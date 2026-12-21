export type DayId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type NpcId =
  | 'me'
  | 'co_lan'
  | 'be_bin'
  | 'co_ba'
  | 'di_sau'
  | 'than_toc'
  | 'bac_tu'
  | 'mai'
  | 'ba_ngoai';

export type QuestStatus = 'not_started' | 'active' | 'completed';

export type MiniGameId =
  | 'day1_crosswalk'
  | 'day1_traffic_light'
  | 'day2_bakery'
  | 'day2_phone_stop'
  | 'day2_meat_market'
  | 'day2_basket_pack'
  | 'day2_evening_ride'
  | 'day3_bike_check'
  | 'day3_turn_signal'
  | 'day3_bookstore_match'
  | 'day4_helmet_fit'
  | 'day4_ball_safety'
  | 'day5_bus_boarding'
  | 'day5_bus_blind_spot'
  | 'day6_rain_prep'
  | 'day6_rain_escort'
  | 'day7_than_toc_debate';

export interface QuestDef {
  id: string;
  day: DayId;
  type: 'main' | 'side';
  title: string;
  giverId: NpcId;
  giverName: string;
  description: string;
  objectiveText: string;
  targetPos?: { x: number; z: number };
  rewardSafetyPoints: number;
  rewardCoins: number;
  badgeId?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  isSafe: boolean;
  safetyDelta: number;
  coinsDelta?: number;
  feedback: string;
  nextNodeId?: string;
  action?:
    | 'none'
    | 'start_minigame_crosswalk'
    | 'start_minigame_light'
    | 'start_minigame_bakery'
    | 'start_minigame_meat'
    | 'start_minigame_basket'
    | 'start_minigame_evening'
    | 'start_minigame_bike_check'
    | 'start_minigame_turn_signal'
    | 'start_minigame_bookstore'
    | 'start_minigame_helmet_fit'
    | 'start_minigame_ball_safety'
    | 'start_minigame_bus_boarding'
    | 'start_minigame_bus_blind_spot'
    | 'start_minigame_rain_prep'
    | 'start_minigame_rain_escort'
    | 'start_minigame_debate'
    | 'help_bin_cross'
    | 'collect_helmet'
    | 'visit_ba_ngoai'
    | 'complete_day1_gate'
    | 'complete_day2_home'
    | 'than_toc_tempt_day1_red'
    | 'than_toc_tempt_day2_wrongway'
    | 'than_toc_tempt_day3_bike'
    | 'than_toc_tempt_day4_ball'
    | 'than_toc_tempt_day5_bus'
    | 'than_toc_tempt_day6_rain';
}

export interface DialogueNode {
  id: string;
  speakerId: NpcId;
  speakerName: string;
  speakerRole: string;
  text: string;
  choices?: DialogueChoice[];
  nextNodeId?: string;
}

export interface SignEntry {
  id: string;
  code: string;
  name: string;
  category: 'Cấm' | 'Nguy hiểm' | 'Chỉ dẫn' | 'Hiệu lệnh';
  meaning: string;
  tip: string;
  dayIntroduced: DayId;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  day: DayId;
}

export interface CosmeticItem {
  id: string;
  slot: 'helmet' | 'bikeColor';
  name: string;
  colorHex: string;
  price: number;
  description: string;
}

export interface DayReviewQuestion {
  id: string;
  day: DayId;
  q: string;
  opts: string[];
  a: number;
  why: string;
}

export type EndingTier = 'ambassador' | 'careful_friend' | 'growth_lesson';

export interface EndingSummary {
  tier: EndingTier;
  title: string;
  badgeEmoji: string;
  subtitle: string;
  message: string;
  safeRatioPct: number;
  totalSafetyPoints: number;
  unlockedBadgesCount: number;
  unlockedSignsCount: number;
}

export interface DaySummaryData {
  day: DayId;
  dayTitle: string;
  stars: number;
  safetyPointsEarned: number;
  totalSafetyPoints: number;
  coinsEarned: number;
  mistakes: number;
  completedSideQuests: number;
  totalSideQuests: number;
  newBadges: string[];
  newSigns: string[];
  momMessage: string;
  ending?: EndingSummary;
}

export interface StorySaveData {
  version: 1;
  unlockedDay: DayId;
  currentDay: DayId;
  hasStarted: boolean;
  safetyPoints: number;
  coins: number;
  dayStars: Partial<Record<DayId, number>>;
  completedDays: DayId[];
  completedQuests: string[];
  unlockedSigns: string[];
  unlockedBadges: string[];
  ownedCosmetics: string[];
  equippedHelmet: string;
  equippedBikeColor: string;
  safeChoicesCount: number;
  thanTocChoicesCount: number;
}

export interface StoryHudSnapshot {
  active: boolean;
  day: DayId;
  dayTitle: string;
  phaseLabel: string;
  safetyPoints: number;
  daySafetyPoints: number;
  coins: number;
  stars: number;
  mistakes: number;
  mainQuest: {
    id: string;
    title: string;
    objectiveText: string;
    status: QuestStatus;
  } | null;
  sideQuests: Array<{
    id: string;
    title: string;
    objectiveText: string;
    status: QuestStatus;
  }>;
  interactPrompt: {
    id: string;
    label: string;
    sublabel?: string;
  } | null;
  transportMode: 'walk' | 'bike';
  canToggleBike: boolean;
  bikeSpeedKmh: number;
  nearBikeZoneLabel: string;
  phoneCallActive: boolean;
  phoneCallStoppedSafe: boolean;
  hasBread: boolean;
  hasMeat: boolean;
  basketPacked: boolean;
  isDusk: boolean;
  isRaining?: boolean;
  rainGearEquipped?: boolean;
  blindSpotCheckedCount?: number;
  dayTimeSec: number;
  unlockedSignsCount: number;
  totalSignsCount: number;
  unlockedBadgesCount: number;
}
