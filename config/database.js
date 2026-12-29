const mongoose = require('mongoose');
const config = require("../config/config")

module.exports = async function connectDB(params) {
    try{
        await mongoose.connect(config.MONGO_URI);
        console.log("Connected to database");
    }

    catch(err){
        throw err;
    }
}
