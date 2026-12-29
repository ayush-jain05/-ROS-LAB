const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const config = require('dotenv').config()

const express = require('express');
const app = express();
const path = require('path');
const cookieParser = require('cookie-parser')
const session = require('express-session'); // 1. Import session
const flash = require('connect-flash');     // 2. Import flash
const connectDB = require("./config/database")
const authRouter = require('./routes/authRoutes')
const userRouter = require('./routes/userRouter');
const communityRouter = require('./routes/communityRouter');
const labRoutes = require('./routes/labRoutes');

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(express.static(path.join(__dirname, 'public')));
app.use(cookieParser());

app.use(session({
    secret: process.env.JWT_KEY || 'session_secret_key',
    resave: false,
    saveUninitialized: false
}));

app.use(flash());



app.use((req, res, next) => {
    res.locals.unAuthorised = req.flash("Unauthorised");
    res.locals.success = req.flash("Success");
    // Used by userController (profile picture, password change)
    res.locals.profileSuccess = req.flash("success");
    res.locals.profileError = req.flash("error");
    next();
});

app.use("/users" , userRouter);
app.use("/users/auth", authRouter);
app.use("/community", communityRouter);
app.use('/lab', labRoutes);

app.get("/", (req,res) => {
    let token = req.cookies.authtoken;
    let isLoggedin = {isLoggedin: true};
    if(token === "" || token === undefined) isLoggedin = false;
    else isLoggedin = true;
    res.render("index", {isLoggedin})
})

connectDB()
    .then(() => {
        app.listen(4000, '127.0.0.1', () => {
            console.log("Server running on port 4000");
        });
    })
    .catch((err) => {
        console.error("Database connection failed:", err);
    });