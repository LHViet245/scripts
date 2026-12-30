# laosiji-vi — dựng `laosiji-new.js` từ upstream

`laosiji-new.js` **không sửa tay nữa**. File được dựng tự động từ bản build của upstream
([ZiPenOk/scripts](https://github.com/ZiPenOk/scripts), file `laosiji-amane.js`) theo các bước:

1. **Header**: giữ tên `JAV Lái Xe - Mới` và namespace của fork để Tampermonkey nhận đúng script cũ, không mất cài đặt. Đổi link cập nhật về fork, bỏ `@match` của `115.com`, đồng thời tự động kế thừa các `@match`, `@grant` (như `GM_addValueChangeListener` / `GM_removeValueChangeListener`) và `@connect` mới từ upstream (như `ltxlib.dpdns.org`, `so.starcs.top`). Phiên bản có dạng `<bản upstream>-vi`.
2. **Dịch (`lib/i18n.mjs`)**: dùng AST (acorn) nên chỉ đụng vào nội dung chuỗi, không đụng vào cấu trúc code. Mỗi chuỗi được phân loại như sau:
   - Khoá thuộc tính, regex, selector CSS và **console log** → giữ nguyên.
   - Chuỗi dùng để **so sánh với nội dung trang web** (`===`, `.includes`, `Map.get`, `switch`, mảng từ khoá ngắn, …) → tra `i18n/compare.json`.
   - Chuỗi cào DOM đặc thù không hiển thị ra UI (như `"系列"`, `"商品ID"`, `"販売日"`) → giữ nguyên qua `i18n/keep.json`.
   - Chữ hiển thị → tra `i18n/strings.json` (cả chuỗi), không có thì dịch theo cụm bằng `i18n/phrases.json`.
   - Sau khi dịch, build kiểm tra chuỗi token phải giống hệt upstream (`sameShape`). Nếu không giống thì dừng.
3. **Bản vá (`patches.mjs`)**:
   - `pan115-off`, `pan115-quick-toggle`, `pan115-settings-tab`: tắt hẳn 115, bỏ tab và công tắc 115.
   - `title-translate-languages` (từ upstream `3.8.2+`): bổ sung `"vi": "Tiếng Việt"` (đặt làm mặc định) và `"ko": "Tiếng Hàn"` trực tiếp vào bảng ngôn ngữ `title_translate_language` của upstream — giúp Cài đặt nhanh (`#qs-title-translate-language`) và bộ dịch tiêu đề hỗ trợ Tiếng Việt nguyên bản.
   - `title-translate-message-vi`: hiển thị trạng thái *"Đang dịch tiêu đề..."* / *"Dịch tiêu đề thất bại"* bằng tiếng Việt khi ngôn ngữ đích là `vi`.
   - Bản vá nào không khớp đúng số lần mong đợi thì build dừng và báo tên.
4. **Addon (`addon/*.js`)**: code riêng của fork, nối vào cuối file.
   - `10-title-language.js`: chèn ô chọn ngôn ngữ dịch tiêu đề (`#sp-title-translate-lang`) ngay dưới mục *Dịch tiêu đề* trong bảng Cài đặt chính (`#jav-settings-panel`), đồng bộ trực tiếp với khoá `title_translate_language` của upstream (tự động di chuyển cấu hình cũ `title_translate_target_lang` nếu có, áp dụng tức thì qua `__LAOSIJI_RUNTIME__.syncTitleTranslate()`).

Các liên kết ở chân bảng cài đặt và console log giữ nguyên như upstream.

## Cài đặt lần đầu

```bash
git remote add upstream https://github.com/ZiPenOk/scripts.git   # nếu chưa có
cd tools/laosiji-vi && npm install
```

## Cập nhật khi upstream có bản mới

```bash
git fetch upstream
cd tools/laosiji-vi
npm run report        # chỉ báo cáo, chưa ghi file
```

Đọc dòng báo cáo:

| Báo cáo | Cách xử lý |
|---|---|
| `cụm chưa dịch: N` | Mở `out/missing.json`, thêm bản dịch vào `i18n/phrases.json` (theo cụm) hoặc `i18n/strings.json` (cả câu, đọc tự nhiên hơn) |
| `chuỗi so sánh chưa phân loại: N` | Mở `out/undecided.json`, ghi quyết định vào `i18n/compare.json` (xem bên dưới) |
| `Bản vá "…" thất bại` | Upstream đổi code chỗ đó; sửa mẫu khớp trong `patches.mjs` |
| `Bản dịch làm đổi cấu trúc code` | Lỗi trong `lib/i18n.mjs` (hiếm). Không được bỏ qua |

Khi `report` sạch thì chạy:

```bash
npm run strict        # kiểm tra 0 missing / 0 undecided, ghi ../../laosiji-new.js và upstream.lock.json
npm run smoke         # chạy thử upstream và bản dựng trên trang mẫu (jsdom), so sánh lỗi
```

Sau đó cài thử vào trình duyệt, kiểm tra bảng cài đặt (bao gồm tab *Tài khoản Javxy*, ô chọn ngôn ngữ dịch), trang chi tiết và danh sách, rồi commit cả `laosiji-new.js`, `upstream.lock.json`, `patches.mjs`, `addon/` và `i18n/`.

`out/phrased.json` liệt kê các câu được ghép từ nhiều cụm. Nên đọc lướt file này. Câu nào ghép không hay thì thêm bản dịch nguyên câu vào `strings.json`.

## `compare.json`: chuỗi so sánh

Một số chuỗi tiếng Trung vừa là chữ hiển thị, vừa được code đem đi so sánh hoặc tra cứu trong `Map.get(...)`. Ví dụ code tìm nhãn `有码` hoặc `B.get("演員")` trên trang JavBus, hoặc so lại nhãn trạng thái (`查找封面`) do chính script tạo ra. Mỗi chuỗi như vậy cần một quyết định:

- `"keep"`: chuỗi so sánh với **nội dung của trang web** (trang vẫn là tiếng Trung/Nhật) → giữ nguyên.
- `"translate"`: chuỗi so sánh với **chữ do script tự tạo** → dịch giống hệt nơi tạo ra chữ đó.
- `"chuỗi cụ thể"`: ép một bản dịch riêng, dùng khi cần khớp chính xác với chữ ở nơi khác.

Khoá có thể kèm chữ ký mảng: `"收藏 @ 收藏|已收藏|观看"` nghĩa là "chuỗi `收藏` nằm trong mảng bắt đầu bằng 3 phần tử đó". Cách này giúp cùng một chuỗi có quyết định khác nhau ở những chỗ khác nhau.

Nguyên tắc: **chuỗi giống nhau thì luôn dịch giống nhau**. Nếu nhãn tạo ra và nhãn đem so sánh được dịch khác nhau, tính năng sẽ hỏng một cách âm thầm.

## Các file khác

- `i18n/keep.json`: chuỗi luôn giữ nguyên (ví dụ nhãn cào DOM đơn lẻ như `系列`, `商品ID`, `販売日`).
- `i18n/context.json`: thay theo ngữ cảnh trước khi dịch cụm. Ví dụ `>关闭</option>` → `Tắt` thay vì `Đóng`.
- `config.json`: nguồn upstream, header, `revision`. Tăng `revision` khi chỉ đổi bản dịch mà upstream chưa có bản mới, khi đó phiên bản thành `x.y.z-vi.1`, … để Tampermonkey nhận cập nhật.
- `upstream.lock.json`: commit upstream đã dùng cho lần build gần nhất.

Thuật ngữ thống nhất: 鉴定记录 = Lịch sử đánh giá, 资源管理 = Quản lý tài nguyên, 屏蔽 = Chặn, 收藏 = Lưu, 观看 = Xem, 短评 = Đánh giá, 磁力 = Magnet, 番号 = Mã, 有码/无码 = Có che/Không che, 瀑布流 = Cuộn vô tận, 个人口令 = Token cá nhân, 账号中心 = Trung tâm tài khoản, 磁力星球 = StarOK, 迅雷 = Xunlei, 画中画 = Hình trong hình, 倍速 = Tốc độ phát.
