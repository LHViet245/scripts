# x-vision-vi — dựng `X-Vision-vi.js` từ upstream

`X-Vision-vi.js` **không sửa tay nữa**. File được dựng tự động từ upstream
([ZiPenOk/scripts](https://github.com/ZiPenOk/scripts), file `X-Vision.js`) để giữ nguyên 100% logic gốc và tự động kế thừa mọi `@match`, `@grant`, `@connect` mới. File `X-Vision.js` gốc được giữ nguyên để đồng bộ upstream không bị xung đột.

- **Cài đặt / tự động cập nhật (Tampermonkey):**
  `https://raw.githubusercontent.com/LHViet245/scripts/main/X-Vision-vi.js`

## Quy trình dựng

1. **Header**: đổi tên, `@namespace`, `@description`, `@homepageURL`, `@supportURL`, `@downloadURL`, `@updateURL` về fork `LHViet245/scripts`, đặt phiên bản `<upstream>-vi` (hoặc `<upstream>-vi.<revision>`). Giữ nguyên toàn bộ `@author`, `@license`, `@match`, `@grant`, `@connect`, `@run-at` từ upstream.
2. **Dịch (`../laosiji-vi/lib/i18n.mjs`)**: dịch chuỗi trên AST (acorn) qua bộ từ điển `i18n/`, giữ nguyên selector CSS, regex, khoá thuộc tính và console log/báo cáo debug.
3. **Chuỗi UI tiếng Anh còn lại**: thay chính xác 2 literal `'✅ Copied!'` → `'✅ Đã chép!'` và `'Twitter Video'` → `'Video Twitter'` trên AST. Giữ nguyên nhãn nút `'Log'` gọn nhẹ.
4. **Kiểm chứng**: chạy `sameShape(body, result)` để đảm bảo cấu trúc token giống hệt upstream (không đổi logic) và parse lại toàn bộ code để kiểm tra cú pháp.

## Cài đặt lần đầu

`tools/x-vision-vi` dùng lại thư viện AST i18n và dependencies (`acorn`, `acorn-walk`, `jsdom`) từ `tools/laosiji-vi`. Trên máy mới clone repo, cài dependencies một lần:

```bash
cd tools/laosiji-vi && npm install
```

## Cập nhật khi upstream có bản mới

```bash
git fetch upstream
cd tools/x-vision-vi
npm run report        # chỉ báo cáo, chưa ghi file
npm run strict        # kiểm tra 0 missing / 0 undecided, ghi ../../X-Vision-vi.js và upstream.lock.json
npm run smoke         # chạy thử upstream và bản dựng trên 3 domain mẫu (jsdom)
```

Sau khi kiểm tra đạt, commit `X-Vision-vi.js` và các file trong `tools/x-vision-vi/` (kể cả `upstream.lock.json`) rồi push lên `main` để Tampermonkey tự động nhận bản cập nhật mới.

## Các file cấu hình

- `config.json`: nguồn upstream, header fork và `revision` (tăng `revision` nếu chỉ sửa bản dịch khi upstream chưa nâng phiên bản).
- `i18n/strings.json`: bản dịch nguyên chuỗi UI.
- `i18n/context.json`: thay thế theo ngữ cảnh trong template HTML trước khi dịch theo cụm.
- `i18n/phrases.json`: từ điển cụm từ còn lại trong HTML.
- `i18n/compare.json` / `i18n/keep.json`: phân loại chuỗi so sánh và danh sách giữ nguyên.
- `upstream.lock.json`: commit upstream đã dùng cho lần build gần nhất.
