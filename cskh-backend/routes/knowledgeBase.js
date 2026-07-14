const express = require('express');
const router = express.Router();

// GET /api/kb/categories - List categories
router.get('/categories', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query(
      `SELECT c.*, COUNT(a.id) as article_count
       FROM kb_categories c
       LEFT JOIN kb_articles a ON a.category_id = c.id AND a.status = 'published'
       GROUP BY c.id
       ORDER BY c.sort_order`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/kb/categories - Create category
router.post('/categories', async (req, res) => {
  const db = req.app.locals.db;
  const { name, description, icon } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO kb_categories (name, description, icon) VALUES ($1, $2, $3) RETURNING *',
      [name, description, icon]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/kb/articles - List articles
router.get('/articles', async (req, res) => {
  const db = req.app.locals.db;
  const { category_id, search, status = 'published' } = req.query;

  let query = `
    SELECT a.*, c.name as category_name
    FROM kb_articles a
    LEFT JOIN kb_categories c ON a.category_id = c.id
    WHERE a.status = $1
  `;
  const params = [status];

  if (category_id) {
    params.push(category_id);
    query += ` AND a.category_id = $${params.length}`;
  }
  if (search) {
    params.push(`%${search}%`);
    query += ` AND (a.title ILIKE $${params.length} OR a.content ILIKE $${params.length})`;
  }

  query += ' ORDER BY a.updated_at DESC';

  try {
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/kb/articles/:id - Get article detail
router.get('/articles/:id', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query(
      `SELECT a.*, c.name as category_name
       FROM kb_articles a
       LEFT JOIN kb_categories c ON a.category_id = c.id
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }
    // Increment view count
    await db.query('UPDATE kb_articles SET view_count = view_count + 1 WHERE id = $1', [req.params.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/kb/articles - Create article
router.post('/articles', async (req, res) => {
  const db = req.app.locals.db;
  const { category_id, title, content, tags, created_by } = req.body;
  try {
    const result = await db.query(
      `INSERT INTO kb_articles (category_id, title, content, tags, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [category_id, title, content, tags || [], created_by]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/kb/articles/:id - Update article
router.put('/articles/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { title, content, tags, status, category_id } = req.body;
  try {
    const result = await db.query(
      `UPDATE kb_articles SET
        title = COALESCE($1, title),
        content = COALESCE($2, content),
        tags = COALESCE($3, tags),
        status = COALESCE($4, status),
        category_id = COALESCE($5, category_id),
        updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [title, content, tags, status, category_id, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
