require('dotenv').config();
const { Pool } = require('pg');

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    // Seed KB categories
    await pool.query(`
      INSERT INTO kb_categories (name, description, icon, sort_order) VALUES
      ('Chính sách đổi trả', 'Hướng dẫn đổi trả sản phẩm', 'return', 1),
      ('Hướng dẫn sử dụng', 'Cách sử dụng sản phẩm', 'guide', 2),
      ('Thanh toán', 'Thông tin thanh toán và vận chuyển', 'payment', 3),
      ('Bảo hành', 'Chính sách bảo hành sản phẩm', 'warranty', 4),
      ('FAQ', 'Câu hỏi thường gặp', 'faq', 5)
      ON CONFLICT DO NOTHING
    `);

    // Seed KB articles
    await pool.query(`
      INSERT INTO kb_articles (category_id, title, content, tags, created_by) VALUES
      (1, 'Chính sách đổi trả trong 7 ngày', 'Quý khách có thể đổi trả sản phẩm trong vòng 7 ngày kể từ ngày nhận hàng. Sản phẩm phải còn nguyên vẹn, chưa sử dụng và có đầy đủ tem nhãn.', ARRAY['đổi trả', '7 ngày', 'chính sách'], 'admin'),
      (1, 'Điều kiện đổi trả', 'Sản phẩm đổi trả phải đáp ứng: 1) Còn nguyên tem nhãn, 2) Chưa qua sử dụng, 3) Có hóa đơn mua hàng, 4) Trong vòng 7 ngày', ARRAY['điều kiện', 'đổi trả'], 'admin'),
      (2, 'Hướng dẫn cài đặt ứng dụng', 'Bước 1: Tải ứng dụng từ App Store/Google Play. Bước 2: Mở ứng dụng và đăng ký tài khoản. Bước 3: Xác minh email. Bước 4: Bắt đầu sử dụng.', ARRAY['cài đặt', 'hướng dẫn', 'ứng dụng'], 'admin'),
      (3, 'Phương thức thanh toán', 'Chúng tôi chấp nhận: Thẻ tín dụng/ghi nợ (Visa, MasterCard), Chuyển khoản ngân hàng, Ví điện tử (MoMo, ZaloPay), Thanh toán khi nhận hàng (COD).', ARRAY['thanh toán', 'phương thức'], 'admin'),
      (4, 'Chính sách bảo hành 12 tháng', 'Tất cả sản phẩm được bảo hành 12 tháng kể từ ngày mua hàng. Bảo hành miễn phí cho các lỗi do nhà sản xuất. Không bảo hành cho lỗi do người dùng.', ARRAY['bảo hành', '12 tháng'], 'admin'),
      (5, 'Thời gian giao hàng', 'Nội thành: 1-2 ngày. Ngoại thành: 3-5 ngày. Toàn quốc: 5-7 ngày. Đơn hàng đặt trước 14h sẽ được giao trong ngày (nội thành).', ARRAY['giao hàng', 'thời gian', 'shipping'], 'admin')
      ON CONFLICT DO NOTHING
    `);

    // Seed AI rules
    await pool.query(`
      INSERT INTO ai_rules (name, description, trigger_keywords, response_template, action, priority) VALUES
      ('Phân loại khiếu nại', 'Tự động gắn tag khiếu nại', ARRAY['khiếu nại', 'tệ', 'phàn nàn', 'không hài lòng'], NULL, 'tag', 10),
      ('Gợi ý trả lời giá', 'Gợi ý câu trả lời về giá', ARRAY['giá', 'bao nhiêu', 'cost', 'price'], 'Cảm ơn bạn đã quan tâm. Sản phẩm của chúng tôi có nhiều phân khúc giá. Bạn vui lòng cho biết sản phẩm cụ thể để chúng tôi tư vấn chi tiết nhất.', 'suggest', 5),
      ('Chuyển khẩn cấp', 'Chuyển đến nhân viên khi có yêu cầu khẩn cấp', ARRAY['khẩn cấp', 'gấp', 'emergency', 'urgent'], NULL, 'escalate', 20),
      ('Auto reply ngoài giờ', 'Tự động trả lời ngoài giờ làm việc', ARRAY[], 'Cảm ơn bạn đã liên hệ. Đội ngũ CSKH của chúng tôi làm việc từ 8h-17h, Thứ 2-7. Chúng tôi sẽ phản hồi bạn vào ngày làm việc tiếp theo.', 'auto_reply', 1)
      ON CONFLICT DO NOTHING
    `);

    // Seed sample customers
    await pool.query(`
      INSERT INTO customers (facebook_id, name, email, phone, tier, tags, total_orders, total_spent) VALUES
      ('fb_001', 'Nguyễn Văn An', 'an@example.com', '0901234567', 'vip', ARRAY['frequent-buyer', 'loyal'], 15, 25000000),
      ('fb_002', 'Trần Thị Bình', 'binh@example.com', '0912345678', 'normal', ARRAY['new-customer'], 2, 1500000),
      ('fb_003', 'Lê Hoàng Cabinet', 'hoang@example.com', '0923456789', 'vip', ARRAY['enterprise', 'bulk-order'], 50, 150000000),
      ('fb_004', 'Phạm Minh Đức', 'duc@example.com', '0934567890', 'normal', ARRAY[], 5, 3000000),
      ('fb_005', 'Hoàng Thị Em', 'em@example.com', '0945678901', 'enterprise', ARRAY['enterprise', 'annual-contract'], 100, 500000000)
      ON CONFLICT DO NOTHING
    `);

    console.log('Seed data inserted successfully');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
