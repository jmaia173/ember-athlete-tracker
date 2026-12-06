const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getActiveAlerts } = require('../services/alertService');

const router = express.Router();

router.use(requireAuth, requireRole('athlete'));

// GET /api/alerts  (the logged-in athlete's active alerts, most severe first)
router.get('/', async (req, res) => {
  try {
    const alerts = await getActiveAlerts(req.user.id);
    return res.json({ alerts });
  } catch (err) {
    console.error('List alerts error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
