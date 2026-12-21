# Hành trình về nhà an toàn

## Bản thiết kế hoàn chỉnh + prompt dán vào Google AI Studio

Game giáo dục an toàn giao thông có cốt truyện, chuỗi nhiệm vụ đời thường và mini game.
Đối tượng mặc định: học sinh khoảng 10–15 tuổi. Nhân vật chính di chuyển bằng cách đi bộ, đi xe đạp, ngồi sau xe người lớn hoặc đi xe buýt — không tự lái xe máy/ô tô.

---

## 1. Ý tưởng cốt lõi

An là học sinh mới chuyển đến một khu phố ở thành phố. Trong 7 ngày, An đi học, chạy việc vặt cho mẹ, giúp đỡ hàng xóm và khám phá khu phố. Mỗi việc đời thường đều gắn với một kỹ năng an toàn giao thông: qua đường, dựng xe đúng chỗ, không nghe điện thoại khi đang đi xe, đội mũ bảo hiểm, đi xe buýt, đi trong mưa...

Nhân vật phản diện nhẹ nhàng là **Thần Tốc** — luôn xúi An đi nhanh, vượt đèn đỏ, đi ngược chiều, nghe điện thoại khi đang chạy xe. Người chơi chọn nghe theo Thần Tốc hay đi an toàn. Lựa chọn ảnh hưởng đến Điểm An Toàn, vật phẩm mở khóa và kết thúc.

Thông điệp của game: **Đi chậm lại một chút, về nhà an toàn mới là nhanh nhất.**

## 2. Nhân vật

- **An** — nhân vật chính, học sinh mới chuyển đến khu phố, tò mò và tốt bụng.
- **Mẹ** — giao việc vặt qua điện thoại/tin nhắn: mua bánh mì, mua thịt, mua sách... Là người tổng kết điểm cuối mỗi ngày.
- **Thần Tốc** — nhân vật xúi giục đi ẩu, xuất hiện ở các tình huống lựa chọn và thử thách cuối game.
- **Cô Lan** — cảnh sát giao thông thân thiện, hướng dẫn luật và trao huy hiệu.
- **Bác Tư** — thợ sửa xe đầu ngõ, dạy kiểm tra phanh, đèn, lốp xe đạp.
- **Mai** — bạn cùng lớp, rủ đi đá bóng, đi thư viện; đôi khi vội vàng để An phải khuyên bạn.
- **Bé Bin** — em nhỏ hàng xóm, cần giúp qua đường, dạy lại kiến thức cho bé ở cuối game.
- **Cô Ba** — chủ tiệm bánh mì. **Dì Sáu** — người bán thịt ở chợ. **Bà ngoại** — ở cuối khu phố, nhân vật của nhiệm vụ cuối tuần.

## 3. Bản đồ khu phố

Một bản đồ duy nhất, mở khóa dần theo ngày:
Nhà của An → Trường học → Tiệm bánh mì cô Ba → Chợ → Hiệu sách/Thư viện → Công viên và sân bóng → Trạm xe buýt → Nhà bà ngoại → Quảng trường lễ hội.

Mỗi khu vực có NPC, nhiệm vụ phụ và biển báo riêng để thu thập vào Sổ tay biển báo.

## 4. Cấu trúc 7 ngày

### Ngày 1 — Ngày đầu đến trường

- Mục tiêu học: quan sát hai bên, vạch sang đường, đèn tín hiệu cho người đi bộ, không chạy băng qua đường.
- Nhiệm vụ: đi bộ đến trường đúng giờ; giúp bé Bin qua đường; tìm chiếc mũ bảo hiểm thất lạc; làm quen cô Lan.
- Mini game: **Qua đường an toàn** (quan sát trái–phải–trái, chọn thời điểm qua), **Đèn tín hiệu** (dừng/đi đúng đèn).
- Tình huống Thần Tốc: xúi băng qua đường khi đèn đỏ vì "không có xe đâu".

### Ngày 2 — Bánh mì và thịt (chuỗi việc vặt)

- Mục tiêu học: dựng xe đúng chỗ, không dừng xe giữa đường, không nghe điện thoại khi đang di chuyển, đi bộ an toàn trong chợ.
- Nhiệm vụ: tan học ghé mua bánh mì; mẹ gọi điện nhờ mua thịt ở chợ (phải tấp vào lề, dừng xe mới được nghe máy); đi chợ mua thịt; xếp đồ vào giỏ xe; về nhà kịp giờ cơm.
- Mini game: **Mua bánh mì** (nhớ món, chọn nguyên liệu, tính tiền thối), **Chọn thịt tươi** (chọn thịt, đúng cân, dấu kiểm dịch, tính tiền), **Xếp giỏ xe** (xếp đồ gọn, không che đèn, không lệch một bên), **Phản xạ trên đường về** (tránh ổ gà, vũng nước, phanh kịp).
- Tình huống Thần Tốc: xúi nghe điện thoại luôn khi đang chạy xe, đi ngược chiều cho nhanh kẻo mẹ chờ.

### Ngày 3 — Hiệu sách và những tấm biển

- Mục tiêu học: biển báo cơ bản (cấm, nguy hiểm, chỉ dẫn), đi đúng làn, ra hiệu khi rẽ, tránh xe mở cửa.
- Nhiệm vụ: mẹ nhờ mua sách/vở ở hiệu sách; bác Tư dạy kiểm tra xe đạp trước khi đi; giao một cuốn sách cho Mai ở thư viện.
- Mini game: **Nhận diện biển báo** (ghép biển với ý nghĩa), **Kiểm tra xe đạp** (phanh, đèn, chuông, lốp), **Rẽ đúng cách** (quan sát, ra hiệu, giảm tốc).
- Mở khóa: Sổ tay biển báo đầy đủ, khu thư viện.

### Ngày 4 — Trận bóng với bạn

- Mục tiêu học: đội mũ bảo hiểm đúng cách khi ngồi sau xe, không đùa giỡn dưới lòng đường, không đá bóng gần đường xe chạy.
- Nhiệm vụ: Mai rủ đi đá bóng ở sân công viên; trên đường đi phải khuyên Mai không băng qua đường đuổi theo bóng; mua nước cho cả đội.
- Mini game: **Đội mũ bảo hiểm đúng cách** (chọn size, cài quai đúng), **Giữ bóng an toàn** (đá bóng trong sân, bóng lăn ra đường thì dừng lại nhờ người lớn/ quan sát), **Tính tiền mua nước**.
- Tình huống Thần Tốc: xúi không đội mũ cho mát, chạy đuổi theo bóng ra đường.

### Ngày 5 — Đi thăm bà bằng xe buýt

- Mục tiêu học: chờ xe đúng trạm, xếp hàng lên xe, nhường ghế, xuống xe quan sát, không băng qua đường ngay trước/sau xe buýt vì điểm mù.
- Nhiệm vụ: mẹ cho An tự đi xe buýt thăm bà; mua quà cho bà ở chợ; về nhà trước trời tối.
- Mini game: **Lên xe buýt văn minh** (xếp hàng, quẹt thẻ/mua vé, nhường ghế), **Điểm mù xe buýt** (ở góc nhìn thứ nhất, nhận ra vùng không nhìn thấy), **Chọn quà cho bà** (ghi nhớ danh sách mẹ dặn).
- Mở khóa: trạm xe buýt, nhà bà ngoại.

### Ngày 6 — Cơn mưa bất ngờ

- Mục tiêu học: đi chậm khi đường trơn, bật đèn, mặc áo mưa gọn không che tầm nhìn, phanh sớm, tránh vũng nước sâu và nắp cống.
- Nhiệm vụ: đang trên đường về thì trời mưa lớn; ghé tiệm cô Ba trú mưa, giúp cô dọn hàng; đưa bé Bin về nhà an toàn.
- Mini game: **Đi trong mưa** (giữ thăng bằng, tránh chướng ngại, phanh đúng lúc), **Mặc áo mưa đúng cách**, **Sắp xếp hàng hóa tránh mưa** cho tiệm bánh mì.
- Đây là ngày khó nhất về phản xạ, nhưng vẫn thua nhẹ nhàng, chơi lại ngay.

### Ngày 7 — Ngày hội An toàn Giao thông

- Mục tiêu: tổng hợp mọi kỹ năng đã học.
- Nhiệm vụ: trường tổ chức ngày hội ở quảng trường; An hướng dẫn bé Bin và các em nhỏ qua đường, giới thiệu Sổ tay biển báo, tham gia thử thách cuối với Thần Tốc: một chặng đường nhiều tình huống, đi ẩu sẽ bị trừ điểm và chậm lại vì sự cố, đi đúng luật mới về đích trước.
- Mini game: tổng hợp các mini game cũ ở độ khó cao hơn + **Thử thách Thần Tốc**.
- Kết thúc: An nhận huy hiệu Đại sứ An toàn Giao thông. Ba kết thúc tùy Điểm An Toàn và số nhiệm vụ phụ: kết thúc an toàn, kết thúc vội vàng (phải học lại cùng cô Lan), kết thúc ẩn (hoàn thành mọi nhiệm vụ phụ, cả khu phố tổ chức tiệc bánh mì).

## 5. Hệ thống game

- **Nhiệm vụ:** nhiệm vụ chính theo ngày + nhiệm vụ phụ giúp NPC. Mỗi nhiệm vụ có tên, người giao, mô tả, mục tiêu, phần thưởng, trạng thái. HUD hiện nhiệm vụ hiện tại, có mũi tên/dấu chỉ đường.
- **Hội thoại:** hộp thoại với NPC, có lựa chọn trả lời; lựa chọn an toàn/vội vàng ảnh hưởng điểm.
- **Điểm An Toàn, Sao, Xu:** điểm an toàn quyết định kết thúc; sao theo màn; xu mua trang phục, mũ bảo hiểm, phụ kiện xe đạp (chỉ trang trí, không bán sức mạnh).
- **Sổ tay biển báo:** thu thập biển báo kèm ý nghĩa; cuối mỗi ngày có ôn tập ngắn.
- **Huy hiệu:** Qua đường chuẩn, Người mua sắm thông minh, Bạn tốt, Hành khách văn minh, Tay lái mưa, Đại sứ An toàn...
- **Thua nhẹ nhàng:** sai thì về điểm kiểm tra gần nhất, hiện giải thích ngắn dễ hiểu, thử lại ngay. Không Game Over nặng nề.
- **Lưu tiến trình:** localStorage; có Chơi tiếp, Chơi mới, Chọn ngày đã mở khóa, Chơi lại.
- **Điều khiển:** WASD/phím mũi tên di chuyển, E tương tác/nói chuyện, V chuyển góc nhìn thứ nhất/góc nhìn thường, Space phanh/xác nhận trong mini game. Thêm joystick và nút bấm trên màn hình cho điện thoại/máy tính bảng.
- **Góc nhìn thứ nhất (V):** dùng để quan sát gương, điểm mù, biển báo, đèn tín hiệu từ vị trí người tham gia giao thông. Có nhiệm vụ bắt buộc dùng góc nhìn này, ví dụ kiểm tra điểm mù xe buýt.
- **Âm thanh/hình ảnh:** màu sắc thân thiện học sinh, hiệu ứng nhẹ, âm thanh vui; không dùng tài sản có bản quyền. Chữ tiếng Việt rõ, dễ đọc, responsive.

## 6. Danh sách mini game (12 mini game)

1. Qua đường an toàn — quan sát và chọn thời điểm.
2. Đèn tín hiệu — dừng/đi đúng đèn, đúng vạch.
3. Mua bánh mì — ghi nhớ món, chọn nguyên liệu, tính tiền thối.
4. Chọn thịt tươi — chất lượng, trọng lượng, kiểm dịch, tính tiền.
5. Xếp giỏ xe — xếp đồ gọn, cân bằng, không che đèn.
6. Nghe điện thoại an toàn — tấp lề, dừng xe rồi mới nghe.
7. Nhận diện biển báo — ghép biển và ý nghĩa, tăng tốc độ theo cấp.
8. Kiểm tra xe đạp — phanh, đèn, chuông, lốp trước khi đi.
9. Đội mũ bảo hiểm đúng cách — chọn size, đội đúng vị trí, cài quai.
10. Lên xe buýt văn minh — xếp hàng, mua vé, nhường ghế, xuống xe an toàn.
11. Điểm mù — ở góc nhìn thứ nhất, xác định vùng không nhìn thấy quanh xe lớn.
12. Phản xạ phanh / Đi trong mưa — tránh chướng ngại, phanh kịp, giữ khoảng cách.

Mỗi mini game: hướng dẫn ngắn trước khi chơi, 30–90 giây, có điểm và phản hồi đúng/sai, thua được chơi lại ngay.

---

## 7. Prompt hoàn chỉnh để dán vào AI Studio

Triển khai theo 3 giai đoạn để game không bị lỗi. Dán Prompt 1 trước, chơi thử ổn rồi dán Prompt 2, cuối cùng Prompt 3.

### Prompt 1 — Nền tảng + Ngày 1 và 2

```text
Hãy nâng cấp game giáo dục an toàn giao thông hiện tại của tôi thành game có cốt truyện và chuỗi nhiệm vụ hoàn chỉnh, tên là "Hành trình về nhà an toàn".

QUAN TRỌNG:
- Đọc toàn bộ code hiện tại trước khi sửa.
- Giữ nguyên các cơ chế đang hoạt động tốt, đặc biệt là di chuyển nhân vật và phím V để chuyển sang góc nhìn thứ nhất.
- Không xóa tính năng đang chạy, không viết lại toàn bộ từ đầu nếu không cần.
- Toàn bộ giao diện, hội thoại, hướng dẫn dùng tiếng Việt.
- Đối tượng: học sinh 10-15 tuổi. Nhân vật chỉ đi bộ, đi xe đạp, ngồi sau xe người lớn hoặc đi xe buýt, không tự lái xe máy/ô tô.

CỐT TRUYỆN:
Nhân vật chính tên An, học sinh mới chuyển đến khu phố. Trong 7 ngày, An đi học, chạy việc vặt cho mẹ, giúp hàng xóm và trở thành Đại sứ An toàn Giao thông của trường. Nhân vật Thần Tốc luôn xúi An đi nhanh, vượt đèn đỏ, đi ngược chiều, nghe điện thoại khi đang chạy xe. Lựa chọn của người chơi ảnh hưởng đến Điểm An Toàn, vật phẩm mở khóa và kết thúc game. Thông điệp: "Đi chậm lại một chút, về nhà an toàn mới là nhanh nhất."
NPC lặp lại nhiều ngày: Mẹ, cô Lan cảnh sát giao thông, bác Tư sửa xe, Mai bạn cùng lớp, bé Bin hàng xóm, cô Ba bán bánh mì, dì Sáu bán thịt ở chợ, bà ngoại.

BẢN ĐỒ:
Một khu phố duy nhất mở khóa dần: Nhà của An, Trường học, Tiệm bánh mì, Chợ, Hiệu sách/Thư viện, Công viên/Sân bóng, Trạm xe buýt, Nhà bà ngoại, Quảng trường.

HỆ THỐNG CỐT LÕI (làm hoàn chỉnh ở giai đoạn này):
- Hệ thống nhiệm vụ chính và phụ theo dữ liệu cấu trúc rõ ràng để dễ thêm ngày mới. Mỗi nhiệm vụ có tên, người giao, mô tả, mục tiêu, phần thưởng, trạng thái chưa nhận/đang làm/đã xong. HUD hiện nhiệm vụ hiện tại và mũi tên chỉ đường tới mục tiêu.
- Hộp hội thoại NPC có lựa chọn trả lời; lựa chọn an toàn/vội vàng cộng/trừ Điểm An Toàn.
- Điểm An Toàn, Sao, Xu; Sổ tay biển báo thu thập biển kèm ý nghĩa; huy hiệu thành tích.
- Sai thì về điểm kiểm tra gần nhất, hiện giải thích ngắn dễ hiểu và cho thử lại, không Game Over nặng nề.
- Lưu tiến trình bằng localStorage. Màn hình bắt đầu có Chơi tiếp, Chơi mới, Chọn ngày đã mở khóa, Hướng dẫn điều khiển.
- Điều khiển: WASD/phím mũi tên di chuyển, E tương tác, V chuyển góc nhìn thứ nhất/góc nhìn thường, Space phanh/xác nhận trong mini game. Thêm joystick và nút trên màn hình cho điện thoại/máy tính bảng, gồm nút chuyển góc nhìn.
- Giao diện responsive, chữ dễ đọc, màu thân thiện học sinh, không dùng tài sản có bản quyền, không lỗi console.

GIAI ĐOẠN NÀY TRIỂN KHAI HOÀN CHỈNH NGÀY 1 VÀ NGÀY 2:

Ngày 1 - Ngày đầu đến trường:
An đi bộ đến trường, học quan sát hai bên, qua đường đúng vạch và đèn tín hiệu. Nhiệm vụ phụ giúp bé Bin qua đường, tìm mũ bảo hiểm thất lạc, làm quen cô Lan. Mini game: Qua đường an toàn (quan sát trái-phải-trái, chọn thời điểm qua), Đèn tín hiệu (dừng/đi đúng đèn). Thần Tốc xúi băng qua đường khi đèn đỏ.

Ngày 2 - Bánh mì và thịt:
Tan học An ghé mua bánh mì: phải dựng xe đúng chỗ, không dừng xe giữa đường, quan sát khi qua đường tới tiệm. Mini game Mua bánh mì: nhớ món, chọn nguyên liệu, tính tiền thối.
Đang về thì mẹ gọi điện nhờ mua thịt ở chợ: người chơi không được nghe máy khi đang di chuyển, phải tấp vào lề, dừng xe an toàn mới nghe được; nghe ngay khi đang chạy thì bị nhắc, trừ Điểm An Toàn và làm lại.
Đi chợ mua thịt: gửi xe đúng nơi, đi bộ cẩn thận trong chợ đông, tránh xe đẩy. Mini game Chọn thịt tươi: chọn thịt, đúng cân, dấu kiểm dịch, tính tiền. Mini game Xếp giỏ xe: xếp đồ gọn, không che đèn, không lệch một bên.
Trời sắp tối, Thần Tốc xúi đi ngược chiều/vượt đèn đỏ. Mini game Phản xạ trên đường về: tránh ổ gà, vũng nước, phanh kịp khi có người qua đường. Về nhà mẹ tổng kết Điểm An Toàn và sao trong ngày.

Mỗi mini game có hướng dẫn ngắn trước khi chơi, dài khoảng 30-90 giây, có điểm, phản hồi đúng/sai và chơi lại ngay khi thua.
Dạy kiến thức qua hành động thật trong game, không chỉ trắc nghiệm. Cuối mỗi ngày có ôn tập kiến thức ngắn và màn hình tổng kết.

Sau khi làm xong, tóm tắt ngắn gọn những gì đã thêm/thay đổi, cách chơi và phím điều khiển. Đảm bảo Ngày 1 và Ngày 2 chơi hoàn chỉnh được từ đầu đến cuối.
```

### Prompt 2 — Ngày 3, 4, 5

```text
Tiếp tục phát triển game "Hành trình về nhà an toàn" theo đúng cốt truyện, hệ thống nhiệm vụ, Điểm An Toàn và phím V góc nhìn thứ nhất đã tạo. Không viết lại từ đầu, không xóa tính năng đang chạy. Triển khai hoàn chỉnh Ngày 3, 4, 5:

Ngày 3 - Hiệu sách và những tấm biển:
Mẹ nhờ An mua sách/vở ở hiệu sách. Bác Tư dạy kiểm tra xe đạp trước khi đi. An giao sách cho Mai ở thư viện. Học biển báo cơ bản (cấm, nguy hiểm, chỉ dẫn), đi đúng làn, ra hiệu khi rẽ, tránh xe ô tô mở cửa. Mini game: Kiểm tra xe đạp (phanh, đèn, chuông, lốp), Nhận diện biển báo (ghép biển với ý nghĩa), Rẽ đúng cách (quan sát, ra hiệu, giảm tốc). Mở khóa hiệu sách/thư viện và bổ sung Sổ tay biển báo.

Ngày 4 - Trận bóng với bạn:
Mai rủ An đi đá bóng ở sân công viên. Học đội mũ bảo hiểm đúng cách khi ngồi sau xe người lớn, không đùa giỡn dưới lòng đường, bóng lăn ra đường thì dừng lại quan sát/nhờ người lớn, không chạy đuổi theo. Mini game: Đội mũ bảo hiểm đúng cách (chọn size, đội đúng vị trí, cài quai), Giữ bóng an toàn, Tính tiền mua nước cho cả đội. Thần Tốc xúi không đội mũ cho mát và chạy đuổi theo bóng ra đường.

Ngày 5 - Đi thăm bà bằng xe buýt:
Mẹ cho An tự đi xe buýt thăm bà, mua quà cho bà ở chợ theo danh sách mẹ dặn, về nhà trước trời tối. Học chờ xe đúng trạm, xếp hàng lên xe, mua vé, nhường ghế, xuống xe quan sát, không băng qua đường ngay trước/sau xe buýt vì điểm mù. Mini game: Lên xe buýt văn minh, Điểm mù xe buýt (bắt buộc dùng góc nhìn thứ nhất bằng phím V để nhận ra vùng không nhìn thấy), Chọn quà cho bà theo danh sách ghi nhớ. Mở khóa trạm xe buýt và nhà bà ngoại.

Mỗi ngày có nhiệm vụ chính, ít nhất một nhiệm vụ phụ giúp NPC, tình huống lựa chọn với Thần Tốc, ôn tập cuối ngày và màn hình tổng kết Điểm An Toàn/sao. Mỗi mini game có hướng dẫn ngắn, 30-90 giây, chơi lại ngay khi thua. Đảm bảo cả 3 ngày chơi hoàn chỉnh được và tiến trình lưu bằng localStorage hoạt động đúng. Sau khi xong, tóm tắt ngắn gọn những gì đã thêm.
```

### Prompt 3 — Ngày 6, 7, kết thúc và hoàn thiện

```text
Tiếp tục và hoàn thiện game "Hành trình về nhà an toàn" theo đúng cốt truyện, hệ thống nhiệm vụ, Điểm An Toàn và phím V góc nhìn thứ nhất đã tạo. Không viết lại từ đầu, không xóa tính năng đang chạy. Triển khai Ngày 6, Ngày 7, các kết thúc và rà soát toàn bộ game:

Ngày 6 - Cơn mưa bất ngờ:
An đang trên đường về thì trời mưa lớn, đường trơn, tầm nhìn kém. An phải đi chậm, bật đèn, mặc áo mưa gọn không che tầm nhìn, phanh sớm, tránh vũng nước sâu và nắp cống. An ghé tiệm bánh mì trú mưa, giúp cô Ba dọn hàng, rồi đưa bé Bin về nhà an toàn. Mini game: Mặc áo mưa đúng cách, Đi trong mưa (giữ thăng bằng, tránh chướng ngại, phanh đúng lúc), Sắp xếp hàng hóa tránh mưa. Đây là ngày khó nhất về phản xạ nhưng vẫn thua nhẹ nhàng, chơi lại ngay.

Ngày 7 - Ngày hội An toàn Giao thông:
Trường tổ chức ngày hội ở quảng trường. An hướng dẫn bé Bin và các em nhỏ qua đường, giới thiệu Sổ tay biển báo, tham gia thử thách cuối với Thần Tốc: một chặng đường nhiều tình huống giao thông, đi ẩu sẽ bị trừ điểm và chậm lại vì sự cố, đi đúng luật và an toàn mới về đích trước. Mini game tổng hợp các kỹ năng đã học ở độ khó cao hơn.

KẾT THÚC:
- Kết thúc an toàn: Điểm An Toàn cao, An nhận huy hiệu Đại sứ An toàn Giao thông.
- Kết thúc vội vàng: nhiều lần nghe theo Thần Tốc, An phải học lại cùng cô Lan rồi mới nhận huy hiệu.
- Kết thúc ẩn: hoàn thành mọi nhiệm vụ phụ, cả khu phố tổ chức tiệc bánh mì cảm ơn An.
Sau kết thúc có màn hình tổng kết toàn bộ hành trình, huy hiệu đã đạt, nút chơi lại và chọn ngày để chơi lại từng ngày.

HOÀN THIỆN CUỐI CÙNG:
- Rà soát toàn bộ 7 ngày: mọi nhiệm vụ đều nhận và hoàn thành được, không kẹt nhiệm vụ, không lỗi console.
- Kiểm tra lưu tiến trình localStorage, Chơi tiếp/Chơi mới/Chọn ngày hoạt động đúng.
- Kiểm tra phím V góc nhìn thứ nhất và nút chuyển góc nhìn trên điện thoại; joystick và nút bấm cảm ứng hoạt động tốt.
- Cân bằng độ khó: mini game 30-90 giây, trẻ 10-15 tuổi chơi được, thua được chơi lại ngay kèm giải thích.
- Thêm âm thanh/hiệu ứng nhẹ nhàng nếu chưa có, không dùng tài sản có bản quyền.
- Tối ưu hiệu năng và giao diện responsive trên máy tính lẫn điện thoại.

Sau khi xong, tóm tắt ngắn gọn toàn bộ game: cốt truyện, 7 ngày, các mini game, cách chơi và phím điều khiển.
Hãy nâng cấp game giáo dục an toàn giao thông hiện tại của tôi thành một game có cốt truyện và chuỗi nhiệm vụ hoàn chỉnh, tên là "Hành trình về nhà an toàn".

QUAN TRỌNG:
- Trước tiên hãy đọc toàn bộ code hiện tại.
- Giữ nguyên các cơ chế đang hoạt động tốt, đặc biệt là di chuyển nhân vật và chuyển sang góc nhìn thứ nhất bằng phím V.
- Không xóa tính năng đang chạy, không viết lại toàn bộ từ đầu nếu không cần thiết.
- Toàn bộ giao diện, hội thoại và hướng dẫn trong game dùng tiếng Việt.
- Đối tượng người chơi: học sinh khoảng 10-15 tuổi.

CỐT TRUYỆN:
Nhân vật chính tên là An, một học sinh mới chuyển đến thành phố. Mỗi ngày An đi học, giúp đỡ mọi người trong khu phố và dần trở thành "Đại sứ An toàn Giao thông" của trường.
Nhân vật phản diện nhẹ nhàng tên là Thần Tốc, luôn xuất hiện xúi An đi nhanh, vượt đèn đỏ, chen lấn và dùng điện thoại khi tham gia giao thông để kịp giờ. Người chơi có thể chọn nghe theo Thần Tốc hoặc đi an toàn. Lựa chọn ảnh hưởng đến Điểm An Toàn, vật phẩm mở khóa và kết thúc game.
Các NPC xuất hiện lặp lại qua nhiều chương: cô cảnh sát giao thông, bác sửa xe, một bạn cùng lớp và một em nhỏ hàng xóm. Mỗi NPC có tên, lời thoại riêng và giao nhiệm vụ cho An.

HỆ THỐNG NHIỆM VỤ:
- Có nhiệm vụ chính theo cốt truyện và nhiệm vụ phụ giúp đỡ NPC.
- Mỗi nhiệm vụ có: tên nhiệm vụ, người giao, mô tả, mục tiêu cụ thể, phần thưởng và trạng thái (chưa nhận / đang thực hiện / đã hoàn thành).
- Hiển thị nhiệm vụ hiện tại trên HUD và có dấu chỉ đường/mũi tên hướng dẫn tới mục tiêu.
- Có hộp hội thoại khi nói chuyện với NPC, hỗ trợ lựa chọn câu trả lời.
- Hoàn thành nhiệm vụ thì nhận Điểm An Toàn, sao và có thể mở khóa khu vực mới, mũ bảo hiểm mới hoặc xe đạp mới.
- Lưu tiến trình chơi bằng localStorage để người chơi tiếp tục được sau khi tải lại trang. Có nút chơi lại từ đầu.
- Thiết kế dữ liệu nhiệm vụ theo dạng danh sách/cấu trúc dữ liệu rõ ràng để dễ thêm chương và nhiệm vụ mới sau này.

CÁC CHƯƠNG CỦA GAME:
Chương 1 - Ngày đầu đến trường:
An đi bộ đến trường, học cách quan sát hai bên, qua đường đúng vạch sang đường và tuân theo đèn tín hiệu. Nhiệm vụ phụ: giúp một em nhỏ qua đường an toàn và tìm lại chiếc mũ bảo hiểm bị thất lạc.

Chương 2 - Chiếc xe đạp đầu tiên:
An đi xe đạp, học các biển báo giao thông cơ bản, đi đúng làn đường, ra hiệu khi rẽ và tránh xe ô tô mở cửa bất ngờ. Mở khóa khu chợ và công viên.

Chương 3 - Giờ tan tầm:
An di chuyển qua ngã tư đông xe và vòng xuyến, học cách giữ khoảng cách an toàn, đội mũ bảo hiểm đúng cách khi ngồi sau xe máy, và không dùng điện thoại khi tham gia giao thông. Thần Tốc xuất hiện dụ An vượt đèn đỏ.

Chương 4 - Cơn mưa bất ngờ:
Trời mưa, đường trơn và tầm nhìn kém. An phải đi chậm lại, bật đèn, mặc áo mưa gọn gàng không che khuất tầm nhìn và phanh sớm hơn bình thường. Chương này tập trung vào phản xạ và xử lý tình huống.

Chương 5 - Lễ hội thành phố:
Nhiệm vụ tổng hợp tất cả kỹ năng đã học. An giúp đoàn diễu hành di chuyển an toàn qua phố và đối đầu lần cuối với Thần Tốc trong một thử thách mà đi nhanh, ẩu sẽ thua, còn đi đúng luật và an toàn mới thắng.

CÁCH DẠY KIẾN THỨC:
- Dạy qua hành động thật trong game (qua đường, dừng đèn đỏ, đội mũ bảo hiểm, giữ khoảng cách, quan sát gương/điểm mù ở góc nhìn thứ nhất), không chỉ hỏi trắc nghiệm.
- Khi người chơi làm đúng, hiện phản hồi tích cực ngắn gọn giải thích vì sao hành động đó an toàn.
- Khi người chơi làm sai, không hiện "Game Over" nặng nề. Hãy đưa người chơi về điểm kiểm tra gần nhất, hiện lời giải thích ngắn, dễ hiểu về lỗi và cách làm đúng, rồi cho thử lại.
- Có "Sổ tay biển báo": mỗi lần gặp biển báo mới thì thu thập vào sổ kèm ý nghĩa. Cuối mỗi chương có một mini-game ngắn ôn lại kiến thức của chương.
- Có nhiều kết thúc: kết thúc an toàn, kết thúc vội vàng nếu nhiều lần nghe theo Thần Tốc, và kết thúc ẩn nếu hoàn thành toàn bộ nhiệm vụ phụ.

GIAO DIỆN VÀ ĐIỀU KHIỂN:
- Màn hình bắt đầu có: Chơi tiếp, Chơi mới, Chọn chương đã mở khóa, Hướng dẫn điều khiển.
- HUD hiển thị: nhiệm vụ hiện tại, Điểm An Toàn, số sao và nút mở Sổ tay biển báo.
- Giữ phím V để chuyển góc nhìn thứ nhất/góc nhìn thường, đồng thời thêm nút chuyển góc nhìn trên màn hình để chơi được trên điện thoại và máy tính bảng.
- Giao diện responsive, chữ dễ đọc, màu sắc thân thiện với học sinh, hiệu ứng và âm thanh nhẹ nhàng, không dùng tài sản có bản quyền.
- Đảm bảo game chạy mượt, không lỗi console, và mọi nhiệm vụ đều có thể hoàn thành được từ đầu đến cuối.

Hãy triển khai đầy đủ các nội dung trên. Sau khi hoàn thành, hãy tóm tắt ngắn gọn: bạn đã thay đổi/thêm những gì, cách chơi và các phím điều khiển trong game.
```