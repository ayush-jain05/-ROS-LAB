const userModel = require('../models/user-model');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const config = require('../config/config');
const jwt = require('jsonwebtoken');
const { generateOtp, getOTPHtml, getPasswordResetOTPHtml } = require('../utils/otp-generator');
const otpModel = require('../models/otp-model');
const emailService = require('../services/emailService');

// In-memory store for reset tokens (maps token -> email, with expiry)
const resetTokens = new Map();

async function register(req, res) {
    try {
        let { firstname, lastname, email, password } = req.body;

        if (!firstname || !lastname || !email || !password) {
            req.flash("Unauthorised", "All fields are required");
            return res.redirect("/users/Register");
        }

        let user = await userModel.findOne({ email: email });

        if (user) {
            req.flash("Unauthorised", "User already exists with this email id");
            return res.redirect("/users/Register");
        }

        const otp = generateOtp();
        const html = getOTPHtml(otp);
        const salt = await bcrypt.genSalt(10);
        const otpHash = await bcrypt.hash(otp, salt);


        await otpModel.findOneAndUpdate(
            { email: email },
            { otpHash: otpHash, createdAt: Date.now() },
            { upsert: true, new: true }
        );

        console.log("DEV OTP:", otp);

        req.session.registrationData = { firstname, lastname, email, password };

        req.flash("Success", "OTP sent to your email. Please verify.");
        res.redirect("/users/auth/VerifyOtp");
    } catch (err) {
        console.error(err);
        return res.status(500).send("Server error");
    }
}

async function verifyOtp(req, res) {
    try {
        const { otp } = req.body;
        const registrationData = req.session.registrationData;

        if (!registrationData) {
            req.flash("Unauthorised", "Session expired. Please register again.");
            return res.redirect("/users/Register");
        }

        if (!otp) {
            req.flash("Unauthorised", "Please enter the OTP.");
            return res.redirect("/users/auth/VerifyOtp");
        }

        const otpRecord = await otpModel.findOne({ email: registrationData.email });

        if (!otpRecord) {
            req.flash("Unauthorised", "OTP expired or invalid. Please register again.");
            return res.redirect("/users/Register");
        }

        const isMatch = await bcrypt.compare(otp, otpRecord.otpHash);

        if (!isMatch) {
            req.flash("Unauthorised", "Invalid OTP.");
            return res.redirect("/users/auth/VerifyOtp");
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(registrationData.password, salt);

        const newUser = await userModel.create({
            firstname: registrationData.firstname,
            lastname: registrationData.lastname,
            email: registrationData.email,
            password: hash
        });


        await otpModel.deleteOne({ email: registrationData.email });
        delete req.session.registrationData;

        let token = jwt.sign({ id: newUser._id, email: newUser.email },
            config.JWT_KEY,
            { expiresIn: '30d' }
        );

        res.cookie("authtoken", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 30 * 24 * 60 * 60 * 1000
        });

        req.flash("Success", `Welcome ${newUser.firstname}! Registration complete.`);
        res.redirect("/");

    } catch (err) {
        console.error(err);
        return res.status(500).send("Server error");
    }
}

async function login(req, res) {
    try {
        let { email, password } = req.body

        if (!email || !password) {
            req.flash("Unauthorised", "Email and password are required.");
            return res.redirect("/users/Login");
        }

        let user = await userModel.findOne({ email: email });

        if (!user) {
            req.flash("Unauthorised", "User doesn't exists");
            return res.redirect("/users/Login");
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (isMatch) {
            let token = jwt.sign({ id: user._id, email: user.email },
                config.JWT_KEY,
                { expiresIn: '30d' }
            );

            res.cookie("authtoken", token, {
                httpOnly: true,                                // Block JS access
                secure: process.env.NODE_ENV === 'production', // Enforce HTTPS in prod
                sameSite: 'strict',                            // Block cross-site requests
                maxAge: 30 * 24 * 60 * 60 * 1000               // 30 days lifetime
            });

            req.flash("Success", `Welcome ${user.firstname}`);
            res.redirect("/")
        }

        else {
            req.flash("Unauthorised", "Email or password is Incorrect.");
            return res.redirect("/users/Login");
        }
    }

    catch (err) {
        console.error(err);
        return res.status(500).send("Server error");
    }
}

async function forgotPassword(req, res) {
    try {
        const { email } = req.body;

        if (!email) {
            return res.json({ success: false, message: 'Email is required.' });
        }

        const user = await userModel.findOne({ email: email });
        if (!user) {
            return res.json({ success: false, message: 'No account found with this email.' });
        }

        const otp = generateOtp();
        const html = getPasswordResetOTPHtml(otp);
        const salt = await bcrypt.genSalt(10);
        const otpHash = await bcrypt.hash(otp, salt);

        await otpModel.findOneAndUpdate(
            { email: email },
            { otpHash: otpHash, createdAt: Date.now() },
            { upsert: true, new: true }
        );

        await emailService.sendEmail(email, "Reset Your Password", `Your OTP is ${otp}`, html);

        return res.json({ success: true, message: 'OTP sent to your email.' });
    } catch (err) {
        console.error('forgotPassword error:', err);
        return res.json({ success: false, message: 'Something went wrong. Please try again.' });
    }
}

async function forgotPasswordVerifyOtp(req, res) {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.json({ success: false, message: 'Email and OTP are required.' });
        }

        const otpRecord = await otpModel.findOne({ email: email });

        if (!otpRecord) {
            return res.json({ success: false, message: 'OTP expired. Please request a new one.' });
        }

        const isMatch = await bcrypt.compare(otp, otpRecord.otpHash);

        if (!isMatch) {
            return res.json({ success: false, message: 'Invalid OTP.' });
        }

        // OTP is valid — delete it so it can't be reused
        await otpModel.deleteOne({ email: email });

        // Generate a short-lived reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        resetTokens.set(resetToken, { email: email, expiresAt: Date.now() + 10 * 60 * 1000 }); // 10 min

        return res.json({ success: true, message: 'OTP verified.', resetToken: resetToken });
    } catch (err) {
        console.error('forgotPasswordVerifyOtp error:', err);
        return res.json({ success: false, message: 'Something went wrong. Please try again.' });
    }
}

async function resetPassword(req, res) {
    try {
        const { email, resetToken, newPassword } = req.body;

        if (!email || !resetToken || !newPassword) {
            return res.json({ success: false, message: 'All fields are required.' });
        }

        // Validate reset token
        const tokenData = resetTokens.get(resetToken);
        if (!tokenData || tokenData.email !== email || tokenData.expiresAt < Date.now()) {
            resetTokens.delete(resetToken);
            return res.json({ success: false, message: 'Reset session expired. Please start over.' });
        }

        if (newPassword.length < 6) {
            return res.json({ success: false, message: 'Password must be at least 6 characters.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        await userModel.findOneAndUpdate({ email: email }, { password: hash });

        // Clean up the used token
        resetTokens.delete(resetToken);

        return res.json({ success: true, message: 'Password reset successful! Redirecting to login...' });
    } catch (err) {
        console.error('resetPassword error:', err);
        return res.json({ success: false, message: 'Something went wrong. Please try again.' });
    }
}

module.exports = { register, login, verifyOtp, forgotPassword, forgotPasswordVerifyOtp, resetPassword };