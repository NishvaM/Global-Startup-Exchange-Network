
const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');

router.use(auth);

// Return all other members for starting conversations.
router.get('/contacts', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
        u.id,
        u.name,
        u.company_name,
        u.type,
        u.avatar,
        u.status,

        (SELECT m.content
         FROM messages m
         WHERE
           (m.sender_id = u.id AND m.receiver_id = $1)
           OR
           (m.sender_id = $1 AND m.receiver_id = u.id)
         ORDER BY m.timestamp DESC, m.id DESC
         LIMIT 1) AS last_message,

        (SELECT m.timestamp
         FROM messages m
         WHERE
           (m.sender_id = u.id AND m.receiver_id = $1)
           OR
           (m.sender_id = $1 AND m.receiver_id = u.id)
         ORDER BY m.timestamp DESC, m.id DESC
         LIMIT 1) AS last_message_at,

        (SELECT COUNT(*)::int
         FROM messages m
         WHERE m.sender_id = u.id
           AND m.receiver_id = $1
           AND m.is_read = FALSE) AS unread_count

       FROM users u
       WHERE u.id <> $1
       ORDER BY last_message_at DESC NULLS LAST, u.name ASC`,
      [req.user.id]
    );

    res.json(result.rows);

  } catch (error) {
    console.error('Contacts error:', error);
    res.status(500).json({
      error: 'Could not load contacts.'
    });
  }
});

// Conversation history
router.get('/history/:userId', async (req, res) => {
  const otherId = Number(req.params.userId);

  if (
    !Number.isInteger(otherId) ||
    otherId < 1 ||
    otherId === Number(req.user.id)
  ) {
    return res.status(400).json({
      error: 'Invalid conversation.'
    });
  }

  try {
    const result = await db.query(
      `SELECT id, sender_id, receiver_id, content,
              timestamp, is_read
       FROM messages
       WHERE
         (sender_id = $1 AND receiver_id = $2)
         OR
         (sender_id = $2 AND receiver_id = $1)
       ORDER BY timestamp ASC, id ASC
       LIMIT 500`,
      [req.user.id, otherId]
    );

    await db.query(
      `UPDATE messages
       SET is_read = TRUE
       WHERE sender_id = $1 AND receiver_id = $2`,
      [otherId, req.user.id]
    );

    res.json(result.rows);

  } catch (error) {
    console.error('History error:', error);
    res.status(500).json({
      error: 'Could not load messages.'
    });
  }
});

// Mark messages as read
router.post('/read/:userId', async (req, res) => {
  const senderId = Number(req.params.userId);

  if (!Number.isInteger(senderId) || senderId < 1) {
    return res.status(400).json({
      error: 'Invalid sender.'
    });
  }

  try {
    await db.query(
      `UPDATE messages
       SET is_read = TRUE
       WHERE sender_id = $1 AND receiver_id = $2`,
      [senderId, req.user.id]
    );

    res.json({
      message: 'Messages marked as read.'
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Could not update messages.'
    });
  }
});

module.exports = router;
