
const User = require('../models/user-model');

const ONE_HOUR_SECONDS = 3600;
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
const HEARTBEAT_TIMEOUT_MS = 15000; // Release lock if user disconnects for >15s

// In-memory Mutex Lock for single-user joystick operation
let activeJoystickLock = {
    userId: null,
    username: null,
    lastTick: null,
    lastHeartbeat: null
};

// Helper to reliably fetch the Mongoose User document from req.user
async function resolveUser(req) {
    if (!req.user) return null;
    const id = req.user._id || req.user.id;
    if (id) return await User.findById(id);
    if (req.user.email) return await User.findOne({ email: req.user.email });
    return null;
}

// Helper to refresh quota if the 4-hour reset window has passed
async function syncUserQuota(user) {
    const now = Date.now();
    if (user.labQuotaResetAt && now >= new Date(user.labQuotaResetAt).getTime()) {
        user.remainingLabTime = ONE_HOUR_SECONDS;
        user.labQuotaResetAt = null;
        await user.save();
    }
    // Ensure existing DB users without the field get initialized
    if (typeof user.remainingLabTime !== 'number') {
        user.remainingLabTime = ONE_HOUR_SECONDS;
        await user.save();
    }
    return user;
}

// Helper to deduct elapsed time and release the lock
async function deductAndReleaseLock(forceRelease = false) {
    if (!activeJoystickLock.userId) return;

    const now = Date.now();
    const elapsedSeconds = Math.max(0, Math.floor((now - activeJoystickLock.lastTick) / 1000));
    activeJoystickLock.lastTick = now;

    try {
        const user = await User.findById(activeJoystickLock.userId);
        if (user) {
            user.remainingLabTime = Math.max(0, (user.remainingLabTime ?? ONE_HOUR_SECONDS) - elapsedSeconds);

            // Set 4-hour reset timer if not already running, or reset to 4h from now upon full exhaustion
            if (!user.labQuotaResetAt || user.remainingLabTime === 0) {
                user.labQuotaResetAt = new Date(now + FOUR_HOURS_MS);
            }
            await user.save();

            if (user.remainingLabTime <= 0 || forceRelease) {
                activeJoystickLock = { userId: null, username: null, lastTick: null, lastHeartbeat: null };
            }
        } else {
            activeJoystickLock = { userId: null, username: null, lastTick: null, lastHeartbeat: null };
        }
    } catch (err) {
        console.error('Error updating lab quota:', err);
    }
}

// Background Watchdog: Releases lock if a user closes tab without beacon or loses Wi-Fi
setInterval(async () => {
    if (activeJoystickLock.userId && activeJoystickLock.lastHeartbeat) {
        if (Date.now() - activeJoystickLock.lastHeartbeat > HEARTBEAT_TIMEOUT_MS) {
            console.log(`[Lab Lock] Heartbeat timeout for user ${activeJoystickLock.userId}. Releasing lock.`);
            await deductAndReleaseLock(true);
        }
    }
}, 5000);

// 1. Render Virtual Lab Dashboard
exports.getLabDashboard = async (req, res) => {
    try {
        const user = await resolveUser(req);
        if (!user) return res.redirect('/users/Register');

        await syncUserQuota(user);

        const isLockedByOther = Boolean(
            activeJoystickLock.userId &&
            activeJoystickLock.userId.toString() !== user._id.toString()
        );

        // Prevent false-positive 'in_use' banner when no other user holds the lock
        let error = req.query.error || null;
        if (error === 'in_use' && !isLockedByOther) {
            error = null;
        }

        res.render('lab/dashboard', {
            title: 'Virtual Lab Dashboard',
            user,
            isLockedByOther,
            error
        });
        
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

// 2. Render Position Page (Accessible to ALL logged-in users)
exports.getRobotPosition = async (req, res) => {
    res.render('lab/position', { title: 'Live Robot Position' });
};

// 3. Render Joystick Page (Protected: Authorized + Single-User Lock + Quota > 0)
exports.getRobotJoystick = async (req, res) => {
    try {
        const user = await resolveUser(req);
        if (!user) return res.redirect('/users/Register');

        await syncUserQuota(user);

        // Check 1: Authorization
        if (!user.isAuthorizedForLab) {
            return res.redirect('/lab?error=unauthorized');
        }

        // Check 2: Remaining Time Quota
        if (user.remainingLabTime <= 0) {
            return res.redirect('/lab?error=quota_exhausted');
        }

        // Check 3: Single-User Mutex Lock
        const currentUserId = user._id.toString();
        if (activeJoystickLock.userId && activeJoystickLock.userId !== currentUserId) {
            return res.redirect('/lab?error=in_use');
        }

        // Acquire or refresh lock for this user
        const now = Date.now();
        if (!user.labQuotaResetAt) {
            user.labQuotaResetAt = new Date(now + FOUR_HOURS_MS);
            await user.save();
        }

        activeJoystickLock = {
            userId: currentUserId,
            username: user.fullname || user.username || user.email || 'Authorized Operator',
            lastTick: now,
            lastHeartbeat: now
        };

        res.render('lab/joystick', {
            title: 'Robot Joystick Control',
            remainingTime: user.remainingLabTime,
            quotaResetAt: user.labQuotaResetAt
        });
    } catch (err) {
        console.error(err);
        res.redirect('/lab?error=server_error');
    }
};

// 4. Heartbeat API (Called every 5s by joystick.ejs to deduct time & keep lock alive)
exports.postHeartbeat = async (req, res) => {
    try {
        const user = await resolveUser(req);
        if (!user) return res.status(401).json({ status: 'unauthorized' });

        const currentUserId = user._id.toString();

        // Only kick the user if a DIFFERENT user holds the lock
        if (activeJoystickLock.userId && activeJoystickLock.userId !== currentUserId) {
            return res.status(403).json({ status: 'lock_lost' });
        }

        const now = Date.now();

        // Re-acquire lock if it was cleared by a page refresh race condition
        if (!activeJoystickLock.userId) {
            activeJoystickLock = {
                userId: currentUserId,
                lastTick: now,
                lastHeartbeat: now
            };
        }

        const elapsedSeconds = Math.max(0, Math.floor((now - activeJoystickLock.lastTick) / 1000));
        activeJoystickLock.lastTick = now;
        activeJoystickLock.lastHeartbeat = now;

        user.remainingLabTime = Math.max(0, user.remainingLabTime - elapsedSeconds);

        if (user.remainingLabTime <= 0) {
            user.remainingLabTime = 0;
            user.labQuotaResetAt = new Date(now + FOUR_HOURS_MS);
            await user.save();

            // Release lock immediately
            activeJoystickLock = { userId: null, username: null, lastTick: null, lastHeartbeat: null };

            return res.json({
                status: 'expired',
                remainingTime: 0,
                resetAt: user.labQuotaResetAt
            });
        }

        await user.save();
        return res.json({
            status: 'active',
            remainingTime: user.remainingLabTime,
            resetAt: user.labQuotaResetAt
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ status: 'error' });
    }
};

// 5. Voluntary Exit API (Deducts partial time used & frees lock for other users)
exports.postReleaseJoystick = async (req, res) => {
    try {
        const user = await resolveUser(req);
        if (user && activeJoystickLock.userId === user._id.toString()) {
            await deductAndReleaseLock(true);
        }
        return res.status(200).json({ status: 'released' });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ status: 'error' });
    }
};

// 6. Auto-Logout on 1-Hour Timer Expiry
exports.getExpireLogout = async (req, res) => {
    try {
        const user = await resolveUser(req);
        if (user && activeJoystickLock.userId === user._id.toString()) {
            await deductAndReleaseLock(true);
        }
    } catch (err) {
        console.error(err);
    }
    // Clear JWT cookie / session to log the user out automatically
    res.clearCookie('token');
    if (req.session) {
        req.session.destroy(() => {});
    }
    return res.redirect('/users/Register');
};