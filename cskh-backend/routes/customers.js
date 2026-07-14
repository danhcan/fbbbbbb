const express = require('express');
const router = express.Router();

// GET /api/customers - List all customers
router.get('/', async (req, res) => {
  const db = req.app.locals.db;
  const { search, tier, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM customers WHERE 1=1';
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    query += ` AND (name ILIKE $${params.length} OR email ILIKE $${params.length} OR phone ILIKE $${params.length})`;
  }
  if (tier) {
    params.push(tier);
    query += ` AND tier = $${params.length}`;
  }

  query += ' ORDER BY last_contact_at DESC NULLS LAST';
  params.push(limit, offset);
  query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

  try {
    const result = await db.query(query, params);
    const countResult = await db.query('SELECT COUNT(*) FROM customers');
    res.json({
      customers: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customers/:id - Get customer detail
router.get('/:id', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query('SELECT * FROM customers WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/customers - Create customer
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const { facebook_id, name, email, phone, tier, tags, notes } = req.body;

  try {
    const result = await db.query(
      `INSERT INTO customers (facebook_id, name, email, phone, tier, tags, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [facebook_id, name, email, phone, tier || 'normal', tags || [], notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/customers/:id - Update customer
router.put('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { name, email, phone, tier, tags, notes } = req.body;

  try {
    const result = await db.query(
      `UPDATE customers SET name=COALESCE($1,name), email=COALESCE($2,email),
       phone=COALESCE($3,phone), tier=COALESCE($4,tier), tags=COALESCE($5,tags),
       notes=COALESCE($6,notes), updated_at=NOW() WHERE id=$7 RETURNING *`,
      [name, email, phone, tier, tags, notes, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customers/:id/conversations - Customer's conversations
router.get('/:id/conversations', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query(
      `SELECT c.*, m.content as last_message
       FROM conversations c
       LEFT JOIN messages m ON m.conversation_id = c.id
       WHERE c.customer_id = $1
       ORDER BY c.last_message_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
