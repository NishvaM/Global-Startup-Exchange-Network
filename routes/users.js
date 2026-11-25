const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');
router.use(auth);
const publicFields = 'id, name, company_name, type, industry, stage, investment_focus, investment_range, expertise, experience_years, country, services_offered, bio, website, avatar, status, created_at';
router.get('/current', async (req, res) => {
  try { const [rows] = await db.execute(`SELECT ${publicFields} FROM users WHERE id = ?`, [req.user.id]); if (!rows.length) return res.status(404).json({ error: 'User not found.' }); res.json(rows[0]); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Could not load profile.' }); }
});
router.get('/search', async (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  try { const [rows] = await db.execute(`SELECT ${publicFields} FROM users WHERE id <> ? AND (name LIKE ? OR company_name LIKE ? OR industry LIKE ? OR country LIKE ?) ORDER BY created_at DESC LIMIT 100`, [req.user.id, q, q, q, q]); res.json(rows); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Could not search members.' }); }
});
router.get('/', async (req, res) => {
  try { const [rows] = await db.execute(`SELECT ${publicFields} FROM users WHERE id <> ? ORDER BY created_at DESC LIMIT 100`, [req.user.id]); res.json(rows); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Could not load members.' }); }
});
router.get('/:id', async (req, res) => {
  try { const [rows] = await db.execute(`SELECT ${publicFields} FROM users WHERE id = ?`, [req.params.id]); if (!rows.length) return res.status(404).json({ error: 'Member not found.' }); res.json(rows[0]); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Could not load member.' }); }
});
module.exports = router;
