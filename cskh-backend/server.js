require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Auto-migration on startup
async function autoMigrate() {
  try {
    const schema = fs.readFileSync(path.join(__dirname, 'db/schema.sql'), 'utf8');
    await pool.query(schema);
    // Add event_type column if missing
    await pool.query(`ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS event_type VARCHAR(100)`);
    // Sync FB_PAGE_ACCESS_TOKEN env to all active fanpages
    if (process.env.FB_PAGE_ACCESS_TOKEN) {
      await pool.query(
        `UPDATE fanpages SET access_token = $1, updated_at = NOW() WHERE status = 'active'`,
        [process.env.FB_PAGE_ACCESS_TOKEN]
      );
      console.log('Synced FB_PAGE_ACCESS_TOKEN to all active fanpages');
    }
    console.log('Auto-migration completed');
  } catch (err) {
    console.error('Auto-migration error:', err.message);
  }
}
autoMigrate();

// Middleware
app.use(helmet());
app.use(morgan('combined'));
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});
app.use('/api/', limiter);

// Make pool available to routes
app.locals.db = pool;

// Routes
app.use('/api/customers', require('./routes/customers'));
app.use('/api/conversations', require('./routes/conversations'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/fanpages', require('./routes/fanpages'));
app.use('/api/kb', require('./routes/knowledgeBase'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/reports', require('./routes/reports'));
app.use('/webhook', require('./routes/webhook'));

// Health check
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT NOW()');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Seed endpoint (one-time use)
app.get('/seed', async (req, res) => {
  try {
    // Seed customers
    await pool.query(`
      INSERT INTO customers (facebook_id, name, email, phone, tier, tags, total_orders, total_spent) VALUES
      ('fb_001', 'Lê Thị Mai', 'mai@example.com', '0912345678', 'vip', ARRAY['VIP', 'Thường xuyên'], 12, 18500000),
      ('fb_002', 'Phạm Đức Hùng', 'hung@example.com', '0923456789', 'normal', ARRAY['Hài lòng'], 5, 4500000),
      ('fb_003', 'Hoàng Minh Tuấn', 'tuan@example.com', '0934567890', 'normal', ARRAY['Mới'], 3, 2100000),
      ('fb_004', 'Nguyễn Thanh Hà', 'ha@example.com', '0945678901', 'vip', ARRAY['VIP', 'Hay khiếu nại'], 18, 42000000),
      ('fb_005', 'Vũ Thị Lan', 'lan@example.com', '0956789012', 'normal', ARRAY['Mới'], 1, 890000),
      ('fb_006', 'Trần Văn Nam', 'nam@example.com', '0967890123', 'vip', ARRAY['VIP', 'Doanh nghiệp'], 25, 95000000),
      ('fb_007', 'Đỗ Thị Hương', 'huong@example.com', '0978901234', 'normal', ARRAY['Thường'], 8, 7200000)
      ON CONFLICT (facebook_id) DO NOTHING
    `);

    // Seed fanpages
    await pool.query(`
      INSERT INTO fanpages (facebook_page_id, name, access_token, status, messages_7d, responses_7d, avg_response_time) VALUES
      ('fp_001', 'TechStore Official', 'EAAQmv0g3ZCpsBAPZA_fake_token', 'active', 523, 481, 192),
      ('fp_002', 'SalePro Vietnam', 'EAAQmv0g3ZCpsBAPZA_fake_token2', 'active', 324, 298, 245)
      ON CONFLICT (facebook_page_id) DO NOTHING
    `);

    // Seed conversations
    await pool.query(`
      INSERT INTO conversations (customer_id, fanpage_id, channel, status, priority, assigned_to, sentiment, category, subject, unread_count) VALUES
      (1, 1, 'messenger', 'open', 'normal', 'Nguyễn Quỳnh', 'neutral', 'Vận chuyển', 'Hỏi về đơn hàng #3821', 1),
      (2, 1, 'zalo', 'closed', 'low', NULL, 'positive', 'Feedback', 'Cảm ơn hỗ trợ', 0),
      (3, 1, 'web', 'pending', 'normal', NULL, 'neutral', 'Bảo hành', 'Hỏi chính sách bảo hành', 1),
      (4, 1, 'messenger', 'open', 'high', 'Trần Minh B', 'negative', 'Đổi trả', 'Đổi trả sản phẩm lỗi', 2),
      (5, 2, 'ai', 'open', 'low', 'AI Bot', 'positive', 'Vận chuyển', 'Bot trả lời tự động', 0),
      (6, 1, 'messenger', 'pending', 'urgent', 'Nguyễn Quỳnh', 'negative', 'Thanh toán', 'Vấn đề thanh toán', 1),
      (7, 2, 'zalo', 'closed', 'low', NULL, 'positive', 'Hóa đơn', 'Yêu cầu gửi lại hóa đơn', 0)
      ON CONFLICT DO NOTHING
    `);

    // Seed messages for conversation 1
    await pool.query(`
      INSERT INTO messages (conversation_id, sender_type, sender_name, content, created_at) VALUES
      (1, 'customer', 'Lê Thị Mai', 'Chào bạn, tôi muốn hỏi về đơn hàng #3821 của tôi. Đã 5 ngày rồi mà chưa nhận được hàng.', NOW() - INTERVAL '10 minutes'),
      (1, 'ai', 'AI Assistant', 'Chào chị Mai, em đã kiểm tra đơn hàng #3821. Đơn hàng đang trên đường vận chuyển và dự kiến giao trong 1-2 ngày tới. Chị có thể theo dõi qua mã vận đơn: VNP-3821-TK.', NOW() - INTERVAL '9 minutes'),
      (1, 'customer', 'Lê Thị Mai', 'Nhưng tôi cần gấp lắm, có cách nào giao nhanh hơn không?', NOW() - INTERVAL '7 minutes'),
      (1, 'agent', 'Nguyễn Quỳnh', 'Chị Mai thân mến, em là Quỳnh từ bộ phận CSKH. Em đã liên hệ với đơn vị vận chuyển để ưu tiên giao đơn hàng của chị trong ngày mai. Em sẽ cập nhật lại cho chị nhé!', NOW() - INTERVAL '5 minutes'),
      (1, 'customer', 'Lê Thị Mai', 'Vâng, cảm ơn bạn nhiều!', NOW() - INTERVAL '3 minutes')
      ON CONFLICT DO NOTHING
    `);

    // Seed messages for conversation 4
    await pool.query(`
      INSERT INTO messages (conversation_id, sender_type, sender_name, content, created_at) VALUES
      (4, 'customer', 'Nguyễn Thanh Hà', 'Tôi muốn đổi trả sản phẩm, đơn hàng #3790 bị lỗi màn hình', NOW() - INTERVAL '25 minutes'),
      (4, 'ai', 'AI Assistant', 'Phân loại: Đổi trả - Lỗi sản phẩm. Ưu tiên: Cao.', NOW() - INTERVAL '24 minutes'),
      (4, 'customer', 'Nguyễn Thanh Hà', 'Sản phẩm mới mua có bảo hành nhưng bị lỗi pixels, tôi muốn đổi cái mới', NOW() - INTERVAL '20 minutes')
      ON CONFLICT DO NOTHING
    `);

    // Seed webhook logs
    await pool.query(`
      INSERT INTO webhook_logs (method, path, status_code, event_type, created_at) VALUES
      ('POST', '/webhook', 200, 'message_received', NOW() - INTERVAL '5 minutes'),
      ('POST', '/webhook', 200, 'message_delivered', NOW() - INTERVAL '6 minutes'),
      ('GET', '/webhook', 200, 'verification', NOW() - INTERVAL '10 minutes'),
      ('POST', '/webhook', 200, 'messaging_postback', NOW() - INTERVAL '15 minutes'),
      ('POST', '/webhook', 200, 'message_received', NOW() - INTERVAL '20 minutes')
      ON CONFLICT DO NOTHING
    `);

    res.json({ success: true, message: 'Seed data inserted successfully' });
  } catch (err) {
    console.error('Seed error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Admin: update fanpage token (POST /admin/fanpage-token)
app.post('/admin/fanpage-token', async (req, res) => {
  const { page_id, token } = req.body;
  if (!page_id || !token) return res.status(400).json({ error: 'page_id and token required' });
  try {
    await pool.query(
      `UPDATE fanpages SET access_token = $1, updated_at = NOW() WHERE facebook_page_id = $2`,
      [token, page_id]
    );
    // Also set env var for webhook auto-reply
    process.env.FB_PAGE_ACCESS_TOKEN = token;
    res.json({ success: true, page_id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: set page access token (GET or POST)
app.all('/admin/set-token', async (req, res) => {
  const token = req.query.token || req.body?.token;
  if (!token) return res.status(400).json({ error: 'token required' });
  process.env.FB_PAGE_ACCESS_TOKEN = token;
  try {
    await pool.query(`UPDATE fanpages SET access_token = $1, updated_at = NOW() WHERE status = 'active'`, [token]);
  } catch (_) {}
  res.json({ success: true, message: 'Token set for all active fanpages' });
});

// Admin: list current env config (GET /admin/config)
app.get('/admin/config', (req, res) => {
  res.json({
    fb_verify_token: process.env.FB_VERIFY_TOKEN || 'not set',
    fb_app_id: process.env.FB_APP_ID || 'not set',
    fb_page_token_set: !!process.env.FB_PAGE_ACCESS_TOKEN,
    fb_page_token_preview: process.env.FB_PAGE_ACCESS_TOKEN
      ? process.env.FB_PAGE_ACCESS_TOKEN.substring(0, 20) + '...'
      : 'not set'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`CSKH Backend running on port ${PORT}`);
});

module.exports = app;
