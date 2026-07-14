const express = require('express');
const router = express.Router();
const facebookService = require('../services/facebook');
const aiService = require('../services/ai');

// GET /webhook - Facebook webhook verification
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.FB_VERIFY_TOKEN) {
    console.log('Webhook verified');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// POST /webhook - Receive Facebook messages
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const body = req.body;

  // Log webhook
  const startTime = Date.now();

  if (body.object === 'page') {
    // Always respond 200 quickly
    res.status(200).send('EVENT_RECEIVED');

    for (const entry of body.entry) {
      for (const event of entry.messaging) {
        try {
          await processMessage(db, event, entry.id);
        } catch (err) {
          console.error('Error processing message:', err);
        }
      }
    }

    // Log duration
    const duration = Date.now() - startTime;
    await db.query(
      `INSERT INTO webhook_logs (method, path, status_code, body, duration_ms)
       VALUES ('POST', '/webhook', 200, $1, $2)`,
      [JSON.stringify(body), duration]
    );
  } else {
    res.sendStatus(404);
  }
});

async function processMessage(db, event, pageId) {
  const senderId = event.sender.id;
  const messageText = event.message?.text;
  const quickReply = event.quick_reply?.payload;

  if (!messageText && !quickReply) return;

  const text = messageText || quickReply;

  // Find or create customer
  let customerResult = await db.query(
    'SELECT * FROM customers WHERE facebook_id = $1',
    [senderId]
  );

  let customer;
  if (customerResult.rows.length === 0) {
    // Fetch profile from Facebook
    const profile = await facebookService.getProfile(senderId, process.env.FB_PAGE_ACCESS_TOKEN);
    customerResult = await db.query(
      `INSERT INTO customers (facebook_id, name, avatar_url)
       VALUES ($1, $2, $3) RETURNING *`,
      [senderId, profile.name || 'Unknown', profile.profile_pic]
    );
  }
  customer = customerResult.rows[0];

  // Find or create conversation
  let convResult = await db.query(
    `SELECT * FROM conversations
     WHERE customer_id = $1 AND channel = 'messenger' AND status != 'closed'
     ORDER BY last_message_at DESC LIMIT 1`,
    [customer.id]
  );

  let conversation;
  if (convResult.rows.length === 0) {
    convResult = await db.query(
      `INSERT INTO conversations (customer_id, channel, subject)
       VALUES ($1, 'messenger', $2) RETURNING *`,
      [customer.id, text.substring(0, 100)]
    );
  }
  conversation = convResult.rows[0];

  // Save customer message
  await db.query(
    `INSERT INTO messages (conversation_id, sender_type, sender_name, content)
     VALUES ($1, 'customer', $2, $3)`,
    [conversation.id, customer.name, text]
  );

  // Update conversation
  await db.query(
    `UPDATE conversations SET last_message_at = NOW(), unread_count = unread_count + 1 WHERE id = $1`,
    [conversation.id]
  );

  // AI Analysis
  const analysis = await aiService.analyzeMessage(text);

  // Update sentiment and category
  await db.query(
    `UPDATE conversations SET sentiment = $1, category = $2 WHERE id = $3`,
    [analysis.sentiment, analysis.category, conversation.id]
  );

  // Auto-reply if enabled and confidence is high
  if (analysis.confidence > 0.8 && analysis.auto_reply) {
    await db.query(
      `INSERT INTO messages (conversation_id, sender_type, sender_name, content)
       VALUES ($1, 'ai', 'AI Bot', $2)`,
      [conversation.id, analysis.auto_reply]
    );

    // Send to Facebook
    await facebookService.sendMessage(senderId, analysis.auto_reply, process.env.FB_PAGE_ACCESS_TOKEN);
  }
}

// GET /webhook/logs - Get webhook logs
router.get('/logs', async (req, res) => {
  const db = req.app.locals.db;
  const { limit = 50 } = req.query;
  try {
    const result = await db.query(
      'SELECT * FROM webhook_logs ORDER BY created_at DESC LIMIT $1',
      [limit]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
