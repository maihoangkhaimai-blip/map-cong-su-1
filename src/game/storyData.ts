import {
  BadgeDef,
  CosmeticItem,
  DayId,
  DayReviewQuestion,
  DialogueNode,
  EndingSummary,
  NpcId,
  QuestDef,
  SignEntry,
} from './storyTypes';
import { MAP2_SCALE } from './types';

export interface DayMeta {
  day: DayId;
  title: string;
  subtitle: string;
  implemented: boolean;
  summary: string;
  skills: string[];
}

export const STORY_DAYS: DayMeta[] = [
  {
    day: 1,
    title: 'Ngày 1 · Ngày đầu đến trường',
    subtitle: 'Đi bộ an toàn, giúp bé Bin & qua vạch kẻ trắng',
    implemented: true,
    summary: 'An làm quen khu phố mới, học quan sát Trái–Phải–Trái, tuân thủ đèn tín hiệu và giúp bé Bin.',
    skills: ['Nhìn Trái–Phải–Trái', 'Đèn tín hiệu đi bộ', 'Giúp bé Bin', 'Tìm mũ bảo hiểm'],
  },
  {
    day: 2,
    title: 'Ngày 2 · Bánh mì và thịt',
    subtitle: 'Đi xe đạp, dựng xe đúng chỗ & tấp lề nghe điện thoại',
    implemented: true,
    summary: 'Tan học An ghé tiệm bánh mì cô Ba, tấp lề dừng xe nghe điện thoại mẹ, đi chợ mua thịt cùng dì Sáu.',
    skills: ['Dựng xe đúng nơi', 'Dừng xe nghe máy', 'Đi bộ trong chợ', 'Phanh kịp lúc chập tối'],
  },
  {
    day: 3,
    title: 'Ngày 3 · Hiệu sách và những tấm biển',
    subtitle: 'Kiểm tra xe đạp cùng Bác Tư, ra hiệu khi rẽ & đọc biển báo',
    implemented: true,
    summary: 'An ghé tiệm sửa xe Bác Tư kiểm tra phanh-chuông-lốp, tập ra hiệu tay khi rẽ và mua sách ATGT tại Nhà Sách.',
    skills: ['Kiểm tra 5 bộ phận xe', 'Ra hiệu tay khi rẽ', 'Nhận diện 14 biển báo'],
  },
  {
    day: 4,
    title: 'Ngày 4 · Ván cờ vua với bạn',
    subtitle: 'Cài mũ bảo hiểm chuẩn 2 ngón tay & đấu cờ vua cùng Mai',
    implemented: true,
    summary: 'An cùng Mai tới bàn cờ vua sân trường, học cách chỉnh quai mũ vừa khít và bình tĩnh suy nghĩ từng nước đi.',
    skills: ['Đội mũ chuẩn 2 ngón', 'Đấu cờ vua cùng Mai', 'Bình tĩnh quan sát'],
  },
  {
    day: 5,
    title: 'Ngày 5 · Đi thăm bà bằng xe buýt',
    subtitle: 'Xếp hàng lên xe buýt, tìm điểm mù bằng phím V (FPS) & thăm bà ngoại',
    implemented: true,
    summary: 'An xếp hàng ở trạm xe buýt, dùng Góc nhìn thứ nhất (phím V) kiểm tra điểm mù quanh xe buýt rồi tới nhà bà ngoại.',
    skills: ['Xếp hàng xe buýt', 'Điểm mù xe buýt (FPS)', 'Qua đường thăm bà'],
  },
  {
    day: 6,
    title: 'Ngày 6 · Cơn mưa bất ngờ',
    subtitle: 'Áo mưa gọn sáng màu, đường trơn phanh sớm & đón bé Bin',
    implemented: true,
    summary: 'Trời đổ mưa lớn khiến đường trơn và phanh trượt xa hơn. An chọn áo mưa an toàn và đưa bé Bin về nhà.',
    skills: ['Chọn áo mưa gọn sáng màu', 'Phanh sớm đường trơn', 'Đưa bé Bin về an toàn'],
  },
  {
    day: 7,
    title: 'Ngày 7 · Ngày hội An toàn Giao thông',
    subtitle: 'Tổng hợp thử thách tại sân trường & đối thoại cuối cùng với Thần Tốc',
    implemented: true,
    summary: 'Cả khu phố hội tụ tại sân trường! An đối mặt màn tranh luận cuối với Thần Tốc để mở 1 trong 3 kết thúc.',
    skills: ['Tổng hợp 7 ngày', 'Phản biện Thần Tốc', 'Mở khóa 3 kết thúc'],
  },
];

export const NPC_INFO: Record<
  NpcId,
  { name: string; role: string; avatar: string; accentBg: string }
> = {
  me: { name: 'Mẹ', role: 'Người nhắc nhở ấm áp', avatar: '👩', accentBg: '#fde68a' },
  co_lan: { name: 'Cô Lan', role: 'Cảnh sát giao thông', avatar: '👮‍♀️', accentBg: '#bae6fd' },
  be_bin: { name: 'Bé Bin', role: 'Em nhỏ hàng xóm', avatar: '🧒', accentBg: '#bbf7d0' },
  co_ba: { name: 'Cô Ba', role: 'Chủ tiệm bánh mì', avatar: '🥖', accentBg: '#fecdd3' },
  di_sau: { name: 'Dì Sáu', role: 'Người bán thịt ở chợ', avatar: '🥩', accentBg: '#fed7aa' },
  than_toc: { name: 'Thần Tốc', role: 'Kẻ xúi đi ẩu', avatar: '⚡', accentBg: '#fca5a5' },
  bac_tu: { name: 'Bác Tư', role: 'Thợ sửa xe đầu ngõ', avatar: '🔧', accentBg: '#e2e8f0' },
  mai: { name: 'Mai', role: 'Bạn cùng lớp', avatar: '🎒', accentBg: '#ddd6fe' },
  ba_ngoai: { name: 'Bà ngoại', role: 'Cuối khu phố', avatar: '👵', accentBg: '#fef3c7' },
};

export const TRAFFIC_SIGNS: SignEntry[] = [
  {
    id: 'sign_crosswalk',
    code: 'I.423a',
    name: 'Vạch người đi bộ sang đường',
    category: 'Chỉ dẫn',
    meaning: 'Báo hiệu nơi có vạch kẻ trắng dành cho người đi bộ qua đường an toàn.',
    tip: 'Luôn qua đường đúng vạch kẻ trắng và bấm L nhìn Trái – Phải – Trái trước khi bước xuống.',
    dayIntroduced: 1,
  },
  {
    id: 'sign_ped_light',
    code: 'Đèn đi bộ',
    name: 'Đèn tín hiệu người đi bộ',
    category: 'Hiệu lệnh',
    meaning: 'Hình người xanh: được phép qua sau khi quan sát. Hình người đỏ: đứng chờ trên vỉa hè.',
    tip: 'Dù đường vắng cũng không vượt đèn đỏ vì xe rẽ bất ngờ có thể lao tới.',
    dayIntroduced: 1,
  },
  {
    id: 'sign_stop',
    code: 'R.122',
    name: 'Biển STOP (Dừng lại)',
    category: 'Hiệu lệnh',
    meaning: 'Bắt buộc mọi phương tiện dừng hẳn trước vạch dừng để quan sát đường cắt ngang.',
    tip: 'Gặp biển STOP ở ngã ba/ngã tư, hãy dừng lại quan sát hai phía rồi mới tiếp tục.',
    dayIntroduced: 1,
  },
  {
    id: 'sign_blind_spot',
    code: 'W.227',
    name: 'Cảnh báo công trường & Điểm mù',
    category: 'Nguy hiểm',
    meaning: 'Cảnh báo xe tải công trình ra vào và khu vực điểm mù tài xế không nhìn thấy.',
    tip: 'Nghe còi + thấy đèn chớp: đứng chờ ở ô vàng an toàn, tuyệt đối tránh xa vùng đỏ quanh xe tải.',
    dayIntroduced: 1,
  },
  {
    id: 'sign_bike_park',
    code: 'I.408',
    name: 'Nơi đỗ / dựng xe đạp đúng chỗ',
    category: 'Chỉ dẫn',
    meaning: 'Khu vực quy định để dựng xe gọn gàng trên vỉa hè, không cản lối đi bộ hay lòng đường.',
    tip: 'Khi mua đồ ở tiệm bánh mì hay chợ, luôn dắt xe vào đúng bãi dựng xe rồi mới đi bộ vào.',
    dayIntroduced: 2,
  },
  {
    id: 'sign_no_entry',
    code: 'P.102',
    name: 'Cấm đi ngược chiều',
    category: 'Cấm',
    meaning: 'Cấm các loại xe đi vào theo chiều đặt biển (trừ xe ưu tiên theo luật).',
    tip: 'Tuyệt đối không nghe Thần Tốc đi ngược chiều để rút ngắn đường — rất dễ đối đầu xe khác!',
    dayIntroduced: 2,
  },
  {
    id: 'sign_no_bike',
    code: 'P.110a',
    name: 'Cấm xe đạp',
    category: 'Cấm',
    meaning: 'Báo hiệu đoạn đường hoặc lối đi riêng cấm xe đạp đi vào.',
    tip: 'Khi gặp biển viền đỏ có hình xe đạp gạch chéo, hãy xuống dắt bộ hoặc đi theo tuyến khác.',
    dayIntroduced: 3,
  },
  {
    id: 'sign_no_pedestrian',
    code: 'P.112',
    name: 'Cấm người đi bộ',
    category: 'Cấm',
    meaning: 'Cấm người đi bộ đi vào đoạn đường có nhiều xe cơ giới tốc độ cao hoặc công trình nguy hiểm.',
    tip: 'Tuyệt đối không đi tắt vào đường cấm người đi bộ — hãy đi vòng theo vỉa hè an toàn.',
    dayIntroduced: 3,
  },
  {
    id: 'sign_intersection',
    code: 'W.205a',
    name: 'Đường giao nhau',
    category: 'Nguy hiểm',
    meaning: 'Báo trước sắp đến nơi có đường giao nhau cùng mức, có xe từ hướng khác cắt ngang.',
    tip: 'Giảm tốc độ, đặt tay gần phanh và quan sát cả hai phía trước khi qua ngã ba, ngã tư.',
    dayIntroduced: 3,
  },
  {
    id: 'sign_school_zone',
    code: 'W.225',
    name: 'Cảnh báo trẻ em / Khu vực trường học',
    category: 'Nguy hiểm',
    meaning: 'Báo trước đoạn đường thường xuyên có học sinh qua lại gần cổng trường hoặc sân chơi.',
    tip: 'Các phương tiện phải đi thật chậm; học sinh cũng không chạy giỡn bất ngờ từ cổng ra lòng đường.',
    dayIntroduced: 4,
  },
  {
    id: 'sign_yield',
    code: 'W.208',
    name: 'Giao nhau với đường ưu tiên',
    category: 'Nguy hiểm',
    meaning: 'Tam giác lộn ngược cảnh báo phải nhường đường cho các xe đang đi trên đường chính.',
    tip: 'Từ ngõ hoặc đường nhánh đi ra đại lộ, luôn dừng quan sát và nhường xe trên đường lớn đi trước.',
    dayIntroduced: 4,
  },
  {
    id: 'sign_bus_stop',
    code: 'I.434',
    name: 'Điểm dừng xe buýt',
    category: 'Chỉ dẫn',
    meaning: 'Chỉ dẫn vị trí hành khách đứng chờ và lên xuống xe buýt đúng nơi quy định.',
    tip: 'Đứng gọn sau vạch vàng trên vỉa hè, nhường người trên xe xuống hết rồi mới xếp hàng bước lên.',
    dayIntroduced: 5,
  },
  {
    id: 'sign_roundabout',
    code: 'R.303',
    name: 'Nơi giao nhau chạy theo vòng xuyến',
    category: 'Hiệu lệnh',
    meaning: 'Bắt buộc các xe phải chạy vòng quanh đảo an toàn theo chiều ngược kim đồng hồ.',
    tip: 'Đi chậm, quan sát xe đang ở trong vòng xuyến và ra tín hiệu tay rõ ràng trước khi tách làn.',
    dayIntroduced: 5,
  },
  {
    id: 'sign_slippery',
    code: 'W.222a',
    name: 'Đường trơn trượt',
    category: 'Nguy hiểm',
    meaning: 'Cảnh báo mặt đường trơn khi trời mưa hoặc có dầu mỡ, quãng đường phanh dài hơn.',
    tip: 'Trời mưa không bóp phanh gấp một bên hay cua gắt; hãy giảm tốc và phanh sớm từ xa.',
    dayIntroduced: 6,
  },
];

export const BADGE_DEFS: BadgeDef[] = [
  {
    id: 'badge_first_cross',
    name: 'Qua đường chuẩn',
    description: 'Nhìn Trái–Phải–Trái và qua đường đúng vạch cùng cô Lan ở Ngày 1.',
    icon: '🦓',
    day: 1,
  },
  {
    id: 'badge_kind_friend',
    name: 'Bạn nhỏ tốt bụng',
    description: 'Giúp bé Bin qua đường an toàn và tìm lại chiếc mũ bảo hiểm thất lạc.',
    icon: '💛',
    day: 1,
  },
  {
    id: 'badge_smart_shopper',
    name: 'Người mua sắm thông minh',
    description: 'Dựng xe đúng chỗ, mua bánh mì cô Ba và chọn thịt tươi chuẩn kiểm dịch ở chợ dì Sáu.',
    icon: '🧺',
    day: 2,
  },
  {
    id: 'badge_safe_caller',
    name: 'Không nghe máy khi lái',
    description: 'Tấp vào lề, dừng hẳn xe đạp rồi mới nghe điện thoại của mẹ.',
    icon: '📵',
    day: 2,
  },
  {
    id: 'badge_night_rider',
    name: 'Tay lái chập tối vững vàng',
    description: 'Phanh đúng lúc, tránh ổ gà và về nhà an toàn trong Ngày 2.',
    icon: '🚲',
    day: 2,
  },
  {
    id: 'badge_bike_inspector',
    name: 'Thợ kiểm tra xe nhí',
    description: 'Kiểm tra đủ 5 bộ phận an toàn của xe đạp cùng Bác Tư và ra hiệu tay khi rẽ.',
    icon: '🔧',
    day: 3,
  },
  {
    id: 'badge_sign_collector',
    name: 'Bậc thầy biển báo',
    description: 'Ghép đúng biển báo giao thông tại Nhà Sách trong Ngày 3.',
    icon: '🪧',
    day: 3,
  },
  {
    id: 'badge_helmet_pro',
    name: 'Đội mũ chuẩn 2 ngón',
    description: 'Điều chỉnh mũ bảo hiểm vừa vặn và cài quai chắc chắn cùng Mai.',
    icon: '🪖',
    day: 4,
  },
  {
    id: 'badge_no_chase_ball',
    name: 'Kỳ thủ bình tĩnh',
    description: 'Hoàn thành ván cờ vua cùng Mai ở Ngày 4 với tinh thần điềm tĩnh, quan sát kỹ trước khi đi.',
    icon: '♟️',
    day: 4,
  },
  {
    id: 'badge_bus_etiquette',
    name: 'Hành khách văn minh',
    description: 'Xếp hàng sau vạch vàng và nhường người xuống xe buýt trước ở Ngày 5.',
    icon: '🚌',
    day: 5,
  },
  {
    id: 'badge_blind_spot_eye',
    name: 'Đôi mắt tinh tường FPS',
    description: 'Bật góc nhìn thứ nhất (phím V) kiểm tra các vùng điểm mù quanh xe buýt.',
    icon: '👁️',
    day: 5,
  },
  {
    id: 'badge_rain_ready',
    name: 'Trang phục mưa sáng màu',
    description: 'Chọn áo mưa gọn màu sáng thay vì cầm ô che tầm nhìn khi đạp xe.',
    icon: '🧥',
    day: 6,
  },
  {
    id: 'badge_rain_guardian',
    name: 'Người dẫn đường ngày mưa',
    description: 'Phanh sớm trên mặt đường trơn và đưa bé Bin về nhà an toàn trong cơn mưa.',
    icon: '🌧️',
    day: 6,
  },
  {
    id: 'badge_safety_ambassador',
    name: 'Đại sứ An toàn Giao thông',
    description: 'Hoàn thành Ngày hội An toàn Giao thông và vượt qua thử thách cuối với Thần Tốc.',
    icon: '🏆',
    day: 7,
  },
];

export const COSMETIC_ITEMS: CosmeticItem[] = [
  {
    id: 'helmet_yellow',
    slot: 'helmet',
    name: 'Mũ vàng Nắng Mai',
    colorHex: '#ffb703',
    price: 0,
    description: 'Mũ mặc định sáng màu giúp tài xế dễ nhận ra An từ xa.',
  },
  {
    id: 'helmet_blue',
    slot: 'helmet',
    name: 'Mũ xanh Cảnh Sát Nhí',
    colorHex: '#1d70b8',
    price: 40,
    description: 'Màu xanh dương nổi bật, trang bị cho Đại sứ giao thông tương lai.',
  },
  {
    id: 'helmet_mint',
    slot: 'helmet',
    name: 'Mũ bạc hà Tươi Mát',
    colorHex: '#2a9d8f',
    price: 60,
    description: 'Mũ nhẹ thoáng khí, hợp cho các chuyến đi xe đạp quanh khu phố.',
  },
  {
    id: 'bike_teal',
    slot: 'bikeColor',
    name: 'Xe đạp Xanh Ngọc',
    colorHex: '#0ea5e9',
    price: 0,
    description: 'Chiếc xe đạp đồng hành cùng An từ Ngày 2.',
  },
  {
    id: 'bike_amber',
    slot: 'bikeColor',
    name: 'Xe đạp Cam Năng Động',
    colorHex: '#f97316',
    price: 50,
    description: 'Sơn cam rực rỡ giúp người đi đường dễ quan sát vào lúc chập tối.',
  },
  {
    id: 'bike_rose',
    slot: 'bikeColor',
    name: 'Xe đạp Hồng Anh Đào',
    colorHex: '#e11d48',
    price: 70,
    description: 'Phiên bản kỷ niệm khu phố an toàn.',
  },
];

export const DAY1_QUESTS: QuestDef[] = [
  {
    id: 'd1_main_school',
    day: 1,
    type: 'main',
    title: 'Đến trường ngày đầu an toàn',
    giverId: 'me',
    giverName: 'Mẹ',
    description: 'Đi bộ từ nhà An (chung cư NW) khám phá khu phố rộng 320×320m, trò chuyện cùng cô Lan và đi tới cổng trường.',
    objectiveText: 'Khám phá khu phố & tới cổng trường (có thể ghé gặp cô Lan)',
    targetPos: { x: -9.2 * MAP2_SCALE, z: -3.4 * MAP2_SCALE },
    rewardSafetyPoints: 150,
    rewardCoins: 30,
    badgeId: 'badge_first_cross',
  },
  {
    id: 'd1_side_bin',
    day: 1,
    type: 'side',
    title: 'Giúp bé Bin qua đường',
    giverId: 'be_bin',
    giverName: 'Bé Bin',
    description: 'Bé Bin đang đứng lúng túng ở mép vỉa hè công viên. Hãy nói chuyện với bé Bin (phím E) và chọn cách qua đường an toàn.',
    objectiveText: 'Nói chuyện với bé Bin ở góc công viên',
    targetPos: { x: -9.8 * MAP2_SCALE, z: -5.2 * MAP2_SCALE },
    rewardSafetyPoints: 80,
    rewardCoins: 20,
  },
  {
    id: 'd1_side_helmet',
    day: 1,
    type: 'side',
    title: 'Tìm chiếc mũ bảo hiểm thất lạc',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description: 'Một bạn nhỏ làm rơi chiếc mũ bảo hiểm ở góc công viên gần thư viện. Hãy nhặt lại (phím E) để cô Lan trao trả.',
    objectiveText: 'Nhặt mũ bảo hiểm ở góc công viên',
    targetPos: { x: -17.2 * MAP2_SCALE, z: -3.5 * MAP2_SCALE },
    rewardSafetyPoints: 70,
    rewardCoins: 25,
    badgeId: 'badge_kind_friend',
  },
];

export const DAY2_QUESTS: QuestDef[] = [
  {
    id: 'd2_main_errands',
    day: 2,
    type: 'main',
    title: 'Bánh mì, thịt tươi & đường về nhà',
    giverId: 'me',
    giverName: 'Mẹ',
    description:
      'Tan học, An đạp xe ghé tiệm bánh mì cô Ba (dựng xe đúng chỗ!), nghe điện thoại của mẹ khi đã tấp lề dừng hẳn, mua thịt ở chợ dì Sáu, xếp giỏ xe gọn rồi chạy an toàn về nhà.',
    objectiveText: 'Đạp xe tới bãi dựng xe Tiệm bánh mì cô Ba',
    targetPos: { x: -16.0 * MAP2_SCALE, z: 15.6 * MAP2_SCALE },
    rewardSafetyPoints: 200,
    rewardCoins: 45,
    badgeId: 'badge_night_rider',
  },
  {
    id: 'd2_side_bread_etiquette',
    day: 2,
    type: 'side',
    title: 'Dựng xe đúng nơi quy định',
    giverId: 'co_ba',
    giverName: 'Cô Ba',
    description: 'Đừng dựng xe giữa lối đi hay lòng đường — hãy dắt xe vào ô ĐỖ XE ĐẠP trước tiệm bánh mì và chợ.',
    objectiveText: 'Đỗ xe vào ô xanh trước tiệm cô Ba & bấm E xuống xe',
    targetPos: { x: -16.0 * MAP2_SCALE, z: 15.6 * MAP2_SCALE },
    rewardSafetyPoints: 60,
    rewardCoins: 15,
    badgeId: 'badge_smart_shopper',
  },
  {
    id: 'd2_side_safe_phone',
    day: 2,
    type: 'side',
    title: 'Tấp lề dừng xe mới nghe máy',
    giverId: 'me',
    giverName: 'Mẹ',
    description: 'Khi mẹ gọi điện giữa đường về, tuyệt đối không vừa chạy xe vừa nghe máy. Hãy tấp vào vỉa hè/lề đường và dừng hẳn!',
    objectiveText: 'Tấp vào lề & dừng hẳn khi điện thoại reo',
    rewardSafetyPoints: 90,
    rewardCoins: 20,
    badgeId: 'badge_safe_caller',
  },
];

export const DAY3_QUESTS: QuestDef[] = [
  {
    id: 'd3_main_bookstore',
    day: 3,
    type: 'main',
    title: 'Kiểm tra xe & Ghé Nhà Sách mua cẩm nang',
    giverId: 'bac_tu',
    giverName: 'Bác Tư',
    description:
      'Ghé tiệm sửa xe Bác Tư kiểm tra 5 bộ phận xe đạp, tập ra hiệu tay khi rẽ qua ngã ba và tới Nhà Sách ghép đôi các biển báo giao thông.',
    objectiveText: 'Đạp xe tới tiệm sửa xe Bác Tư ở vỉa hè Tây Nam',
    targetPos: { x: -10.8 * MAP2_SCALE, z: 15.6 * MAP2_SCALE },
    rewardSafetyPoints: 200,
    rewardCoins: 45,
    badgeId: 'badge_sign_collector',
  },
  {
    id: 'd3_side_bike_check',
    day: 3,
    type: 'side',
    title: 'Kiểm tra 5 điểm an toàn xe đạp',
    giverId: 'bac_tu',
    giverName: 'Bác Tư',
    description: 'Kiểm tra phanh, chuông, lốp căng hơi, đèn phản quang và yên xe cùng Bác Tư.',
    objectiveText: 'Kiểm tra xe đạp cùng Bác Tư (E)',
    targetPos: { x: -10.8 * MAP2_SCALE, z: 15.6 * MAP2_SCALE },
    rewardSafetyPoints: 80,
    rewardCoins: 20,
    badgeId: 'badge_bike_inspector',
  },
  {
    id: 'd3_side_signs',
    day: 3,
    type: 'side',
    title: 'Thu thập biển báo quanh khu phố',
    giverId: 'me',
    giverName: 'Mẹ',
    description: 'Đọc các biển báo Cấm xe đạp, Cấm người đi bộ hoặc Đường giao nhau dọc vỉa hè bằng phím E.',
    objectiveText: 'Đọc thêm ít nhất 1 biển báo mới trên phố (E)',
    rewardSafetyPoints: 70,
    rewardCoins: 20,
  },
];

export const DAY4_QUESTS: QuestDef[] = [
  {
    id: 'd4_main_match',
    day: 4,
    type: 'main',
    title: 'Ván cờ vua cùng Mai',
    giverId: 'mai',
    giverName: 'Mai',
    description:
      'Gặp Mai ở bàn cờ sân trường, chỉnh mũ bảo hiểm vừa vặn 2 ngón tay và thi đấu một ván cờ vua cùng Mai.',
    objectiveText: 'Gặp bạn Mai tại bàn cờ sân trường (NE)',
    targetPos: { x: 12.2 * MAP2_SCALE, z: -11.6 * MAP2_SCALE },
    rewardSafetyPoints: 200,
    rewardCoins: 45,
    badgeId: 'badge_no_chase_ball',
  },
  {
    id: 'd4_side_helmet_fit',
    day: 4,
    type: 'side',
    title: 'Đội mũ chuẩn 2 ngón tay',
    giverId: 'mai',
    giverName: 'Mai',
    description: 'Điều chỉnh vành mũ ngang trán, quai đeo vừa khít 2 ngón tay và cài khóa chắc chắn.',
    objectiveText: 'Hoàn thành kiểm tra đội mũ bảo hiểm đúng cách',
    targetPos: { x: 12.2 * MAP2_SCALE, z: -11.6 * MAP2_SCALE },
    rewardSafetyPoints: 85,
    rewardCoins: 20,
    badgeId: 'badge_helmet_pro',
  },
  {
    id: 'd4_side_school_signs',
    day: 4,
    type: 'side',
    title: 'Quan sát biển khu vực trường học',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description: 'Tìm đọc biển Cảnh báo trẻ em (W.225) hoặc Nhường đường (W.208) quanh khu phố.',
    objectiveText: 'Đọc biển báo gần trường học (E)',
    rewardSafetyPoints: 65,
    rewardCoins: 15,
  },
];

export const DAY5_QUESTS: QuestDef[] = [
  {
    id: 'd5_main_bus_grandma',
    day: 5,
    type: 'main',
    title: 'Đi xe buýt an toàn & Thăm bà ngoại',
    giverId: 'ba_ngoai',
    giverName: 'Bà ngoại',
    description:
      'Tới Trạm xe buýt xếp hàng văn minh, dùng Góc nhìn thứ nhất (phím V) kiểm tra điểm mù quanh xe buýt rồi sang nhà bà ngoại ở góc Đông Nam.',
    objectiveText: 'Tới Trạm xe buýt phía Tây Nam (xếp hàng lên xe)',
    targetPos: { x: -16.2 * MAP2_SCALE, z: 10.8 * MAP2_SCALE },
    rewardSafetyPoints: 220,
    rewardCoins: 50,
    badgeId: 'badge_bus_etiquette',
  },
  {
    id: 'd5_side_blind_spot_fps',
    day: 5,
    type: 'side',
    title: 'Soi điểm mù xe buýt bằng FPS (Phím V)',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description: 'Bấm phím V vào Góc nhìn thứ nhất, kiểm tra 3 vùng điểm mù quanh xe buýt và hoàn thành bài kiểm tra gương.',
    objectiveText: 'Bấm phím V & kiểm tra vùng đỏ quanh xe buýt',
    targetPos: { x: -15.5 * MAP2_SCALE, z: 2.5 * MAP2_SCALE },
    rewardSafetyPoints: 100,
    rewardCoins: 25,
    badgeId: 'badge_blind_spot_eye',
  },
  {
    id: 'd5_side_bus_sign',
    day: 5,
    type: 'side',
    title: 'Nhận diện biển Trạm xe buýt & Vòng xuyến',
    giverId: 'ba_ngoai',
    giverName: 'Bà ngoại',
    description: 'Đọc biển báo Điểm dừng xe buýt (I.434) hoặc Vòng xuyến (R.303) trên đường đi thăm bà.',
    objectiveText: 'Đọc biển Điểm dừng xe buýt gần trạm (E)',
    rewardSafetyPoints: 65,
    rewardCoins: 15,
  },
];

export const DAY6_QUESTS: QuestDef[] = [
  {
    id: 'd6_main_rain_escort',
    day: 6,
    type: 'main',
    title: 'Trang bị áo mưa & Đón bé Bin về nhà',
    giverId: 'me',
    giverName: 'Mẹ',
    description:
      'Trời bất ngờ đổ mưa! Chọn áo mưa gọn màu sáng, chạy xe cẩn thận (đường trơn phanh trượt xa hơn!) tới cổng trường đón bé Bin và đưa về nhà.',
    objectiveText: 'Chuẩn bị áo mưa gọn sáng màu & đón bé Bin ở cổng trường',
    targetPos: { x: 10.8 * MAP2_SCALE, z: -7.2 * MAP2_SCALE },
    rewardSafetyPoints: 220,
    rewardCoins: 50,
    badgeId: 'badge_rain_guardian',
  },
  {
    id: 'd6_side_rain_prep',
    day: 6,
    type: 'side',
    title: 'Chọn đúng trang phục đi mưa',
    giverId: 'me',
    giverName: 'Mẹ',
    description: 'Khi đạp xe trời mưa, mặc áo mưa gọn sáng màu có phản quang — không cầm ô che tầm nhìn!',
    objectiveText: 'Chọn bộ trang phục đi mưa an toàn',
    rewardSafetyPoints: 80,
    rewardCoins: 20,
    badgeId: 'badge_rain_ready',
  },
  {
    id: 'd6_side_slippery_sign',
    day: 6,
    type: 'side',
    title: 'Chú ý biển Đường trơn trượt',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description: 'Đọc biển Đường trơn (W.222a) và phanh sớm trước các vũng nước.',
    objectiveText: 'Đọc biển Đường trơn trượt (E)',
    rewardSafetyPoints: 65,
    rewardCoins: 15,
  },
];

export const DAY7_QUESTS: QuestDef[] = [
  {
    id: 'd7_main_festival',
    day: 7,
    type: 'main',
    title: 'Ngày hội An toàn & Màn tranh luận cuối',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description:
      'Đi tới Sân trường dự Ngày hội An toàn Giao thông, trò chuyện cùng mọi người và đối thoại phản biện cuối cùng với Thần Tốc để mở khóa Kết thúc hành trình 7 ngày!',
    objectiveText: 'Tới sân trường gặp Cô Lan & đối mặt Thần Tốc',
    targetPos: { x: 8.8 * MAP2_SCALE, z: -11.6 * MAP2_SCALE },
    rewardSafetyPoints: 250,
    rewardCoins: 60,
    badgeId: 'badge_safety_ambassador',
  },
  {
    id: 'd7_side_greet_neighbors',
    day: 7,
    type: 'side',
    title: 'Hỏi thăm bạn bè trước giờ khai mạc',
    giverId: 'mai',
    giverName: 'Mai',
    description: 'Trò chuyện cùng Mai hoặc Bác Tư ở sân trường trước khi bước lên sân khấu tranh luận.',
    objectiveText: 'Nói chuyện với Mai hoặc Bác Tư ở sân trường (E)',
    targetPos: { x: 6.4 * MAP2_SCALE, z: -11.6 * MAP2_SCALE },
    rewardSafetyPoints: 70,
    rewardCoins: 20,
  },
  {
    id: 'd7_side_all_signs',
    day: 7,
    type: 'side',
    title: 'Hoàn thiện bộ Sổ tay biển báo',
    giverId: 'co_lan',
    giverName: 'Cô Lan',
    description: 'Kiểm tra và đọc thêm biển báo còn thiếu trên đường tới trường.',
    objectiveText: 'Ghé đọc biển báo dọc đường (E)',
    rewardSafetyPoints: 70,
    rewardCoins: 20,
  },
];

export const STORY_QUESTS_BY_DAY: Record<DayId, QuestDef[]> = {
  1: DAY1_QUESTS,
  2: DAY2_QUESTS,
  3: DAY3_QUESTS,
  4: DAY4_QUESTS,
  5: DAY5_QUESTS,
  6: DAY6_QUESTS,
  7: DAY7_QUESTS,
};

export const STORY_DIALOGUES: Record<string, DialogueNode> = {
  // === NGÀY 1 ===
  d1_mom_intro: {
    id: 'd1_mom_intro',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Chung cư Khu phố mới',
    text: 'Chào buổi sáng An! Hôm nay là ngày đầu tiên đến trường mới. Con nhớ đi bộ trên vỉa hè, chỉ qua đường ở vạch kẻ trắng và nghe lời cô Lan cảnh sát giao thông nhé!',
    nextNodeId: 'd1_mom_intro_2',
  },
  d1_mom_intro_2: {
    id: 'd1_mom_intro_2',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Mẹ dặn dò',
    text: 'Đi chậm lại một chút, về nhà an toàn mới là nhanh nhất. Con thử nhìn quanh bằng phím V (góc nhìn thứ nhất) hoặc đi bộ theo mũi tên vàng tới gặp cô Lan nhé!',
  },

  d1_be_bin: {
    id: 'd1_be_bin',
    speakerId: 'be_bin',
    speakerName: 'Bé Bin',
    speakerRole: 'Em nhỏ hàng xóm',
    text: 'Anh An ơi! Em muốn qua đường sang phía trường học nhưng xe cộ chạy nhanh quá em sợ lắm… Hay mình chạy thật nhanh qua bây giờ nhé? Đèn đang ĐỎ nhưng không thấy xe nào gần đâu!',
    choices: [
      {
        id: 'bin_safe',
        label: 'Chờ đèn XANH ở vạch trắng, nhìn Trái–Phải–Trái rồi anh dắt em qua!',
        isSafe: true,
        safetyDelta: 40,
        coinsDelta: 10,
        feedback: 'Bé Bin reo vui: "Dạ! Em sẽ đứng trên vỉa hè chờ cùng anh An!" (+40 Điểm An Toàn)',
        action: 'help_bin_cross',
      },
      {
        id: 'bin_rush',
        label: 'Nghe Thần Tốc, chạy ù qua luôn cho kịp giờ!',
        isSafe: false,
        safetyDelta: -25,
        feedback:
          'Thần Tốc cười khoái chí ⚡ — nhưng một chiếc xe vừa từ ngã rẽ lao tới! Không bao giờ vượt đèn đỏ hay chạy băng qua đường cùng em nhỏ nhé (-25 Điểm An Toàn).',
        action: 'than_toc_tempt_day1_red',
      },
    ],
  },

  d1_co_lan_crosswalk: {
    id: 'd1_co_lan_crosswalk',
    speakerId: 'co_lan',
    speakerName: 'Cô Lan',
    speakerRole: 'Cảnh sát giao thông',
    text: 'Chào An, học sinh mới chuyển đến khu phố! Em cứ thoải mái đi dạo và khám phá phố rộng nhé, nhớ nhìn Trái – Phải – Trái và chờ đèn xanh khi qua đường.',
    choices: [
      {
        id: 'lan_continue_explore',
        label: 'Dạ, em cảm ơn cô! Em đi khám phá tiếp đây ạ',
        isSafe: true,
        safetyDelta: 10,
        feedback: 'Cô Lan mỉm cười: "Chúc em có một ngày khám phá thật vui và an toàn nhé!"',
        action: 'none',
      },
      {
        id: 'lan_start_light',
        label: 'Luyện thêm thử thách Đèn tín hiệu giao thông',
        isSafe: true,
        safetyDelta: 10,
        feedback: 'Rất tốt! Đèn xanh mới đi, đèn đỏ dừng gọn sau vạch trắng.',
        action: 'start_minigame_light',
      },
    ],
  },

  d1_than_toc_tempt: {
    id: 'd1_than_toc_tempt',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Này An! Sắp trễ giờ vào lớp rồi đấy! Đèn đi bộ đang ĐỎ nhưng nhìn kìa — chẳng có xe nào gần đâu, băng vèo qua đường cho nhanh đi, đứng chờ làm gì cho mất công!',
    choices: [
      {
        id: 'reject_tt_d1',
        label: 'Không! Em chờ đèn XANH và qua đúng vạch kẻ trắng!',
        isSafe: true,
        safetyDelta: 35,
        coinsDelta: 10,
        feedback: 'Tuyệt vời! Em đã từ chối Thần Tốc — chờ đèn xanh luôn giúp tránh xe rẽ bất ngờ (+35 Điểm An Toàn).',
        action: 'start_minigame_light',
      },
      {
        id: 'accept_tt_d1',
        label: 'Ừ nhỉ, không có xe thì chạy qua nhanh luôn!',
        isSafe: false,
        safetyDelta: -30,
        feedback: 'Suýt nguy hiểm! Một xe máy khuất góc cua lao tới buộc em phải quay lại vỉa hè. Nhớ đứng chờ đèn xanh nhé (-30 Điểm An Toàn).',
        action: 'than_toc_tempt_day1_red',
      },
    ],
  },

  d1_helmet_found: {
    id: 'd1_helmet_found',
    speakerId: 'co_lan',
    speakerName: 'Cô Lan',
    speakerRole: 'Cảnh sát giao thông',
    text: 'Hoan hô An! Em đã tìm thấy chiếc mũ bảo hiểm bị thất lạc và giữ gìn đồ dùng rất cẩn thận. Khi ngồi sau xe máy hay đi xe đạp, mũ bảo hiểm vừa vặn và cài quai chắc sẽ bảo vệ đầu mình đấy!',
  },

  // === NGÀY 2 ===
  d2_intro: {
    id: 'd2_intro',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Tin nhắn từ Mẹ 📱',
    text: 'Tan học rồi An ơi! Trên đường đạp xe về, con ghé Tiệm bánh mì cô Ba ở góc phố Tây Nam mua giúp mẹ 2 ổ bánh mì nhé. Nhớ dựng xe vào đúng ô đỗ xe trên vỉa hè, đừng dừng giữa lòng đường!',
  },

  d2_co_ba: {
    id: 'd2_co_ba',
    speakerId: 'co_ba',
    speakerName: 'Cô Ba',
    speakerRole: 'Chủ tiệm bánh mì',
    text: 'Chào An! Con dựng xe đạp ngay ngắn vào bãi đỗ thế là ngoan lắm — không chắn lối người đi bộ! Hôm nay mẹ dặn con mua bánh mì đặc biệt phải không? Vào quầy chọn nguyên liệu với cô nào!',
    choices: [
      {
        id: 'coba_play',
        label: 'Dạ! Con vào làm & tính tiền bánh mì ngay ạ 🥖',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Cô Ba mỉm cười: "Nhớ ghi nhớ đúng món mẹ dặn và kiểm tra tiền thối nhé!"',
        action: 'start_minigame_bakery',
      },
    ],
  },

  d2_phone_tempt: {
    id: 'd2_phone_tempt',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Chuông điện thoại mẹ gọi kìa! Cứ một tay lái xe đạp, một tay nghe điện thoại luôn đi cho kịp giờ cơm, cần gì dừng lại cho mệt!',
    choices: [
      {
        id: 'phone_pullover',
        label: 'Không nghe khi đang chạy! Em tấp vào lề & dừng hẳn xe mới nghe máy',
        isSafe: true,
        safetyDelta: 40,
        coinsDelta: 15,
        feedback: 'Chính xác! Một tay lái xe cực kỳ mất thăng bằng và dễ tông chướng ngại (+40 Điểm An Toàn).',
      },
      {
        id: 'phone_while_riding',
        label: 'Nghe máy luôn lúc đang đạp xe cho nhanh!',
        isSafe: false,
        safetyDelta: -35,
        feedback: 'Loạng choạng tay lái suýt đâm vào cột đèn! Luôn tấp vào lề và dừng hẳn trước khi nghe điện thoại (-35 Điểm An Toàn).',
      },
    ],
  },

  d2_di_sau: {
    id: 'd2_di_sau',
    speakerId: 'di_sau',
    speakerName: 'Dì Sáu',
    speakerRole: 'Quầy thịt sạch ở chợ',
    text: 'An mới ghé chợ hả con! Chợ giờ tan tầm đông xe đẩy hàng lắm, con gửi xe đúng chỗ rồi đi bộ gọn vào lề thế này là chuẩn rồi. Mẹ con nhắn mua thịt tươi có dấu kiểm dịch đúng không?',
    choices: [
      {
        id: 'disau_play',
        label: 'Dạ đúng rồi dì Sáu! Cho con chọn thịt tươi & tính tiền ạ 🥩',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Chú ý màu thịt hồng tươi, đúng trọng lượng cân và con dấu kiểm dịch màu tím nhé!',
        action: 'start_minigame_meat',
      },
    ],
  },

  d2_than_toc_wrongway: {
    id: 'd2_than_toc_wrongway',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Trời sắp tối rồi kìa An! Chỗ ngã ba kia có biển Cấm đi ngược chiều nhưng đi tắt bên trái đỡ phải vòng qua vạch kẻ đường mất 30 giây đấy! Làm liều đi!',
    choices: [
      {
        id: 'reject_tt_d2',
        label: 'Không! Em đi đúng làn, bật đèn xe và chạy về nhà an toàn!',
        isSafe: true,
        safetyDelta: 45,
        coinsDelta: 15,
        feedback: 'Quá đỉnh! Thần Tốc tức tối bỏ đi. Giờ hãy tập trung tránh ổ gà & phanh kịp trên đoạn đường chập tối về nhà!',
        action: 'start_minigame_evening',
      },
      {
        id: 'accept_tt_d2',
        label: 'Thôi đi ngược chiều một đoạn cho kịp cơm tối…',
        isSafe: false,
        safetyDelta: -35,
        feedback: 'Ôi không! Xe máy đi đúng chiều bật đèn pha khiến em phải dừng khẩn cấp. Tuyệt đối không đi ngược chiều (-35 Điểm An Toàn)!',
        action: 'than_toc_tempt_day2_wrongway',
      },
    ],
  },

  // === NGÀY 3 ===
  d3_intro: {
    id: 'd3_intro',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Tin nhắn từ Mẹ 📱',
    text: 'Chào An ngày thứ 3! Hôm nay con đạp xe ghé tiệm Bác Tư đầu ngõ kiểm tra phanh và lốp xe cho an toàn, rồi ghé Nhà Sách mua thêm quyển cẩm nang biển báo nhé!',
  },

  d3_bac_tu: {
    id: 'd3_bac_tu',
    speakerId: 'bac_tu',
    speakerName: 'Bác Tư',
    speakerRole: 'Thợ sửa xe đầu ngõ',
    text: 'Chào cháu An! Trước khi đi xa ra đại lộ hay tới hiệu sách, mình phải kiểm tra kỹ phanh, chuông, lốp, đèn phản quang và yên xe. Nào, kiểm tra cùng bác nhé!',
    choices: [
      {
        id: 'bactu_check',
        label: 'Dạ! Cháu kiểm tra đủ 5 bộ phận xe đạp ngay ạ 🔧',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Bác Tư gật gù: "Xe tốt thì tay lái mới vững vàng cháu ạ!"',
        action: 'start_minigame_bike_check',
      },
    ],
  },

  d3_than_toc_turn: {
    id: 'd3_than_toc_turn',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Ối giời ơi, cần gì giơ tay xin đường khi rẽ vào Nhà Sách! Cứ ngoặt gấp tay lái thật nhanh qua ngã ba, xe sau tự biết đường né chứ!',
    choices: [
      {
        id: 'd3_signal_safe',
        label: 'Không! Phải giảm tốc, quan sát sau và giơ tay ra hiệu rõ ràng trước khi rẽ!',
        isSafe: true,
        safetyDelta: 40,
        coinsDelta: 15,
        feedback: 'Chuẩn luôn! Giơ tay ra hiệu giúp xe phía sau hiểu hướng mình sắp rẽ (+40 Điểm An Toàn).',
        action: 'start_minigame_turn_signal',
      },
      {
        id: 'd3_signal_rush',
        label: 'Ngoặt gấp không cần giơ tay cho ngầu!',
        isSafe: false,
        safetyDelta: -30,
        feedback: 'Nguy hiểm quá! Xe đạp phía sau không kịp đoán hướng suýt va vào bánh sau của bạn (-30 Điểm An Toàn).',
        action: 'than_toc_tempt_day3_bike',
      },
    ],
  },

  d3_bookstore: {
    id: 'd3_bookstore',
    speakerId: 'co_lan',
    speakerName: 'Cô Lan',
    speakerRole: 'Quầy sách An toàn Giao thông',
    text: 'Hoan hô An đã tới Nhà Sách an toàn! Hãy thử tài ghép đúng tên và ý nghĩa các tấm biển báo giao thông mới để mang cẩm nang về nhà nhé!',
    choices: [
      {
        id: 'bookstore_match',
        label: 'Em sẵn sàng! Ghép cặp Biển báo giao thông 📖',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Cô Lan khích lệ: "Chú ý màu sắc và hình dáng biển Cấm, Nguy hiểm, Hiệu lệnh và Chỉ dẫn nhé!"',
        action: 'start_minigame_bookstore',
      },
    ],
  },

  // === NGÀY 4 ===
  d4_intro: {
    id: 'd4_intro',
    speakerId: 'mai',
    speakerName: 'Mai',
    speakerRole: 'Tin nhắn từ bạn Mai 🎒',
    text: 'An ơi! Chiều nay hẹn cậu ở Bàn cờ vua sân trường nhé! Trước khi chạy hay đạp xe tới chơi, nhớ kiểm tra đội mũ bảo hiểm đúng cách đấy!',
  },

  d4_mai_helmet: {
    id: 'd4_mai_helmet',
    speakerId: 'mai',
    speakerName: 'Mai',
    speakerRole: 'Bạn cùng lớp',
    text: 'An tới rồi! Trước khi tụi mình ngồi vào bàn đấu cờ vua, xem lại mũ của cậu một chút nào — hơi bị ngửa ra sau rồi kìa! Mình cùng chỉnh lại mũ vừa khít chuẩn "2 ngón tay" nhé!',
    choices: [
      {
        id: 'mai_fit_helmet',
        label: 'Ừ! Để mình chỉnh lại mũ và cài quai chắc chắn 🪖',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Mai cười tươi: "Vành mũ cách chân mày 2 ngón tay và quai dưới cằm vừa 2 ngón tay là chuẩn nhất!"',
        action: 'start_minigame_helmet_fit',
      },
    ],
  },

  d4_than_toc_ball: {
    id: 'd4_than_toc_ball',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Chơi cờ vua mà ngồi ngẫm nghĩ chậm chạp thế kia thì chán chết! Cứ đẩy quân ào ào không cần nhìn cho lẹ — ngoài đường tớ cũng phóng vèo vèo chẳng cần ngó!',
    choices: [
      {
        id: 'd4_ball_stop',
        label: 'Chơi cờ hay đi đường đều phải bình tĩnh quan sát kỹ từng bước!',
        isSafe: true,
        safetyDelta: 45,
        coinsDelta: 15,
        feedback: 'Quá bản lĩnh! Quan sát kỹ trước khi đi giúp tránh sai lầm trên bàn cờ lẫn ngoài đường (+45 Điểm An Toàn).',
        action: 'start_minigame_ball_safety',
      },
      {
        id: 'd4_ball_chase',
        label: 'Nghe theo Thần Tốc: đi đại cho nhanh không cần nhìn!',
        isSafe: false,
        safetyDelta: -35,
        feedback: 'Hấp tấp rất dễ mất quân trên bàn cờ và gặp nguy hiểm khi tham gia giao thông (-35 Điểm An Toàn).',
        action: 'than_toc_tempt_day4_ball',
      },
    ],
  },

  // === NGÀY 5 ===
  d5_intro: {
    id: 'd5_intro',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Lời dặn sáng Ngày 5 📱',
    text: 'Hôm nay cuối tuần, con đi xe buýt sang thăm Bà ngoại ở cuối khu phố Đông Nam nhé! Tới Trạm xe buýt nhớ xếp hàng sau vạch vàng và dùng phím V quan sát điểm mù quanh xe buýt thật kỹ!',
  },

  d5_bus_stop: {
    id: 'd5_bus_stop',
    speakerId: 'co_lan',
    speakerName: 'Cô Lan',
    speakerRole: 'Tại Trạm xe buýt Tây Nam',
    text: 'Chào An! Xe buýt sắp cập bến rồi. Em nhớ quy tắc xếp hàng văn minh ở trạm xe buýt chứ? Sau khi học xong cách lên xuống xe, cô sẽ chỉ em kiểm tra điểm mù xe buýt bằng góc nhìn thứ nhất (phím V)!',
    choices: [
      {
        id: 'd5_start_board',
        label: 'Dạ! Em thực hành Xếp hàng & Lên xe buýt an toàn 🚌',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Cô Lan gật đầu: "Nhường hành khách xuống hết rồi mình mới bước lên nhé!"',
        action: 'start_minigame_bus_boarding',
      },
    ],
  },

  d5_than_toc_bus: {
    id: 'd5_than_toc_bus',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Xuống xe buýt rồi thì cứ chạy cắt ngay sát đầu xe buýt sang đường cho gần! Bác tài xế ngồi trên cao thế kiểu gì chẳng nhìn thấy tụi mình!',
    choices: [
      {
        id: 'd5_bus_fps',
        label: 'Sai rồi! Ngay sát đầu, hai bên hông và đuôi xe buýt đều là ĐIỂM MÙ!',
        isSafe: true,
        safetyDelta: 45,
        coinsDelta: 15,
        feedback: 'Chính xác! Tài xế ngồi cao không thể thấy người đứng sát đầu hoặc hông xe buýt (+45 Điểm An Toàn).',
        action: 'start_minigame_bus_blind_spot',
      },
      {
        id: 'd5_bus_reckless',
        label: 'Ừ nhỉ, băng qua ngay sát mũi xe buýt luôn!',
        isSafe: false,
        safetyDelta: -35,
        feedback: 'Ôi không! Bạn đứng lọt thỏm vào vùng đỏ trước mũi xe buýt khiến bác tài không nhìn thấy (-35 Điểm An Toàn).',
        action: 'than_toc_tempt_day5_bus',
      },
    ],
  },

  d5_ba_ngoai: {
    id: 'd5_ba_ngoai',
    speakerId: 'ba_ngoai',
    speakerName: 'Bà ngoại',
    speakerRole: 'Nhà bà ngoại cuối khu phố',
    text: 'Ôi cháu An của bà giỏi quá! Tự đi xe buýt biết xếp hàng, lại còn hiểu cả điểm mù quanh xe to bằng góc nhìn thứ nhất nữa. Vào nhà bà thưởng bánh chuối và nước mát nào!',
    choices: [
      {
        id: 'ba_ngoai_finish',
        label: 'Dạ cháu cảm ơn Bà ạ! Cháu kể bà nghe hành trình an toàn hôm nay 💛',
        isSafe: true,
        safetyDelta: 40,
        coinsDelta: 20,
        feedback: 'Bà ngoại xoa đầu An: "Cháu bà vừa lễ phép vừa thuộc luật giao thông!"',
        action: 'visit_ba_ngoai',
      },
    ],
  },

  // === NGÀY 6 ===
  d6_intro: {
    id: 'd6_intro',
    speakerId: 'me',
    speakerName: 'Mẹ',
    speakerRole: 'Cuộc gọi khẩn lúc trời mưa 📱',
    text: 'An ơi, ngoài trời đổ mưa rào đột ngột rồi! Đường trơn trượt làm quãng đường phanh dài hơn bình thường. Con chuẩn bị trang phục đi mưa an toàn rồi qua cổng trường đón bé Bin giúp mẹ nhé!',
    choices: [
      {
        id: 'd6_start_prep',
        label: 'Dạ! Con chọn đồ đi mưa gọn gàng & sáng màu ngay 🧥',
        isSafe: true,
        safetyDelta: 15,
        feedback: 'Mẹ dặn thêm: "Không được một tay cầm ô vừa đạp xe con nhé — rất dễ bị gió thổi ngã!"',
        action: 'start_minigame_rain_prep',
      },
    ],
  },

  d6_than_toc_rain: {
    id: 'd6_than_toc_rain',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Kẻ xúi đi ẩu ⚡',
    text: 'Mưa to rồi kìa! Phóng thật nhanh qua vũng nước lớn và sát tới vạch dừng mới bóp phanh gấp một phát cho bắn nước tung tóe, vui lắm!',
    choices: [
      {
        id: 'd6_rain_safe',
        label: 'Không! Đường trơn phải đi chậm, giữ khoảng cách và phanh sớm từ xa!',
        isSafe: true,
        safetyDelta: 45,
        coinsDelta: 15,
        feedback: 'Xuất sắc! Mặt đường ướt giảm ma sát nên xe trượt dài hơn — phanh sớm giữ an toàn cho cả hai anh em (+45 Điểm An Toàn).',
        action: 'start_minigame_rain_escort',
      },
      {
        id: 'd6_rain_slip',
        label: 'Phóng nhanh lội vũng nước rồi phanh gấp!',
        isSafe: false,
        safetyDelta: -35,
        feedback: 'Xoẹt! Bánh xe trượt trên mặt đường ướt vì phanh gấp quá trễ (-35 Điểm An Toàn).',
        action: 'than_toc_tempt_day6_rain',
      },
    ],
  },

  // === NGÀY 7 ===
  d7_intro: {
    id: 'd7_intro',
    speakerId: 'co_lan',
    speakerName: 'Cô Lan',
    speakerRole: 'Ngày hội An toàn Giao thông 🎪',
    text: 'Chào mừng An tới Ngày hội An toàn Giao thông tại sân trường! Hôm nay mọi người trong khu phố đều có mặt. Hãy tiến vào sân trường, trò chuyện với bạn bè và bước vào màn tranh luận cuối cùng với Thần Tốc!',
  },

  d7_mai_cheer: {
    id: 'd7_mai_cheer',
    speakerId: 'mai',
    speakerName: 'Mai',
    speakerRole: 'Bạn cùng lớp',
    text: 'An ơi, cố lên nhé! Mấy hôm nay cậu vừa kiểm tra xe cùng Bác Tư, đội mũ chuẩn 2 ngón tay, soi điểm mù xe buýt và giúp bé Bin trong mưa nữa — cả lớp đều cổ vũ cậu thắng Thần Tốc đấy!',
  },

  d7_festival_showdown: {
    id: 'd7_festival_showdown',
    speakerId: 'than_toc',
    speakerName: 'Thần Tốc',
    speakerRole: 'Trận tranh luận cuối cùng ⚡',
    text: 'Hừ! Suốt 6 ngày qua bạn toàn đi chậm, đứng chờ đèn xanh, nhường xe buýt, mặc áo mưa sáng màu! Hôm nay trước mặt cả trường, nếu bạn trả lời hết được 4 tình huống thực tế của tôi thì tôi mới chịu tâm phục khẩu phục!',
    choices: [
      {
        id: 'd7_debate_accept',
        label: 'Mình sẵn sàng! An toàn là trên hết — bắt đầu tranh luận ngay! 🏆',
        isSafe: true,
        safetyDelta: 25,
        coinsDelta: 10,
        feedback: 'Cả sân trường vỗ tay cổ vũ! Hãy chứng minh kiến thức giao thông vững vàng qua 7 ngày!',
        action: 'start_minigame_debate',
      },
    ],
  },
};

export const DAY_REVIEW_QUESTIONS: Record<DayId, DayReviewQuestion[]> = {
  1: [
    {
      id: 'rev_d1_1',
      day: 1,
      q: 'Trước khi bước xuống vạch kẻ trắng qua đường, An và bé Bin phải làm gì?',
      opts: [
        'Nhìn Trái – Phải – Trái và chỉ qua khi đèn XANH, đường vắng',
        'Thấy đường hơi vắng là chạy ù qua dù đèn đang đỏ',
        'Vừa đi vừa nhìn điện thoại cho đỡ chán',
      ],
      a: 0,
      why: 'Đúng rồi! Nhìn Trái – Phải – Trái giúp phát hiện xe đang tới từ cả hai hướng, đặc biệt là xe rẽ.',
    },
    {
      id: 'rev_d1_2',
      day: 1,
      q: 'Khi Thần Tốc xúi vượt đèn đỏ vì "không có xe đâu", lựa chọn đúng là gì?',
      opts: [
        'Nghe theo cho kịp giờ vào lớp',
        'Đứng chờ trên vỉa hè tới khi đèn đi bộ chuyển XANH',
        'Đi xuống lòng đường né đèn tín hiệu',
      ],
      a: 1,
      why: 'Chính xác! Đi chậm lại một chút, về nhà (và đến trường) an toàn mới là nhanh nhất!',
    },
  ],
  2: [
    {
      id: 'rev_d2_1',
      day: 2,
      q: 'Khi mẹ gọi điện lúc An đang đạp xe trên đường, An cần làm gì?',
      opts: [
        'Một tay cầm lái, một tay nghe điện thoại ngay',
        'Tấp vào lề đường an toàn, dừng hẳn xe rồi mới nghe máy',
        'Dừng xe đột ngột ngay giữa lòng đường',
      ],
      a: 1,
      why: 'Tuyệt vời! Chỉ nghe điện thoại sau khi đã tấp vào lề và dừng hẳn xe an toàn.',
    },
    {
      id: 'rev_d2_2',
      day: 2,
      q: 'Khi xếp bánh mì và thịt vào giỏ xe đạp lúc chập tối, cần chú ý điều gì?',
      opts: [
        'Xếp gọn gàng, cân hai bên và tuyệt đối KHÔNG che khuất đèn xe',
        'Chất cao lên che hết đèn cho đỡ rơi',
        'Treo hết đồ nặng lệch hẳn sang một bên tay lái',
      ],
      a: 0,
      why: 'Đúng rồi! Giỏ xe cân bằng giúp tay lái vững, không che đèn chiếu sáng giúp xe khác nhìn thấy em.',
    },
  ],
  3: [
    {
      id: 'rev_d3_1',
      day: 3,
      q: 'Trước khi rẽ trái hoặc rẽ phải bằng xe đạp ở ngã ba, em cần làm gì?',
      opts: [
        'Giảm tốc, quan sát phía sau và giơ tay ra hiệu rõ hướng rẽ',
        'Ngoặt tay lái thật nhanh không cần báo trước',
        'Nhắm mắt đạp vượt qua trước mũi xe khác',
      ],
      a: 0,
      why: 'Chính xác! Ra hiệu tay và quan sát phía sau giúp các xe khác kịp nhường đường và giữ khoảng cách.',
    },
    {
      id: 'rev_d3_2',
      day: 3,
      q: 'Biển hình tròn viền đỏ, nền trắng có hình người đi bộ bị gạch chéo đỏ là biển gì?',
      opts: [
        'Chỉ dẫn lối đi bộ ưu tiên',
        'Cấm người đi bộ đi vào đoạn đường đó',
        'Báo hiệu sắp đến sân chơi công viên',
      ],
      a: 1,
      why: 'Đúng rồi! Biển tròn viền đỏ gạch chéo là nhóm biển CẤM (P.112 — Cấm người đi bộ).',
    },
  ],
  4: [
    {
      id: 'rev_d4_1',
      day: 4,
      q: 'Đội mũ bảo hiểm thế nào là đúng quy chuẩn an toàn?',
      opts: [
        'Đội ngửa ra sau gáy cho mát trán, không cần cài quai',
        'Vành mũ ngang trán cách chân mày 2 ngón tay, quai cài vừa khít 2 ngón tay dưới cằm',
        'Cài quai lỏng thõng xuống ngực',
      ],
      a: 1,
      why: 'Tuyệt vời! Quy tắc "2 ngón tay" giúp mũ không bị tuột hay lệch khi có va chạm.',
    },
    {
      id: 'rev_d4_2',
      day: 4,
      q: 'Qua ván cờ vua cùng Mai, thói quen nào giúp em an toàn nhất cả trên bàn cờ lẫn ngoài đường?',
      opts: [
        'Đi vội vàng, lao ra thật nhanh không cần quan sát',
        'Bình tĩnh dừng lại quan sát kỹ hai bên trước khi bước đi',
        'Vừa đi vừa nói chuyện, không nhìn trước ngó sau',
      ],
      a: 1,
      why: 'Quá chuẩn! Luôn bình tĩnh quan sát kỹ mọi hướng giúp tránh sai lầm trên bàn cờ và đảm bảo an toàn khi đi đường.',
    },
  ],
  5: [
    {
      id: 'rev_d5_1',
      day: 5,
      q: 'Khi xe buýt vừa cập bến, thứ tự lên xuống nào là văn minh và an toàn nhất?',
      opts: [
        'Đứng chờ sau vạch vàng, nhường hành khách trên xe xuống hết rồi mới xếp hàng lên xe',
        'Chen lấn xô đẩy lên ngay khi cửa vừa hé mở',
        'Chạy vòng sát trước mũi xe buýt ngay khi vừa xuống',
      ],
      a: 0,
      why: 'Đúng rồi! Đợi hành khách xuống hết trước giúp cửa xe thông thoáng, không xô ngã.',
    },
    {
      id: 'rev_d5_2',
      day: 5,
      q: 'Vùng nào quanh xe buýt là điểm mù nguy hiểm mà tài xế rất khó quan sát?',
      opts: [
        'Chỉ ở phía trên nóc xe',
        'Sát đầu xe, sát hai bên hông thân xe và ngay phía sau đuôi xe',
        'Cách đầu xe 15 mét ở giữa làn đường thoáng',
      ],
      a: 1,
      why: 'Chính xác! Luôn giữ khoảng cách an toàn, không đứng hay băng cắt sát đầu, hông hoặc đuôi xe buýt.',
    },
  ],
  6: [
    {
      id: 'rev_d6_1',
      day: 6,
      q: 'Trời mưa khi đi xe đạp, lựa chọn trang phục nào giúp an toàn và dễ được nhìn thấy nhất?',
      opts: [
        'Một tay lái xe, một tay cầm ô (dù) che mưa',
        'Mặc áo mưa gọn gàng màu sáng (có dải phản quang) và đội mũ bảo hiểm',
        'Mặc áo mưa đen rộng lùng bùng che kín hai bên mắt',
      ],
      a: 1,
      why: 'Tuyệt vời! Áo mưa gọn sáng màu giữ hai tay điều khiển xe vững vàng và giúp các xe khác nhìn thấy em trong mưa.',
    },
    {
      id: 'rev_d6_2',
      day: 6,
      q: 'Vì sao khi trời mưa đường trơn, em cần giảm tốc và bóp phanh sớm hơn ngày nắng?',
      opts: [
        'Vì nước mưa làm giảm ma sát mặt đường, xe bị trượt và quãng đường phanh dài hơn',
        'Vì phanh sớm giúp bánh xe chạy nhanh hơn',
        'Vì trời mưa đường hẹp lại một nửa',
      ],
      a: 0,
      why: 'Đúng rồi! Đường ướt giảm độ bám lốp xe — giảm tốc và phanh sớm từ xa giúp tránh trượt ngã.',
    },
  ],
  7: [
    {
      id: 'rev_d7_1',
      day: 7,
      q: 'Bài học xuyên suốt 7 ngày của hành trình "Về nhà an toàn" là gì?',
      opts: [
        'Cố đi thật nhanh và luồn lách để tiết kiệm từng giây',
        'Đi chậm lại một chút, quan sát kỹ và tuân thủ quy tắc — về nhà an toàn mới là nhanh nhất!',
        'Chỉ tuân thủ luật giao thông khi thấy cảnh sát giao thông đứng gần đó',
      ],
      a: 1,
      why: 'Chính xác! An toàn là thói quen mỗi ngày dù có người giám sát hay không.',
    },
    {
      id: 'rev_d7_2',
      day: 7,
      q: 'Khi gặp tình huống bạn bè rủ đi ngược chiều, vượt đèn đỏ hoặc đùa dưới lòng đường, em nên làm gì?',
      opts: [
        'Làm theo cho vui để không bị chê nhát gan',
        'Kiên quyết từ chối, giải thích nguy hiểm và chọn phương án an toàn',
        'Im lặng chạy trước một mình',
      ],
      a: 1,
      why: 'Hoan hô! Một Đại sứ An toàn Giao thông luôn biết nói KHÔNG với hành vi ẩu và nhắc bạn bè cùng an toàn!',
    },
  ],
};

export function computeSevenDayEnding(params: {
  safeChoicesCount: number;
  thanTocChoicesCount: number;
  totalSafetyPoints: number;
  unlockedBadgesCount: number;
  unlockedSignsCount: number;
  mistakesToday: number;
}): EndingSummary {
  const totalChoices = params.safeChoicesCount + params.thanTocChoicesCount;
  const safeRatioPct =
    totalChoices > 0
      ? Math.round((params.safeChoicesCount / totalChoices) * 100)
      : params.mistakesToday <= 1
        ? 95
        : 75;

  if (
    safeRatioPct >= 85 &&
    params.unlockedBadgesCount >= 7 &&
    params.totalSafetyPoints >= 900
  ) {
    return {
      tier: 'ambassador',
      title: 'Đại sứ An Toàn Xuất Sắc',
      badgeEmoji: '🏆',
      subtitle: 'Kết thúc Vàng · Tấm gương sáng của cả khu phố!',
      message:
        'Suốt 7 ngày, An luôn bình tĩnh quan sát, kiên quyết từ chối những lời xúi giục của Thần Tốc, giúp đỡ bé Bin, Mai và bà ngoại. Cô Lan cùng nhà trường chính thức trao danh hiệu Đại sứ An Toàn cho em!',
      safeRatioPct,
      totalSafetyPoints: params.totalSafetyPoints,
      unlockedBadgesCount: params.unlockedBadgesCount,
      unlockedSignsCount: params.unlockedSignsCount,
    };
  }

  if (safeRatioPct >= 60 || params.totalSafetyPoints >= 600) {
    return {
      tier: 'careful_friend',
      title: 'Người Bạn Cẩn Thận',
      badgeEmoji: '🌟',
      subtitle: 'Kết thúc Bạc · Hoàn thành hành trình vững vàng!',
      message:
        'An đã hoàn thành trọn vẹn 7 ngày về nhà an toàn với rất nhiều kỹ năng quý giá! Chỉ cần ôn thêm vài biển báo và giữ vững lập trường trước Thần Tốc, em sẽ sớm chạm mốc Đại sứ Xuất Sắc!',
      safeRatioPct,
      totalSafetyPoints: params.totalSafetyPoints,
      unlockedBadgesCount: params.unlockedBadgesCount,
      unlockedSignsCount: params.unlockedSignsCount,
    };
  }

  return {
    tier: 'growth_lesson',
    title: 'Bài Học Trưởng Thành',
    badgeEmoji: '🌱',
    subtitle: 'Kết thúc Khích lệ · Chậm lại một chút để an toàn hơn!',
    message:
      'Trong hành trình vừa qua, đôi lúc An hơi vội vàng hoặc bị Thần Tốc dụ đi ẩu. Nhưng quan trọng là em đã nhận ra sai sót ở Ngày hội! Hãy chơi lại những ngày còn ít sao để rèn phản xạ an toàn vững chắc nhé!',
    safeRatioPct,
    totalSafetyPoints: params.totalSafetyPoints,
    unlockedBadgesCount: params.unlockedBadgesCount,
    unlockedSignsCount: params.unlockedSignsCount,
  };
}
