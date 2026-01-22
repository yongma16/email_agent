const express = require('express');
const router = express.Router();

// Example API route
router.get('/test', (req, res) => {
    res.json({
        message: 'API is working',
        data: {
            timestamp: new Date().toISOString()
        }
    });
});

// Email related routes can be added here
// router.post('/email/send', ...);
// router.get('/email/list', ...);

module.exports = router;
