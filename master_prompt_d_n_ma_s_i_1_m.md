# MASTER PROMPT: XÂY DỰNG WEB GAME MULTIPLAYER "MA SÓI 1 ĐÊM" (ONE NIGHT ULTIMATE WEREWOLF)

## 1. BỐI CẢNH & MỤC TIÊU DỰ ÁN
Hãy đóng vai trò là Kiến trúc sư Phần mềm Full-stack và Chuyên gia Thiết kế Game UI/UX. Nhiệm vụ của bạn là xây dựng hoàn chỉnh một ứng dụng web trò chơi suy luận ẩn vai thời gian thực **Ma Sói 1 Đêm (*One Night Ultimate Werewolf*)** bằng **Tiếng Việt 100%**.

- **Trải nghiệm tham chiếu:** Lấy cảm hứng từ luồng vận hành mượt mà, tối giản, dễ vào phòng của **Netgames.io (One Night Ultimate Werewolf)** nhưng nâng cấp giao diện trực quan, giàu tính thẩm mỹ cổ điển và tối ưu thao tác cảm ứng trên cả **Mobile (ưu tiên Mobile-first dọc, vuốt màn chắn bằng một tay)** lẫn **Desktop**.
- **Mô hình vận hành:** Mỗi người chơi sử dụng **một thiết bị riêng** (điện thoại hoặc máy tính). Mọi trạng thái của ván đấu (sảnh chờ, chọn vai, xem luật, vuốt màn chắn xem bài, từng lượt thức dậy ban đêm, đồng hồ đếm ngược ban ngày, bỏ phiếu và lật kết quả) phải được **đồng bộ thời gian thực (real-time synchronization)** giữa tất cả người chơi trong cùng phòng.

---

## 2. KIẾN TRÚC CÔNG NGHỆ ĐỀ XUẤT
- **Frontend:** Next.js (App Router) hoặc React + TypeScript + Tailwind CSS + Framer Motion (cho hiệu ứng lật thẻ bài và vuốt/cuộn màn chắn mượt mà).
- **Backend & Real-time Multiplayer:** Node.js + Socket.io (hoặc PartyKit / WebSocket Server) theo mô hình **Server-Authoritative** (máy chủ giữ toàn bộ trạng thái thật của ván bài, chỉ gửi thông tin bí mật đúng quyền hạn của từng người chơi xuống client để chống gian lận qua DevTools).
- **Quản lý Đa phòng (Multi-room Isolation):**
  - Hệ thống phải hỗ trợ **nhiều nhóm người dùng chơi song song cùng lúc**. Mỗi phòng được định danh bằng một **Mã phòng duy nhất** (ví dụ: 5–6 ký tự in hoa dễ đọc như `SOI89A`) và đường dẫn trực tiếp `/room/[roomCode]`.
  - Hỗ trợ **Auto-Reconnect**: Lưu `sessionToken` của người chơi vào `localStorage`/`sessionStorage`. Nếu người chơi lỡ tắt trình duyệt, khóa màn hình điện thoại hoặc mất mạng tạm thời, khi mở lại link phòng sẽ tự động khôi phục đúng vị trí ghế, vai trò và pha hiện tại của ván đấu.
  - Tự động dọn dẹp bộ nhớ (Garbage Collection) các phòng không hoạt động sau 2 giờ.

---

## 3. TÀI NGUYÊN NHÂN VẬT (`Character/`) & KIẾN TRÚC MỞ RỘNG
Tôi đã chuẩn bị sẵn thư mục **`Character/`** chứa 19 file ảnh thẻ bài chuẩn (`.png`). Hãy đặt thư mục này vào `public/Character/` (hoặc cấu hình static asset tương ứng) để nạp trực tiếp ảnh từ thẻ.

### 3.1. Danh sách 19 file ảnh chuẩn hiện có trong `Character/`
1. `Doppelgänger.png` — **Kẻ Nhân Bản** *(Thứ tự đêm #1)*
2. `Werewolf.png` — **Ma Sói** *(Thứ tự đêm #2)*
3. `AlphaWerewolf.png` — **Sói Đầu Đàn** *(Thứ tự đêm #2 và #2-B)*
4. `MysticWolf.png` — **Sói Huyền Bí** *(Thứ tự đêm #2 và #2-C)*
5. `DreamWolf.png` — **Sói Mộng Mơ** *(Ngủ xuyên đêm, chỉ giơ ngón cái ở #2 và #3)*
6. `Minion.png` — **Tay Sai** *(Thứ tự đêm #3)*
7. `Mason.png` — **Thợ Xây** *(Thứ tự đêm #4 — Bắt buộc dùng cặp 2 lá)*
8. `Seer.png` — **Tiên Tri** *(Thứ tự đêm #5)*
9. `ApprenticeSeer.png` — **Tiên Tri Tập Sự** *(Thứ tự đêm #5-B)*
10. `Robber.png` — **Đạo Tặc** *(Thứ tự đêm #6)*
11. `Witch.png` — **Phù Thủy** *(Thứ tự đêm #6-B)*
12. `Troublemaker.png` — **Kẻ Phá Rối** *(Thứ tự đêm #7)*
13. `AuraSeer.png` — **Tiên Tri Hào Quang** *(Thứ tự đêm #7-C)*
14. `Drunk.png` — **Bợm Nhậu** *(Thứ tự đêm #8)*
15. `Insomniac.png` — **Kẻ Mất Ngủ** *(Thứ tự đêm #9)*
16. `Villager.png` — **Dân Làng** *(Không dậy đêm)*
17. `Hunter.png` — **Thợ Săn** *(Kỹ năng lúc bỏ phiếu)*
18. `BodyGuard.png` — **Bảo Vệ** *(Kỹ năng lúc bỏ phiếu)*
19. `Tanner.png` — **Kẻ Chán Đời** *(Phe thứ 3 độc lập, thắng khi bị treo cổ)*

### 3.2. Kiến trúc Module hóa để mở rộng thêm nhân vật sau này
- Thiết kế một hệ thống cấu hình tập trung `roles.registry.ts` (Role Registry Pattern). Mỗi nhân vật là một object độc lập định nghĩa: `id` (trùng tên file `.png`), `nameVi`, `faction` (`werewolf` | `village` | `tanner` | `doppelganger`), `subArchetype` (tính cách thẻ), `wakeOrder`, `minCopies`, `maxCopies`, `stepCopies` (ví dụ `Mason` có `stepCopies: 2`), `requiresCenterWolf` (true với `AlphaWerewolf`), `descriptionVi`, và `nightActionType`.
- Khi sau này tôi thả thêm file `.png` mới vào `Character/` và thêm 1 entry vào `roles.registry.ts`, toàn bộ giao diện chọn bài, luật chơi và engine ban đêm phải tự động nhận diện mà không phải sửa code lõi.

---

## 4. THIẾT KẾ THẺ BÀI (CARD UI) & PHONG CÁCH THẨM MỸ
- **Lấy ảnh từ thẻ:** Hình minh họa chính của thẻ được lấy trực tiếp từ `Character/{id}.png`, bo góc cổ điển, đóng khung viền tinh tế.
- **Màu nền & Viền thẻ theo tính cách nhân vật:**
  - **Phe Ma Sói (`Werewolf`, `AlphaWerewolf`, `MysticWolf`, `DreamWolf`, `Minion`):** Nền chuyển sắc đỏ thẫm / đỏ rượu vang tối (`#450A0A` đến `#7F1D1D`), viền vàng đồng ánh đỏ, tạo cảm giác nguy hiểm, săn mồi.
  - **Phe Dân Làng — Nhóm Trí Tuệ & Bảo Hộ (`Seer`, `ApprenticeSeer`, `AuraSeer`, `Mason`, `BodyGuard`, `Hunter`, `Insomniac`, `Villager`):** Nền xanh ngọc lục bảo đậm hoặc xanh lam cổ điển (`#064E3B` đến `#1E3A8A`), viền ánh vàng kem ấm áp, tạo cảm giác chính trực, tin cậy.
  - **Phe Dân Làng — Nhóm Gây Nhiễu & Tráo Bài (`Robber`, `Witch`, `Troublemaker`, `Drunk`):** Nền tím chàm hoàng gia hoặc xanh rêu huyền bí (`#312E81` đến `#4C1D95`), thể hiện sự tinh nghịch, khó lường.
  - **Phe Độc Lập & Biến Hóa (`Tanner` - Kẻ Chán Đời):** Nền hổ phách cháy / nâu đất trầm (`#78350F`); **`Doppelgänger` (Kẻ Nhân Bản):** Nền xám bạc huyền ảo ánh tím khói (`#374151` đến `#581C87`).
- **Font chữ cổ điển hỗ trợ tiếng Việt:**
  - Sử dụng Google Fonts phong cách cổ điển/trung cổ châu Âu có hỗ trợ đầy đủ dấu tiếng Việt như **`Cormorant Garamond`** hoặc **`Playfair Display`** (in đậm, hoa văn serif sắc sảo) cho **Tên Nhân Vật** trên thẻ bài.
  - Sử dụng **`Be Vietnam Pro`** hoặc **`Plus Jakarta Sans`** cho phần mô tả chức năng và nút bấm để đảm bảo độ rõ nét tối đa trên màn hình điện thoại nhỏ.
- **Hiển thị chức năng khi mở thẻ:**
  - Khi thẻ ở trạng thái úp: Hiển thị mặt lưng thẻ bài đồng nhất với hoa văn cổ điển.
  - Khi người chơi mở thẻ (hoặc vuốt màn chắn lên / chạm vào thẻ ở danh sách tham chiếu): Thẻ lật/mở ra hiển thị đầy đủ: **Tên nhân vật cổ điển**, **Huy hiệu Phe**, **Thứ tự gọi đêm**, và **Mô tả chi tiết chức năng nhân vật**.

---

## 5. LUỒNG CHƠI CHI TIẾT & ĐỒNG BỘ HÓA (GAME FLOW STATE MACHINE)

### Giai đoạn 1: Tạo Phòng & Sảnh Chờ (Lobby)
1. **Trang chủ:** Cho phép người dùng **Tạo Phòng Mới** (nhập tên hiển thị) hoặc **Tham Gia Phòng** (nhập Mã phòng).
2. **Chia sẻ Link:** Trong sảnh chờ, hiển thị nổi bật **Mã phòng**, nút **Sao chép Link mời** (copy URL tự động điền mã phòng) và **Mã QR** để bạn bè cùng bàn quét nhanh bằng camera điện thoại.
3. **Điều kiện bắt đầu:** Hiển thị danh sách người chơi đang online trong phòng theo thời gian thực (có huy hiệu **Chủ phòng / Host**). Khi phòng đạt tối thiểu **3 người chơi** (tối đa 10 người), Host mới có thể nhấn nút **"Thiết Lập Bộ Bài"**.

### Giai đoạn 2: Host Chọn Nhân Vật & Kiểm Tra Ràng Buộc Luật (Deck Setup & Validation)
1. Host mở bảng chọn nhân vật từ kho 19 thẻ bài (có sẵn các nút **"Gợi ý bộ bài chuẩn"** theo đúng số người chơi hiện tại trong phòng để chọn nhanh chỉ với 1 chạm).
2. **Bộ kiểm tra ràng buộc thời gian thực (bắt buộc thỏa mãn mới cho phép bắt đầu):**
   - **Quy tắc `N + 3`:** Tổng số thẻ bài được chọn phải **bằng đúng `Số người chơi (N) + 3`** (N lá chia cho người chơi + 3 lá úp giữa bàn). Hiển thị bộ đếm trực quan (ví dụ: `8 / 8 lá`).
   - **Ràng buộc Phe Sói:** Phải có **ít nhất 1 thẻ thuộc phe Ma Sói** (`Werewolf`, `AlphaWerewolf`, `MysticWolf`, hoặc `DreamWolf`).
   - **Ràng buộc cặp Thợ Xây (`Mason`):** Nếu chọn `Mason`, hệ thống bắt buộc thêm **đủ 2 lá `Mason`** (không cho phép lẻ 1 lá).
   - **Ràng buộc Sói Đầu Đàn (`AlphaWerewolf`):** Nếu chọn `AlphaWerewolf`, hiển thị thông báo rõ: hệ thống sẽ tự động đặt thêm **1 lá Sói Trung Tâm (`Center Werewolf`)** úp cạnh 3 lá bài giữa bàn.
   - Host cũng có thể cấu hình **Thời gian thảo luận ban ngày** (mặc định 5 phút; tùy chọn 3, 5, 7, 10 phút).

### Giai đoạn 3: Hiển Thị Luật Chơi Trước Khi Vào Ván (Rules Review)
1. Khi Host nhấn **"Bắt Đầu Ván Chơi"**, toàn bộ thiết bị trong phòng đồng loạt chuyển sang màn hình **Tóm Tắt Luật Chơi & Danh Sách Thẻ Bài Trong Ván**.
2. Nội dung hiển thị ngắn gọn, trực quan:
   - Mục tiêu chiến thắng của Phe Dân Làng, Phe Ma Sói và Kẻ Chán Đời.
   - Nguyên tắc cốt lõi: *Phe thắng thua được tính theo lá bài nằm trước mặt bạn lúc bỏ phiếu, không phải lá bài lúc đầu.*
   - Danh sách các nhân vật góp mặt trong ván đấu này (chạm vào từng thẻ để xem trước chức năng).
3. Mỗi người chơi bấm **"Tôi đã hiểu luật — Sẵn sàng"** (hiển thị trạng thái sẵn sàng của từng người; khi tất cả sẵn sàng hoặc hết 20 giây đếm ngược thì tự động chia bài).

### Giai đoạn 4: Chia Bài & Cuộn Màn Chắn Xem Role (Curtain Peek Phase)
1. Server tráo bài ngẫu nhiên, chia bí mật cho mỗi người chơi 1 thẻ bài và đặt 3 thẻ (hoặc 4 thẻ nếu có `AlphaWerewolf`) úp ở giữa bàn.
2. **Cơ chế Cuộn Màn Chắn (Interactive Curtain Reveal):**
   - Trên màn hình mỗi người chơi xuất hiện một **tấm màn chắn cổ điển** che kín lá bài của họ.
   - Người chơi dùng ngón tay (mobile) hoặc chuột (desktop) **vuốt/cuộn tấm màn chắn lên** để mở thẻ bài bên dưới.
   - Khi màn chắn được kéo lên, thẻ bài mở ra hiển thị rõ hình ảnh nhân vật, màu nền phe phái, tên font cổ điển và mô tả chức năng của vai đó.
   - Khi thả tay ra, màn chắn tự động cuộn xuống che kín lại để tránh người ngồi cạnh nhìn lén.
3. Người chơi bấm **"Xác nhận đã nhớ vai trò"**. Khi tất cả người chơi đều đã xác nhận, cả phòng đồng loạt bước vào Ban Đêm.

### Giai đoạn 5: Giai Đoạn Ban Đêm Đồng Bộ (Synchronized Night Phase)
1. Giao diện chuyển sang tông ban đêm huyền bí. Tất cả người chơi thấy thanh tiến trình các lượt gọi đêm theo **thứ tự chuẩn tuyệt đối**:
   - `#1` **`Doppelgänger` (Kẻ Nhân Bản):** Chọn 1 người chơi khác để xem bài và sao chép vai đó. Nếu sao chép vai có hành động tức thì (`AlphaWerewolf`, `MysticWolf`, `Seer`, `ApprenticeSeer`, `Robber`, `Witch`, `Troublemaker`, `Drunk`), thực hiện ngay trong lượt `#1`. Nếu sao chép `Minion`, hiển thị ngay những người đang giữ thẻ Sói.
   - `#2` **Bầy Ma Sói (`Werewolf`, `AlphaWerewolf`, `MysticWolf`, `Doppel-Werewolf`):** Thấy tên & vị trí đồng đội Sói của mình; nếu có `DreamWolf` (hoặc `Doppel-DreamWolf`), hiển thị biểu tượng **giơ ngón tay cái 👍** (bản thân `DreamWolf` vẫn ngủ và không thấy ai). **Luật Sói Cô Độc:** Nếu chỉ có đúng 1 Sói thức dậy, Sói đó được chạm để xem **1 lá bài ở giữa bàn**.
   - `#2-B` **`AlphaWerewolf` (Sói Đầu Đàn):** Chọn 1 người chơi không phải Sói để tráo bài của họ với **lá Sói Trung Tâm thứ 4** (không xem nội dung).
   - `#2-C` **`MysticWolf` (Sói Huyền Bí):** Chọn xem lá bài của 1 người chơi khác.
   - `#3` **`Minion` (Tay Sai):** Thấy danh sách tất cả Ma Sói (gồm cả `DreamWolf` giơ ngón cái).
   - `#4` **`Mason` (Thợ Xây):** Thấy người Thợ Xây còn lại (nếu có).
   - `#5` **`Seer` (Tiên Tri):** Chọn xem **1 lá bài của người chơi khác** HOẶC chọn xem **2 lá bài ở giữa bàn**.
   - `#5-B` **`ApprenticeSeer` (Tiên Tri Tập Sự):** Chọn xem **1 lá bài ở giữa bàn**.
   - `#6` **`Robber` (Đạo Tặc):** Chọn 1 người chơi khác để tráo bài với mình và **lật xem lá bài mới** vừa cướp được.
   - `#6-B` **`Witch` (Phù Thủy):** Có thể chọn xem **1 lá bài ở giữa bàn**; nếu đã xem thì **bắt buộc** chọn 1 người chơi bất kỳ (kể cả bản thân) để tráo lá bài giữa bàn đó vào tay họ.
   - `#7` **`Troublemaker` (Kẻ Phá Rối):** Chọn 2 người chơi khác để tráo đổi lá bài của họ với nhau (không xem).
   - `#7-C` **`AuraSeer` (Tiên Tri Hào Quang)** *(và `#7-C2` nếu `Doppelgänger` sao chép `AuraSeer`)*: Thấy những người chơi **đã thực sự xem hoặc di chuyển bài** tính đến trước lượt này giơ ngón tay cái 👍.
   - `#8` **`Drunk` (Bợm Nhậu):** **Bắt buộc** chọn 1 lá bài ở giữa bàn để tráo đổi với bài của mình (không xem).
   - `#9` **`Insomniac` (Kẻ Mất Ngủ)** *(và `#9a` nếu `Doppelgänger` sao chép `Insomniac`)*: Tự mở xem lại lá bài hiện tại đang nằm trước mặt mình.
2. **Bảo mật thông tin & Chống lộ thời gian (Anti-Meta):**
   - Trong mỗi bước đêm, chỉ người chơi giữ vai đó mới thấy bảng tương tác; các người chơi khác thấy màn hình *"Đang gọi [Tên Vai]... Mọi người giữ im lặng"*.
   - Mỗi bước đêm có thời gian đếm ngược cố định (ví dụ **15 giây**) kể cả khi vai đó đang nằm ở giữa bàn, để không ai dựa vào thời gian chuyển lượt nhanh/chậm mà đoán bài giữa bàn.

### Giai đoạn 6: Trời Sáng & Thảo Luận Có Timeout (Day Discussion Phase)
1. Cả phòng đồng loạt chuyển sang màn hình **Ban Ngày**.
2. **Đồng hồ đếm ngược (Timeout):** Chạy đồng bộ thời gian thực trên mọi thiết bị. Khi hết giờ sẽ tự động chuyển sang giai đoạn Bỏ Phiếu. (Có nút **"Sẵn sàng bỏ phiếu sớm"** — nếu trên 50% hoặc toàn bộ người chơi bấm đồng ý thì chuyển ngay sang Bỏ Phiếu).
3. **Công cụ hỗ trợ suy luận trên màn hình người chơi:**
   - **Sơ đồ bàn chơi trực quan:** Hiển thị ghế của tất cả người chơi; cho phép mỗi người tự gắn thẻ **Ghi chú / Nghi ngờ vai trò** (chỉ mình họ thấy) lên từng người chơi khác để dễ theo dõi lời khai.
   - **Kho thẻ bài trong ván:** Liệt kê các thẻ có trong ván (chạm vào để mở thẻ xem lại chức năng).
   - **Khung Chat trực tiếp trong phòng:** Hỗ trợ nhắn tin nhanh khi chơi từ xa.
   - Khóa tuyệt đối chức năng xem lại lá bài trước mặt mình.

### Giai đoạn 7: Bỏ Phiếu & Công Bố Kết Quả (Voting & Endgame Resolution)
1. **Bỏ phiếu đồng loạt:** Mỗi người chơi chọn **1 người chơi khác** trên màn hình để chỉ tay bỏ phiếu (không được tự vote bản thân). Có đồng hồ đếm ngược 20 giây; khi tất cả đã chốt phiếu (hoặc hết giờ), hệ thống khóa phiếu.
2. **Logic phân định thắng thua chuẩn xác trên Server:**
   - Tổng hợp số phiếu từng người nhận được.
   - Áp dụng kỹ năng **`BodyGuard` (Bảo Vệ):** Người được Bảo Vệ bỏ phiếu sẽ được miễn tử; nếu người đó có số phiếu cao nhất thì người có số phiếu cao thứ nhì (tối thiểu 2 phiếu) sẽ chết thay.
   - Xử lý **Hòa phiếu:** Nếu nhiều người cùng đạt mức phiếu cao nhất (≥ 2 phiếu), tất cả đều bị treo cổ. Nếu mỗi người chỉ nhận đúng 1 phiếu -> Không ai chết.
   - Áp dụng kỹ năng **`Hunter` (Thợ Săn):** Nếu Thợ Săn bị treo cổ chết, người mà Thợ Săn đang chỉ tay bỏ phiếu sẽ chết theo (kể cả khi người đó chỉ nhận 1 phiếu).
   - Kiểm tra **Lá bài thực tế cuối ván** trên tay từng người để công bố phe thắng:
     - **Phe Dân Làng thắng:** Có ít nhất 1 Ma Sói chết (hoặc không có Ma Sói nào trên tay người chơi và không ai chết).
     - **Phe Ma Sói (Sói & Tay Sai) thắng:** Có ít nhất 1 Ma Sói trên tay người chơi, không có Ma Sói nào chết và Kẻ Chán Đời không chết.
     - **Kẻ Chán Đời (`Tanner`) thắng:** Chính Kẻ Chán Đời bị chết (đồng thắng với Phe Dân Làng nếu chết cùng lúc với Ma Sói).
3. **Màn hình Tổng Kết:**
   - Hiệu ứng pháo hoa/thông báo phe chiến thắng.
   - Lật ngửa toàn bộ lá bài của tất cả người chơi và 3–4 lá giữa bàn (hiển thị rõ: *Vai đầu ván → Vai cuối ván*).
   - Hiển thị mũi tên/danh sách ai đã vote ai và **Nhật ký diễn biến ban đêm** từng bước.
   - Nút **"Chơi Tiếp Ván Mới"** (đưa cả phòng quay lại bước Host chọn bài mà không cần tạo lại link phòng).

---

## 6. YÊU CẦU CHẤT LƯỢNG & BÀN GIAO
1. **Thiết kế Responsive hoàn hảo:** Không bị tràn ngang trên màn hình điện thoại 360px–430px; các thẻ bài và nút bấm có kích thước chạm tối thiểu `44x44px`.
2. **Xử lý Edge-case đầy đủ:** Xử lý trường hợp Host thoát giữa chừng (chuyển quyền Host tự động), người chơi mất kết nối giữa ban đêm (tự động bỏ qua lượt khi hết timer để không treo phòng).
3. **Code sạch, tách biệt rõ ràng:** Tách riêng `roles.registry.ts`, `gameEngine.ts` (logic thuần túy dễ unit-test các trường hợp `Doppelgänger`, `BodyGuard`, `Hunter`, `AlphaWerewolf`), `socketHandlers.ts` và các UI Components (`RoleCard`, `CurtainReveal`, `NightBoard`, `DayTable`, `VoteScreen`, `EndgameSummary`).