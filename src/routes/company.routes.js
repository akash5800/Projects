const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const pool = require('../db');

// TEST: GET /api/company/test
router.get('/test', auth, (req, res) => {
  res.json({ success: true, message: 'Company routes working', user: req.user });
});

// GET /api/company/profile
router.get('/profile', auth, async (req, res, next) => {
  try {
    const ownerId = req.user.user_id;
    const r = await pool.query('SELECT * FROM company_profile WHERE owner_id = $1', [ownerId]);
    res.json({ success: true, data: r.rows[0] || null });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
