
const dotenv = require('dotenv');
dotenv.config();

if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not defined");
}

if (!process.env.JWT_KEY) {
    throw new Error("JWT_KEY is not defined");
}

const config = {
    MONGO_URI: process.env.MONGO_URI,
    JWT_KEY: process.env.JWT_KEY,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,
    GOOGLE_ACCESS_TOKEN: process.env.GOOGLE_ACCESS_TOKEN,
    GOOGLE_USER_ID: process.env.GOOGLE_USER_ID
};

module.exports = config;
