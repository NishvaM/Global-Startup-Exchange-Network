const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');
router.use(auth);
router.post('/', async (req, res) => {
  if (req.user.userType !== 'startup') return res.status(403).json({ error: 'Only startup accounts can submit funding requests.' });
  const amount = Number(req.body.amount);
  const purpose = String(req.body.purpose || '').trim();
  if (!Number.isFinite(amount) || amount <= 0 || !purpose) return res.status(400).json({ error: 'Enter a valid amount and purpose.' });
  try {
    const [result] = await db.execute('INSERT INTO fund_requests (startup_id, amount, purpose, timeline, equity, business_plan_url, financial_projections_url) VALUES (?, ?, ?, ?, ?, ?, ?)', [req.user.id, amount, purpose, req.body.timeline || null, req.body.equity || null, req.body.businessPlanUrl || null, req.body.financialProjectionsUrl || null]);
    res.status(201).json({ id: result.insertId, message: 'Funding request submitted.' });
  } catch (error) { console.error(error); res.status(500).json({ error: 'Could not submit the funding request.' }); }
});
router.get('/history', async (req, res) => {
  try { const [rows] = await db.execute('SELECT * FROM fund_requests WHERE startup_id = ? ORDER BY created_at DESC', [req.user.id]); res.json(rows); }
  catch (error) { console.error(error); res.status(500).json({ error: 'Could not load funding history.' }); }
});
router.get('/:id', async (req, res) => {
  try { const [rows] = await db.execute('SELECT * FROM fund_requests WHERE id = ? AND startup_id = ?', [req.params.id, req.user.id]); if (!rows.length) return res.status(404).json({ error: 'Request not found.' }); res.json(rows[0]); }
  catch (error) { console.error(error); res.status(500).json({ error: 'Could not load request.' }); }
});
router.post('/:id/cancel', async (req, res) => {
  try { const [result] = await db.execute("UPDATE fund_requests SET status = 'cancelled' WHERE id = ? AND startup_id = ? AND status = 'pending'", [req.params.id, req.user.id]); if (!result.affectedRows) return res.status(404).json({ error: 'Pending request not found.' }); res.json({ message: 'Request cancelled.' }); }
  catch (error) { console.error(error); res.status(500).json({ error: 'Could not cancel request.' }); }
});
module.exports = router;
