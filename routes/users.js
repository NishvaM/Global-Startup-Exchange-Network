
const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');

router.use(auth);

const publicFields = `
  id, name, company_name, type, industry, stage,
  investment_focus, investment_range, expertise,
  experience_years, country, services_offered,
  bio, website, avatar, status, created_at
`;

router.get('/current', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ${publicFields} FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not load profile.' });
  }
});

router.get('/search', async (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;

  try {
    const result = await db.query(
      `SELECT ${publicFields}
       FROM users
       WHERE id <> $1
       AND (
         name ILIKE $2
         OR company_name ILIKE $2
         OR industry ILIKE $2
         OR country ILIKE $2
       )
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id, q]
    );

    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not search members.' });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ${publicFields}
       FROM users
       WHERE id <> $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not load members.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ${publicFields}
       FROM users
       WHERE id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Member not found.' });
    }

    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not load member.' });
  }
});

module.exports = router;
