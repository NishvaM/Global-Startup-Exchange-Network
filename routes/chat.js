const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');
router.use(auth);

// Return all other members so a new conversation can be started without a prior message.
router.get('/contacts', async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT u.id, u.name, u.company_name, u.type, u.avatar, u.status,
        (SELECT m.content FROM messages m WHERE
          (m.sender_id = u.id AND m.receiver_id = ?) OR
          (m.sender_id = ? AND m.receiver_id = u.id)
          ORDER BY m.timestamp DESC, m.id DESC LIMIT 1) AS last_message,
        (SELECT m.timestamp FROM messages m WHERE
          (m.sender_id = u.id AND m.receiver_id = ?) OR
          (m.sender_id = ? AND m.receiver_id = u.id)
          ORDER BY m.timestamp DESC, m.id DESC LIMIT 1) AS last_message_at,
        (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id AND m.receiver_id = ? AND m.is_read = 0) AS unread_count
       FROM users u WHERE u.id <> ? ORDER BY last_message_at DESC, u.name ASC`,
      [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (error) { console.error('Contacts error:', error); res.status(500).json({ error: 'Could not load contacts.' }); }
});

router.get('/history/:userId', async (req, res) => {
  const otherId = Number(req.params.userId);
  if (!Number.isInteger(otherId) || otherId < 1 || otherId === Number(req.user.id)) return res.status(400).json({ error: 'Invalid conversation.' });
  try {
    const [rows] = await db.execute(
      `SELECT id, sender_id, receiver_id, content, timestamp, is_read FROM messages
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY timestamp ASC, id ASC LIMIT 500`,
      [req.user.id, otherId, otherId, req.user.id]
    );
    await db.execute('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?', [otherId, req.user.id]);
    res.json(rows);
  } catch (error) { console.error('History error:', error); res.status(500).json({ error: 'Could not load messages.' }); }
});

router.post('/read/:userId', async (req, res) => {
  const senderId = Number(req.params.userId);
  if (!Number.isInteger(senderId) || senderId < 1) return res.status(400).json({ error: 'Invalid sender.' });
  try {
    await db.execute('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?', [senderId, req.user.id]);
    res.json({ message: 'Messages marked as read.' });
  } catch (error) { console.error(error); res.status(500).json({ error: 'Could not update messages.' }); }
});
module.exports = router;
