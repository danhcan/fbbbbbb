const express = require('express');
const router = express.Router();
const aiService = require('../services/ai');

// GET /api/ai/rules - List AI rules
router.get('/rules', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query('SELECT * FROM ai_rules ORDER BY priority DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ai/rules - Create AI rule
router.post('/rules', async (req, res) => {
  const db = req.app.locals.db;
  const { name, description, trigger_keywords, response_template, action, priority } = req.body;
  try {
    const result = await db.query(
      `INSERT INTO ai_rules (name, description, trigger_keywords, response_template, action, priority)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name, description, trigger_keywords, response_template, action, priority || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/ai/rules/:id - Update AI rule
router.put('/rules/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { name, description, trigger_keywords, response_template, action, priority, enabled } = req.body;
  try {
    const result = await db.query(
      `UPDATE ai_rules SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        trigger_keywords = COALESCE($3, trigger_keywords),
        response_template = COALESCE($4, response_template),
        action = COALESCE($5, action),
        priority = COALESCE($6, priority),
        enabled = COALESCE($7, enabled)
       WHERE id = $8 RETURNING *`,
      [name, description, trigger_keywords, response_template, action, priority, enabled, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rule not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ai/analyze - Analyze a message (sentiment, category, suggestion)
router.post('/analyze', async (req, res) => {
  const { message, conversation_history } = req.body;
  try {
    const analysis = await aiService.analyzeMessage(message, conversation_history);
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ai/suggest - Get reply suggestions
router.post('/suggest', async (req, res) => {
  const db = req.app.locals.db;
  const { conversation_id } = req.body;
  try {
    // Get recent messages
    const msgResult = await db.query(
      `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [conversation_id]
    );
    const messages = msgResult.rows.reverse();

    // Get matching KB articles
    const lastMsg = messages[messages.length - 1]?.content || '';
    const kbResult = await db.query(
      `SELECT title, content FROM kb_articles
       WHERE status = 'published' AND (content ILIKE $1 OR title ILIKE $1)
       LIMIT 3`,
      [`%${lastMsg.substring(0, 50)}%`]
    );

    const suggestions = await aiService.getSuggestions(messages, kbResult.rows);
    res.json(suggestions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ai/quick-reply - Auto-generate quick replies
router.post('/quick-reply', async (req, res) => {
  const { message } = req.body;
  try {
    const replies = await aiService.getQuickReplies(message);
    res.json(replies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
