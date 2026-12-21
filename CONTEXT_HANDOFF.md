# CONTEXT_HANDOFF — Hành trình về nhà an toàn (7 Ngày)

Tài liệu bàn giao ngữ cảnh để tiếp tục phát triển **Ngày 3–5 (Prompt 2)** và **Ngày 6–7 (Prompt 3)** khi chuyển sang tài khoản Gmail / phiên làm việc khác.

---

## 1. Kiến trúc hiện tại (Đã hoàn thành Ngày 1 & Ngày 2)

### Các file Cốt truyện đã tạo & tích hợp
- **`/src/game/storyTypes.ts`**: Toàn bộ TypeScript types cho Story Mode (`DayId`, `NpcId`, `QuestDef`, `DialogueNode`, `DialogueChoice`, `SignEntry`, `BadgeDef`, `CosmeticItem`, `DayReviewQuestion`, `DaySummaryData`, `StorySaveData`, `StoryHudSnapshot`, `MiniGameId`).
- **`/src/game/storySave.ts`**: Lưu/tải tiến trình qua `localStorage` key `hanhTrinhAnToanSave_v1` (`createDefaultStorySave`, `loadStorySave`, `saveStorySave`, `resetStorySave`).
- **`/src/game/storyData.ts`**:
  - `STORY_DAYS`: Danh sách 7 ngày (`implemented: true` cho Ngày 1–2; `implemented: false` cho Ngày 3–7 hiển thị lộ trình "Sắp ra mắt").
  - `NPC_INFO`: Thông tin avatar/vai trò của `me`, `co_lan`, `be_bin`, `co_ba`, `di_sau`, `than_toc`, `bac_tu`, `mai`, `ba_ngoai`.
  - `TRAFFIC_SIGNS`: 6 biển báo (`sign_crosswalk`, `sign_ped_light`, `sign_stop`, `sign_blind_spot`, `sign_bike_park`, `sign_no_entry`).
  - `BADGE_DEFS`: 5 huy hiệu cho Ngày 1–2.
  - `COSMETIC_ITEMS`: 3 mũ bảo hiểm + 3 màu xe đạp mở bằng `Xu`.
  - `DAY1_QUESTS`, `DAY2_QUESTS`, `STORY_DIALOGUES`, `DAY_REVIEW_QUESTIONS`.
- **`/src/game/storyWorldLayer.ts`**: Lớp phủ 3D (`storyGroup` gắn vào `map2Root`) gồm:
  - `STORY_LOCATIONS` với tọa độ đã hiệu chỉnh chuẩn trên Map 2 (48m × 42m):
    - `homeDoor`: `{ x: -19.8, z: -12.6 }` (Chung cư Tây Bắc — Nhà của An)
    - `schoolGateFront`: `{ x: 8.8, z: -7.2 }` (Trước Cổng trường)
    - `coLan`: `{ x: -9.2, z: -3.4 }` (Cô Lan CSGT ở góc vạch qua đường nhánh Bắc)
    - `beBin`: `{ x: -9.8, z: -5.2 }` (Bé Bin ở mép công viên)
    - `lostHelmet`: `{ x: -17.2, z: -3.5 }` (Mũ bảo hiểm thất lạc gần thư viện)
    - `thanTocDay1`: `{ x: -8.6, z: -2.9 }`
    - `bakeryPark`: `{ x: -16.0, z: 15.6 }` (Bãi đỗ xe đạp Tiệm bánh mì Cô Ba)
    - `coBa`: `{ x: -14.8, z: 15.2 }`
    - `marketStall`: `{ x: -13.8, z: -11.4 }` & `diSau`: `{ x: -13.8, z: -9.8 }` (Chợ Dì Sáu có 2 xe đẩy hàng tuần tra)
    - `marketPark`: `{ x: -10.8, z: -9.8 }` (Bãi đỗ xe đạp Chợ Dì Sáu)
    - `thanTocDay2`: `{ x: -10.0, z: -3.4 }`
  - Xe đạp chủ động của An (`playerBikeGroup`), giỏ hàng (bánh mì/thịt/gói đồ), đèn pha chập tối, mũ bảo hiểm (`playerHelmetMesh`), 4 biển báo 3D tương tác.
- **`/src/game/audio.ts`**: Đã bổ sung `sndBikeBell()` và `sndPhoneRing()`.
- **`/src/game/engine.ts`**:
  - `startStoryDay(1 | 2, save)`, `storyInteract()` (phím `E`), `setBraking(down)` (phím `Space`), `doLook()` (phím `L`), `toggleFirstPerson()` (phím `V`).
  - Xử lý va chạm mềm trong Story Mode (trừ Điểm An Toàn & đưa về lề an toàn, không xóa sạch tiến trình).
- **`/src/components/StoryMiniGames.tsx`**: 6 mini-game tương tác (`day1_crosswalk`, `day1_traffic_light`, `day2_bakery`, `day2_meat_market`, `day2_basket_pack`, `day2_evening_ride`).
- **`/src/components/StoryModals.tsx`**: `DialogueModal`, `SignHandbookModal` (SVG biển báo), `WardrobeAndBadgesModal`, `PhoneCallBanner`, `DaySummaryModal` (2 câu ôn tập cuối ngày + tổng kết).
- **`/src/components/TrafficGame3D.tsx`**: Menu chính **"Hành trình về nhà an toàn"** + tab **"5 Màn Kinh điển"** + nút **"Bé Vui Học ATGT"** + HUD nhiệm vụ + phím tắt `E` / `Space` / `L` / `V`.

---

## 2. Quy tắc BẮT BUỘC phải giữ nguyên
1. **Phím `L`** là phím **NHÌN Trái – Phải – Trái** (`doLook()`). KHÔNG đổi ngược `L` về `Space`.
2. **Phím `V`** bật/tắt **Góc nhìn thứ nhất (FPS)**.
3. **Phím `E`** dùng để tương tác NPC / dựng-lấy xe đạp / đọc biển báo / nghe điện thoại.
4. **Phím `Space`** dùng để **Phanh xe đạp** khi chạy xe ở Story Mode (và phanh trong mini-game).
5. **UI & Three.js**: Không dùng `backdrop-filter` / `backdrop-blur` đè lên canvas WebGL; không dùng `animate-pulse`; mọi nút giữ `whitespace-nowrap`.
6. Giữ nguyên `metadata.json` (`name: " Tusk act 2 v2"`), 5 màn kinh điển (`startLevel(1..5)`) và `KidsTrafficQuiz.tsx`.

---

## 3. Tọa độ chuẩn Map 2 (48m × 42m) cho Ngày 3–7
- `MAP2_NS_ROAD`: `x: -8.2 .. -1.2`, `z <= -2.4`
- `MAP2_SOUTH_STUB`: `x: -0.2 .. 4.0`, `z >= 9.6`
- `MAP2_EW_ROAD`: `z: -2.4 .. 9.6` (dải phân cách `z: 3.1 .. 4.1`)
- `MAP2_GATE_ZONE`: `x: 7.0 .. 10.6`, `z: -10.4 .. -8.0` (Cổng trường)
- Khu Tây Nam (`SW`, `x < -0.2, z > 9.6`): Siêu thị, Tiệm bánh mì (`x: -14.8, z: 13.0`), Kiosk, Nhà sách (`x: -4.2, z: 12.8`).
- Khu Tây Bắc (`NW`, `x < -8.2, z < -2.4`): Công viên (`-13..-9`), Thư viện (`-20, -6.8`), Chung cư/Nhà An (`-19.8, -16`), Trạm Y tế (`-12.4, -15.2`).
- Khu Đông Bắc (`NE`, `x > -1.2, z < -2.4`): Trường học, Sân bóng (`x: 14.0, z: -12.4`), Nhà đa năng.
- Khu Đông Nam (`SE`, `x > 4.0, z > 9.6`): Công trường + Ô chờ vàng + Kho vật tư.

---

## 4. Lộ trình triển khai tiếp theo

### Prompt 2 — Ngày 3, Ngày 4, Ngày 5
1. **Ngày 3 · Hiệu sách và những tấm biển**:
   - Thêm NPC **Bác Tư** (`bac_tu`, tiệm sửa xe gần góc đường Nam) & tiệm sửa xe vào `storyWorldLayer.ts`.
   - Mở rộng `TRAFFIC_SIGNS` lên 12–15 biển báo (Biển Cấm xe đạp/đi bộ, Đường giao nhau, Vòng xuyến, Khu vực trường học, Nhường đường…).
   - Mini-game mới: `day3_bike_check` (kiểm tra phanh, chuông, lốp, đèn phản quang, yên xe) & `day3_turn_signal` (ra hiệu bằng tay trái/phải khi rẽ qua ngã ba).
   - Đi tới Nhà sách (`-4.2, 12.8`) ghép cặp biển báo & mua sách ATGT.
2. **Ngày 4 · Trận bóng với bạn**:
   - Thêm NPC **Mai** (`mai`) ở Sân bóng công viên / Trường (`14.0, -12.4` hoặc góc công viên NW).
   - Mini-game mới: `day4_helmet_fit` (điều chỉnh quai mũ bảo hiểm vừa khít 2 ngón tay), `day4_ball_safety` (bóng lăn gần mép đường — đứng lại nhờ người lớn/chờ xe dừng hẳn, tuyệt đối không chạy đuổi theo bóng).
3. **Ngày 5 · Đi thăm bà bằng xe buýt**:
   - Thêm **Trạm xe buýt** (vị trí Trạm xe buýt ở Tây Nam đại lộ) + **Nhà Bà ngoại** (`ba_ngoai`) cuối khu phố + 3D **Xe buýt** dừng đón khách.
   - Mini-game mới: `day5_bus_boarding` (xếp hàng sau vạch, nhường người xuống trước), `day5_bus_blind_spot` (**bắt buộc sử dụng Góc nhìn thứ nhất — phím `V`** để ngồi/đứng ở các vị trí quanh xe buýt và nhận diện vùng gương tài xế không thấy!).
4. Cập nhật `STORY_DAYS` (`implemented: true` cho 3–5), mở khóa `day: 3 | 4 | 5` trong `startStoryDay` và `TrafficGame3D.tsx`.

### Prompt 3 — Ngày 6, Ngày 7 & 3 Kết thúc
1. **Ngày 6 · Cơn mưa bất ngờ**:
   - Kích hoạt hiệu ứng mưa + vũng nước sẵn có trong `worldScene` (`this.world.rain.visible = true`, `this.audio.setRainNoise(true)`), quãng đường phanh dài hơn trên mặt đường trơn.
   - Mini-game `day6_rain_prep` (chọn áo mưa gọn màu sáng thay vì ô/dù che tầm nhìn khi đạp xe) & `day6_rain_escort` (đưa bé Bin về nhà an toàn trong mưa).
2. **Ngày 7 · Ngày hội An toàn Giao thông**:
   - Tổng hợp thử thách tại sân trường + màn đối mặt cuối với **Thần Tốc** (tranh luận kiến thức giao thông thực tế).
   - Tính điểm tổng kết 7 ngày (`safetyPoints`, `safeChoicesCount` vs `thanTocChoicesCount`, số huy hiệu & biển báo) để mở **3 Kết thúc khác nhau**:
     1. *Đại sứ An Toàn Xuất Sắc* (≥85% lựa chọn an toàn + đủ huy hiệu).
     2. *Người Bạn Cẩn Thận* (Hoàn thành hành trình, điểm khá).
     3. *Bài Học Trưởng Thành* (Thường xuyên bị Thần Tốc dụ — lời khuyên ôn lại & chơi lại ngày cần cải thiện).
3. Cập nhật `DAY_REVIEW_QUESTIONS` cho Ngày 3–7 và hoàn thiện `BADGE_DEFS` đầy đủ 7 ngày.
