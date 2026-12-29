// // routes/labRoutes.js
// const express = require('express');
// const router = express.Router();
// const labController = require('../controllers/labController');
// const isLoggedIn = require('../middlewares/isLoggedin');

// // Routes for the virtual lab
// router.get('/', isLoggedIn, labController.getLabDashboard);
// router.get('/position', isLoggedIn, labController.getRobotPosition);
// router.get('/joystick', isLoggedIn, labController.getRobotJoystick);

// module.exports = router;

// routes/labRoutes.js
const express = require('express');
const router = express.Router();
const labController = require('../controllers/labController');
const isLoggedIn = require('../middlewares/isLoggedin');

// View routes
router.get('/', isLoggedIn, labController.getLabDashboard);
router.get('/position', isLoggedIn, labController.getRobotPosition);
router.get('/joystick', isLoggedIn, labController.getRobotJoystick);

// Lock, Quota & Auto-Logout routes
router.post('/heartbeat', isLoggedIn, labController.postHeartbeat);
router.post('/release', isLoggedIn, labController.postReleaseJoystick);
router.get('/expire-logout', isLoggedIn, labController.getExpireLogout);

module.exports = router;