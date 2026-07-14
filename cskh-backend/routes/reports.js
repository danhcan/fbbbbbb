const express = require('express');
const router = express.Router();

// GET /api/reports/dashboard - Dashboard KPIs
router.get('/dashboard', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const [
      totalCustomers,
      openConversations,
      resolvedToday,
      avgResponseTime,
      sentimentBreakdown,
      channelBreakdown,
      recentActivity
    ] = await Promise.all([
      db.query('SELECT COUNT(*) FROM customers'),
      db.query("SELECT COUNT(*) FROM conversations WHERE status IN ('open', 'pending')"),
      db.query("SELECT COUNT(*) FROM conversations WHERE status = 'resolved' AND updated_at::date = CURRENT_DATE"),
      db.query("SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (m.created_at - c.created_at))), 0) as avg_seconds FROM conversations c JOIN messages m ON m.conversation_id = c.id WHERE m.sender_type = 'agent' AND c.last_message_at > NOW() - INTERVAL '24 hours'"),
      db.query("SELECT sentiment, COUNT(*) as count FROM conversations WHERE sentiment IS NOT NULL GROUP BY sentiment"),
      db.query("SELECT channel, COUNT(*) as count FROM conversations WHERE last_message_at > NOW() - INTERVAL '7 days' GROUP BY channel"),
      db.query(`
        SELECT c.id, cu.name, c.channel, c.status, c.last_message_at,
               (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message
        FROM conversations c
        LEFT JOIN customers cu ON c.customer_id = cu.id
        ORDER BY c.last_message_at DESC LIMIT 10
      `)
    ]);

    res.json({
      kpis: {
        total_customers: parseInt(totalCustomers.rows[0].count),
        open_conversations: parseInt(openConversations.rows[0].count),
        resolved_today: parseInt(resolvedToday.rows[0].count),
        avg_response_time: Math.round(avgResponseTime.rows[0].avg_seconds)
      },
      sentiment: sentimentBreakdown.rows,
      channels: channelBreakdown.rows,
      recent_activity: recentActivity.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/agent-performance - Agent stats
router.get('/agent-performance', async (req, res) => {
  const db = req.app.locals.db;
  const { days = 7 } = req.query;
  try {
    const result = await db.query(
      `SELECT agent_name,
              SUM(messages_handled) as total_messages,
              ROUND(AVG(avg_response_time)) as avg_response,
              ROUND(AVG(satisfaction_score), 2) as avg_satisfaction,
              SUM(resolved_count) as total_resolved
       FROM agent_stats
       WHERE date >= CURRENT_DATE - INTERVAL '1 day' * $1
       GROUP BY agent_name
       ORDER BY total_resolved DESC`,
      [days]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/response-time - Response time over time
router.get('/response-time', async (req, res) => {
  const db = req.app.locals.db;
  const { days = 7 } = req.query;
  try {
    const result = await db.query(
      `SELECT date,
              ROUND(AVG(avg_response_time)) as avg_response,
              SUM(messages_handled) as total_messages
       FROM agent_stats
       WHERE date >= CURRENT_DATE - INTERVAL '1 day' * $1
       GROUP BY date
       ORDER BY date`,
      [days]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
