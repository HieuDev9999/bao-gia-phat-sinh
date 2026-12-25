# Báo giá Phát sinh

Công cụ lập báo giá, đếm vòng sửa và tính tiền phát sinh cho người làm tự do trong nghề dựng video, quay phim, thiết kế, làm web.

Khách nhờ "sửa thêm chút xíu" nhiều lần thì rất khó nhớ đã sửa mấy vòng và phần nào chưa tính tiền. Công cụ này ghi lại từng vòng. Khi hết vòng đã gồm, hoặc khi khách nhờ việc mới, bạn có ngay một phiếu phát sinh có giá và một tin nhắn lịch sự để xin duyệt.

![Một báo giá mẫu có vòng sửa và phiếu phát sinh](docs/man-hinh.jpg)

Trên điện thoại:

<img src="docs/dien-thoai.jpg" width="300" alt="Trên điện thoại">

## Làm được gì

- **Báo giá sửa ngay trên tờ giấy.** Khách hàng, dự án, hạng mục, giảm giá, số vòng sửa đã gồm, giá mỗi vòng thêm, tiền cọc, ngày hiệu lực, điều khoản. Có bốn mẫu: dựng video, quay phim, thiết kế, website. Giá trong mẫu ghi rõ là ví dụ.
- **Dải vòng sửa như vé đục lỗ.** Mỗi lần khách yêu cầu sửa là một lỗ, kèm nội dung và ngày.
- **Phiếu phát sinh.** Có ba tình trạng: chờ khách duyệt, đã duyệt, khách không đồng ý. Chỉ phiếu đã duyệt mới cộng vào tổng. Vòng đã ghi mà thật ra là việc mới thì bấm "Tính là phát sinh" để chuyển.
- **Thu tiền.** Cọc, từng phát sinh và phần còn lại. Mỗi khoản có mã VietQR, số tiền và nội dung riêng như `COC BG001`. Số khách còn phải trả luôn hiện trên màn hình.
- **Gửi khách.** Tin nhắn để chép vào Zalo, ảnh PNG, bản in A4 hoặc PDF.
- **Số tiền bằng chữ**, có cách đọc miền Bắc và miền Nam.
- **Hoa văn riêng.** Vân lưới trên mỗi tờ được tính ra từ số báo giá. Hoa văn chỉ để đẹp và dễ nhận ra từng tờ, không có tác dụng chống làm giả.

Đây là báo giá và đề nghị thanh toán, **không phải hóa đơn điện tử**.

## Dùng ngay

1. Tải file [`dist/bao-gia-phat-sinh.html`](dist/bao-gia-phat-sinh.html).
2. Mở file bằng trình duyệt trên máy tính hoặc điện thoại.
3. Bấm "Xóa mẫu, bắt đầu thật", rồi "Tạo báo giá".

Không cần cài đặt, không cần tài khoản, không cần mạng.

## Ví dụ

Dữ liệu mẫu khi mở lần đầu: báo giá BG001 giá 5.750.000 đ, gồm 3 vòng sửa, cọc 40%.

| Việc xảy ra | Kết quả |
| --- | --- |
| Khách chuyển cọc `COC BG001` | Đã nhận 2.300.000 đ |
| Khách sửa 2 lần | Còn 1 trong 3 vòng |
| Khách nhờ thêm phụ đề tiếng Anh, 600.000 đ, đã duyệt | Tổng hiện tại 6.350.000 đ |
| Khách nhờ thêm clip dọc, 450.000 đ, chưa duyệt | Chưa cộng vào tổng |
| Khách còn phải trả | 4.050.000 đ |

Tin nhắn công cụ viết cho phiếu đang chờ:

```text
Chào chị Hạnh,
Mình đã nhận yêu cầu mới cho dự án "Video giới thiệu quán mùa hè":
"Thêm một clip dọc 15 giây để chạy quảng cáo"
Phần này nằm ngoài các hạng mục trong báo giá BG001.
Chi phí phát sinh: 450.000 đ (Bốn trăm năm mươi nghìn đồng).
Nếu đồng ý, chị Hạnh nhắn lại "Duyệt PS2 BG001" để mình bắt đầu làm. Nếu chưa cần phần này thì cứ nhắn mình, mình giữ nguyên bản hiện tại.
Cảm ơn chị Hạnh.
```

Ô tiền nhận nhiều cách gõ: `1500000`, `1.500.000`, `1tr5`, `1,5tr`, `500k`.

## Giới hạn

- Không tự gửi tin nhắn và không tự biết khách đã chuyển tiền. Bạn chép tin nhắn đi gửi, rồi bấm "Đã nhận" khi tiền về.
- Không tính thuế, không xuất hóa đơn, không thay hợp đồng. Khách nhắn "Duyệt" trong khung chat là dấu vết để hai bên đối chiếu. Việc lớn nên có hợp đồng.
- Dữ liệu nằm trong một trình duyệt trên một máy, không đồng bộ. Muốn chuyển máy thì dùng Sao lưu và Khôi phục.
- Thông tin của bạn (tên, liên hệ, tài khoản) dùng chung cho mọi báo giá. Đổi thông tin thì báo giá cũ mở lại cũng đổi theo.
- Mỗi báo giá tối đa 200 hạng mục, 20 vòng đã gồm, tổng tới 9.999 tỷ đồng. Chỉ dùng tiền Việt.
- File CSV ngăn cột bằng dấu phẩy. Nếu Excel dồn hết vào một cột, dùng Data, From Text/CSV để mở.
- Kiểm thử chạy trong môi trường mô phỏng trình duyệt. Hãy quét thử mã VietQR và in thử một tờ trước khi dùng với khách.

## Dữ liệu và riêng tư

Mọi thứ nằm trong bộ nhớ trình duyệt trên máy bạn. Công cụ không gửi gì ra mạng, không đếm lượt dùng, không có máy chủ. Mã VietQR và ảnh PNG được vẽ ngay trên máy. Xóa dữ liệu trình duyệt là mất báo giá, nên thỉnh thoảng hãy bấm Sao lưu trong Sổ báo giá. File sao lưu không mã hóa, có tên khách và số tài khoản của bạn, nên cất ở nơi riêng tư.

## Cho người viết code

```text
index.html      khung trang và các hộp thoại
style.css       giao diện màn hình và bản in A4
core.js         phép tính, đọc số thành chữ, tin nhắn, sao lưu (không đụng giao diện)
guilloche.js    hoa văn sinh từ số báo giá
paper.js        vẽ ảnh PNG trên canvas
app.js          giao diện và chuyển động
lib/            motion.js, vietqr.js, qrcode-generator.js
test/           kiểm thử phép tính và giao diện
build.mjs       gộp thành một file trong dist/
```

```bash
npm install     # chỉ để chạy kiểm thử
npm run build
npm test
```

Khi chạy không phụ thuộc thư viện nào bên ngoài. Mở thẳng `index.html` là dùng được.

## Cách dự án này có thể kiếm tiền

Không có gì bảo đảm sẽ có thu nhập. Giấy phép MIT cho phép người khác chép và bán lại. Thứ bán được là công sức và sự tiện lợi quanh công cụ:

1. **Cài đặt theo thương hiệu.** Đổi logo, màu, điều khoản, bảng giá sẵn cho một xưởng phim hoặc nhóm thiết kế.
2. **Bộ mẫu theo nghề.** Hạng mục, điều khoản và tin nhắn cho cưới hỏi, sự kiện, chụp ảnh, lồng tiếng.
3. **Bản Pro tách riêng.** Đồng bộ nhiều máy, nhiều người dùng, nhắc nợ, trang để khách bấm duyệt. Phần này cần máy chủ và cần người vận hành.
4. **Làm theo yêu cầu.** Nối với phần mềm quản lý công việc hoặc kế toán mà khách đang dùng.

Nên hỏi vài người làm nghề xem họ có chịu trả tiền không trước khi làm bản Pro.

## Giấy phép

Mã nguồn theo giấy phép MIT, xem [LICENSE](LICENSE).

- Phông chữ Literata và Be Vietnam Pro: SIL Open Font License, bản đầy đủ trong `fonts/`.
- `lib/qrcode-generator.js`: MIT, Kazuhiko Arase.
- VietQR là chuẩn của NAPAS. Dự án này không liên kết với NAPAS hay ngân hàng nào.

---

## English

**Báo giá Phát sinh** is a quote and change-order tracker for Vietnamese creative freelancers. You edit the quote directly on the sheet, log each revision round, and turn extra rounds or new scope into a priced change order with a ready-to-send approval message. Only approved extras are added to the total. Deposit, extras and balance each get a VietQR code generated on the device.

Download `dist/bao-gia-phat-sinh.html` and open it in a browser. There is no account, server or network request. Data stays in your browser, so export a backup now and then. The output is a quote and payment request, not a tax invoice. The interface is in Vietnamese.

Development: `npm install`, `npm run build`, `npm test`. MIT licensed. Fonts are under the SIL OFL.
