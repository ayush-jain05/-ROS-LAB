const mongoose = require('mongoose');

const userSchema = mongoose.Schema({
    firstname: {
        type: String,
        required: [true,"fullname is required"]
    },
    lastname: {
        type: String,
        required: [true,"fullname is required"]
    },
    email: {
        type: String, 
        required: [true, "Email id is required"],
        unique: [true, "User already exist with this email id."]
    },
    password: {
        type: String,
        required: [true, "password is required"]
    },
    profilePicture: {
        data: {
            type: Buffer,
            default: null
        },
        contentType: {
            type: String,
            default: null
        }
    },
    // NEW: Array to store post IDs
    posts: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'post'
    }],

    isAuthorizedForLab: {
        type: Boolean,
        default: false
    },
    
    remainingLabTime: {
        type: Number,
        default: 3600 // 1 hour in seconds (3600s)
    },
    labQuotaResetAt: {
        type: Date,
        default: null // Timestamp when the 1-hour limit resets (4 hours cooldown)
    }
})

module.exports = mongoose.model("user", userSchema);