const express = require('express');
const router = express.Router();

// GET /api/conversations - List conversations with filters
router.get('/', async (req, res) => {
  const db = req.app.locals.db;
  const { status, channel, assigned_to, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT c.*, cu.name as customer_name, cu.avatar_url, cu.tier,
           cu.facebook_id as customer_fb_id,
           (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
           (SELECT sender_type FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_sender
    FROM conversations c
    LEFT JOIN customers cu ON c.customer_id = cu.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    params.push(status);
    query += ` AND c.status = $${params.length}`;
  }
  if (channel) {
    params.push(channel);
    query += ` AND c.channel = $${params.length}`;
  }
  if (assigned_to) {
    params.push(assigned_to);
    query += ` AND c.assigned_to = $${params.length}`;
  }

  query += ' ORDER BY c.last_message_at DESC';
  params.push(limit, offset);
  query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

  try {
    const result = await db.query(query, params);
    const countResult = await db.query('SELECT COUNT(*) FROM conversations');
    res.json({
      conversations: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/conversations/:id - Conversation detail
router.get('/:id', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query(`
      SELECT c.*, cu.name as customer_name, cu.avatar_url, cu.tier, cu.facebook_id
      FROM conversations c
      LEFT JOIN customers cu ON c.customer_id = cu.id
      WHERE c.id = $1
    `, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/conversations - Create conversation
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const { customer_id, fanpage_id, channel, subject } = req.body;

  try {
    const result = await db.query(
      `INSERT INTO conversations (customer_id, fanpage_id, channel, subject)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [customer_id, fanpage_id, channel, subject]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/conversations/:id - Update conversation (assign, change status, etc.)
router.put('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { status, priority, assigned_to, sentiment, category } = req.body;

  try {
    const result = await db.query(
      `UPDATE conversations SET
        status = COALESCE($1, status),
        priority = COALESCE($2, priority),
        assigned_to = COALESCE($3, assigned_to),
        sentiment = COALESCE($4, sentiment),
        category = COALESCE($5, category),
        updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [status, priority, assigned_to, sentiment, category, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
