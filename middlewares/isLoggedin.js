const jwt = require('jsonwebtoken');
const userModel = require('../models/user-model');
const config = require('../config/config');

module.exports = async (req,res,next) => {
    if(!req.cookies.authtoken) {
        req.flash("error", "You need to login first");
        return res.redirect("/users/Register")
    }

    try {
        let decoded = jwt.verify(req.cookies.authtoken, config.JWT_KEY);
        let user = await userModel
            .findOne({email: decoded.email})
            .select("-password");

        req.user = user;
        next();    

    } catch(err) {
        res.cookie("authtoken", "");
        req.flash("error", "something went wrong");
        res.redirect("/");
    }
}