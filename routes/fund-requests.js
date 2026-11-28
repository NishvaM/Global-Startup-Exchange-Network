
const router = require('express').Router();
const db = require('../config/database');
const auth = require('../middleware/auth');

router.use(auth);

// Submit funding request
router.post('/', async (req, res) => {
  if (req.user.userType !== 'startup') {
    return res.status(403).json({
      error: 'Only startup accounts can submit funding requests.'
    });
  }

  const amount = Number(req.body.amount);
  const purpose = String(req.body.purpose || '').trim();

  if (!Number.isFinite(amount) || amount <= 0 || !purpose) {
    return res.status(400).json({
      error: 'Enter a valid amount and purpose.'
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO fund_requests (
        startup_id,
        amount,
        purpose,
        timeline,
        equity,
        business_plan_url,
        financial_projections_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id`,
      [
        req.user.id,
        amount,
        purpose,
        req.body.timeline || null,
        req.body.equity || null,
        req.body.businessPlanUrl || null,
        req.body.financialProjectionsUrl || null
      ]
    );

    res.status(201).json({
      id: result.rows[0].id,
      message: 'Funding request submitted.'
    });

  } catch (error) {
    console.error('Funding submission error:', error);
    res.status(500).json({
      error: 'Could not submit the funding request.'
    });
  }
});

// Funding history
router.get('/history', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT *
       FROM fund_requests
       WHERE startup_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Could not load funding history.'
    });
  }
});

// Individual funding request
router.get('/:id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT *
       FROM fund_requests
       WHERE id = $1 AND startup_id = $2`,
      [req.params.id, req.user.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: 'Request not found.'
      });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Could not load request.'
    });
  }
});

// Cancel pending request
router.post('/:id/cancel', async (req, res) => {
  try {
    const result = await db.query(
      `UPDATE fund_requests
       SET status = 'cancelled'
       WHERE id = $1
         AND startup_id = $2
         AND status = 'pending'`,
      [req.params.id, req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Pending request not found.'
      });
    }

    res.json({
      message: 'Request cancelled.'
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Could not cancel request.'
    });
  }
});

module.exports = router;
