const userModel = require('../models/user-model');
const postModel = require('../models/post-model');
const bcrypt = require('bcrypt');
const imageCache = require('../services/imageCache');

/**
 * GET /users/account
 * Fetches the user's profile and their most recent posts.
 */
async function getProfile(req, res) {
    try {
        // UPDATE: Added .populate() for likes and dislikes
        const userPosts = await postModel.find({ author: req.user._id })
            .populate('likes', 'firstname lastname _id')
            .populate('dislikes', 'firstname lastname _id')
            .sort({ createdAt: -1 })
            .limit(50);
        
        res.render("Profile", {
            user: req.user,
            posts: userPosts,
            success: req.flash("success"),
            error: req.flash("error")
        });
    } catch (err) {
        console.error('getProfile error:', err);
        req.flash("error", "Failed to load profile data.");
        res.redirect("/");
    }
}

/**
 * POST /users/account/update-picture
 * Saves the uploaded image Buffer + MIME type to the user's DB document.
 * ── Cache invalidation: evicts old entry so next request gets the fresh image.
 */
async function updateProfilePicture(req, res) {
    try {
        // Multer error (too large / wrong type) is caught upstream in the route.
        // If we reach here, req.file is guaranteed to exist.
        if (!req.file) {
            req.flash('error', 'No file was selected.');
            return res.redirect('/users/account');
        }

        await userModel.findByIdAndUpdate(req.user._id, {
            profilePicture: {
                data: req.file.buffer,
                contentType: req.file.mimetype
            }
        });

        // ── Invalidate cached entry so next request reads fresh data from DB ──
        imageCache.invalidate(req.user._id.toString());

        req.flash('success', 'Profile picture updated successfully!');
        res.redirect('/users/account');

    } catch (err) {
        console.error('updateProfilePicture error:', err);
        req.flash('error', 'Something went wrong while updating your picture.');
        res.redirect('/users/account');
    }
}

/**
 * GET /users/account/profile-picture/:id
 */
async function serveProfilePicture(req, res) {
    try {
        const userId = req.params.id;

        // ── Layer 2: Check in-memory LRU cache ──
        let cached = imageCache.get(userId);

        if (cached) {
            const clientETag = req.headers['if-none-match'];
            if (clientETag && clientETag === cached.etag) {
                return res.status(304).end();
            }

            // Cache hit — serve from memory, skip MongoDB entirely
            res.set('Content-Type', cached.contentType);
            // UPDATED: 'no-cache' forces browser to validate via ETag before using local copy
            res.set('Cache-Control', 'private, no-cache'); 
            res.set('ETag', cached.etag);
            return res.send(cached.buffer);
        }

        // ── Layer 3: Cache miss — read from MongoDB (source of truth) ──
        const user = await userModel.findById(userId).select('profilePicture');

        if (!user || !user.profilePicture || !user.profilePicture.data) {
            res.set('Cache-Control', 'no-store');
            return res.redirect('/images/profile_picture_default.png');
        }

        // Populate cache for future requests
        const etag = imageCache.set(
            userId,
            user.profilePicture.data,
            user.profilePicture.contentType
        );

        const clientETag = req.headers['if-none-match'];
        if (clientETag && clientETag === etag) {
            return res.status(304).end();
        }

        res.set('Content-Type', user.profilePicture.contentType);
        // UPDATED: Force ETag validation on subsequent requests
        res.set('Cache-Control', 'private, no-cache');
        res.set('ETag', etag);
        res.send(user.profilePicture.data);

    } catch (err) {
        console.error('serveProfilePicture error:', err);
        res.redirect('/images/profile_picture_default.png');
    }
}

/**
 * POST /users/account/change-password
 * Verifies currentPassword, hashes newPassword and saves it.
 */
async function changePassword(req, res) {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            req.flash('error', 'Both current and new passwords are required.');
            return res.redirect('/users/account');
        }

        if (newPassword.length < 6) {
            req.flash('error', 'New password must be at least 6 characters long.');
            return res.redirect('/users/account');
        }

        // Fetch full user record (including hashed password) by ID
        const user = await userModel.findById(req.user._id);

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            req.flash('error', 'Current password is incorrect.');
            return res.redirect('/users/account');
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(newPassword, salt);

        await userModel.findByIdAndUpdate(req.user._id, { password: hash });

        req.flash('success', 'Password changed successfully!');
        res.redirect('/users/account');

    } catch (err) {
        console.error('changePassword error:', err);
        req.flash('error', 'Something went wrong while changing your password.');
        res.redirect('/users/account');
    }
}

/**
 * POST /users/account/remove-picture
 * Clears the stored profile picture, reverting to the default static image.
 * ── Cache invalidation: evicts entry so next request falls back to default.
 */
async function removeProfilePicture(req, res) {
    try {
        await userModel.findByIdAndUpdate(req.user._id, {
            $set: {
                'profilePicture.data': null,
                'profilePicture.contentType': null
            }
        });

        // ── Invalidate cached entry so next request falls back to default ──
        imageCache.invalidate(req.user._id.toString());

        req.flash('success', 'Profile picture removed.');
        res.redirect('/users/account');

    } catch (err) {
        console.error('removeProfilePicture error:', err);
        req.flash('error', 'Something went wrong while removing your picture.');
        res.redirect('/users/account');
    }
}

module.exports = { 
    getProfile, 
    updateProfilePicture, 
    serveProfilePicture, 
    changePassword, 
    removeProfilePicture 
};