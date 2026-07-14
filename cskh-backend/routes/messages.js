const express = require('express');
const router = express.Router();

// GET /api/messages/:conversationId - Get messages for a conversation
router.get('/:conversationId', async (req, res) => {
  const db = req.app.locals.db;
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  try {
    const result = await db.query(
      `SELECT * FROM messages
       WHERE conversation_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.params.conversationId, limit, offset]
    );
    res.json(result.rows.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/messages - Send a message
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const { conversation_id, sender_type, sender_name, content, message_type } = req.body;

  try {
    // Insert message
    const msgResult = await db.query(
      `INSERT INTO messages (conversation_id, sender_type, sender_name, content, message_type)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [conversation_id, sender_type, sender_name, content, message_type || 'text']
    );

    // Update conversation last_message_at
    await db.query(
      'UPDATE conversations SET last_message_at = NOW(), updated_at = NOW() WHERE id = $1',
      [conversation_id]
    );

    // If agent reply via Messenger, send to Facebook
    if (sender_type === 'agent') {
      const convResult = await db.query(
        `SELECT c.*, cu.facebook_id, fp.access_token as page_token
         FROM conversations c
         LEFT JOIN customers cu ON c.customer_id = cu.id
         LEFT JOIN fanpages fp ON c.fanpage_id = fp.id
         WHERE c.id = $1`,
        [conversation_id]
      );

      if (convResult.rows[0]?.facebook_id && convResult.rows[0]?.page_token) {
        const fbService = require('../services/facebook');
        await fbService.sendMessage(
          convResult.rows[0].facebook_id,
          content,
          convResult.rows[0].page_token
        );
      }
    }

    res.status(201).json(msgResult.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
