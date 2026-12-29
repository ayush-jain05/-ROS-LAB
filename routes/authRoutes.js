const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController')

router.post("/register", authController.register)
router.post("/login", authController.login)

router.get("/VerifyOtp", (req, res) => {
    if (!req.session.registrationData) {
        req.flash("Unauthorised", "Please register first.");
        return res.redirect("/users/Register");
    }
    res.render("authVerifyOtp");
})

router.post("/verify-otp", authController.verifyOtp)

// Forgot Password routes
router.get("/forgot-password", (req, res) => {
    res.render("authForgotPassword");
})

router.post("/forgot-password", authController.forgotPassword)
router.post("/forgot-password/verify-otp", authController.forgotPasswordVerifyOtp)
router.post("/forgot-password/reset", authController.resetPassword)

module.exports = router