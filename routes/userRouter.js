const express = require('express');
const router = express.Router();
const isLoggedin = require('../middlewares/isLoggedin');
const upload = require('../middlewares/upload');
const userController = require('../controllers/userController');
const multer = require('multer');

router.get("/Register", (req, res) => {
    res.render("authRegister");
});

router.get("/Login", (req, res) => {
    res.render("authLogin");
});

// UPDATE: Route to the new controller function
router.get("/account", isLoggedin, userController.getProfile);

// ─── Profile picture: serve image binary from DB ──────────────────────────────
router.get("/account/profile-picture/:id", userController.serveProfilePicture);

// ─── Profile picture: upload ──────────────────────────────────────────────────
router.post(
    "/account/update-picture",
    isLoggedin,
    (req, res, next) => {
        // Intercept multer errors before Express handles them
        upload.single('profilePicture')(req, res, (err) => {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    req.flash('error', 'Image is too large. Maximum allowed size is 500 KB.');
                } else {
                    req.flash('error', `Upload error: ${err.message}`);
                }
                return res.redirect('/users/account');
            } else if (err) {
                // fileFilter rejection or any other error
                req.flash('error', err.message);
                return res.redirect('/users/account');
            }
            next();
        });
    },
    userController.updateProfilePicture
);

// ─── Change password ──────────────────────────────────────────────────────────
router.post("/account/change-password", isLoggedin, userController.changePassword);

// ─── Remove profile picture ───────────────────────────────────────────────────
router.post("/account/remove-picture", isLoggedin, userController.removeProfilePicture);

router.get("/logout", (req, res) => {
    res.clearCookie("authtoken");
    res.redirect("/");
});

module.exports = router;