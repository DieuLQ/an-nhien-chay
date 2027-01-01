# An Nhiên Chay — Demo Web Bán Thực Phẩm Chay

Giao diện cửa hàng thực phẩm chay hiện đại, viết bằng **HTML / Vanilla CSS / JavaScript thuần** (không cần bước build, dễ đưa lên GitHub Pages hoặc Firebase Hosting).

## Tính năng nổi bật
- Trang chủ chuẩn thương mại điện tử: thanh thông báo khuyến mãi, header dính, hero bất đối xứng, dải cam kết dịch vụ, combo gia đình, quy trình nguồn gốc, đánh giá khách hàng, góc bếp chay, đăng ký bản tin và footer chuẩn.
- Bộ lọc danh mục, lọc theo chế độ ăn (`Thuần chay`, `Hữu cơ`, `Không Gluten`, `Ít đường`), sắp xếp theo giá/đánh giá và tìm kiếm tiếng Việt không phân biệt dấu.
- Cửa sổ **Xem nhanh sản phẩm** có chọn quy cách/khối lượng, thông tin thành phần, xuất xứ và bảo quản.
- **Giỏ hàng trượt (Drawer)** lưu bằng `localStorage`: thanh tiến trình miễn phí giao hàng lạnh (399.000đ), mã giảm giá (`ANNHIEN15`, `FREESHIP`, `NGAYRAM`), chỉnh số lượng trực tiếp trên thẻ sản phẩm.
- Danh sách **Yêu thích (Wishlist)** và quy trình **Đặt hàng demo** sinh mã đơn hàng.

## Cấu trúc thư mục
```text
an-nhien-chay/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── data.js
│   └── app.js
├── assets/
│   └── *.jpg
├── .gitignore
└── README.md
```

## Chạy thử tại máy
```bash
python3 -m http.server 8000
# Mở http://localhost:8000
```

## Đưa lên GitHub & Deploy GitHub Pages
```bash
git init
git branch -M main
git add .
git commit -m "feat: khởi tạo giao diện web bán hàng An Nhiên Chay"
git remote add origin https://github.com/<username>/an-nhien-chay.git
git push -u origin main
```
Sau đó vào **Settings → Pages → Build and deployment → Deploy from branch `main`**.
