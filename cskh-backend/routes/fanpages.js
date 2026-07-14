const express = require('express');
const router = express.Router();

// GET /api/fanpages - List fanpages
router.get('/', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query('SELECT * FROM fanpages ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/fanpages - Add a fanpage
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const { facebook_page_id, name, access_token } = req.body;

  try {
    const result = await db.query(
      `INSERT INTO fanpages (facebook_page_id, name, access_token)
       VALUES ($1, $2, $3) RETURNING *`,
      [facebook_page_id, name, access_token]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/fanpages/:id - Update fanpage
router.put('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { name, status, access_token } = req.body;

  try {
    const result = await db.query(
      `UPDATE fanpages SET
        name = COALESCE($1, name),
        status = COALESCE($2, status),
        access_token = COALESCE($3, access_token),
        updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name, status, access_token, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Fanpage not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/fanpages/:id - Remove fanpage
router.delete('/:id', async (req, res) => {
  const db = req.app.locals.db;
  try {
    await db.query('DELETE FROM fanpages WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
