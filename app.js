
if (process.env.NODE_ENV !== "production") {
    require("dotenv").config();
}

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");

const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const flash = require("connect-flash");

const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;

const ExpressError = require("./utils/ExpressError.js");
const User = require("./models/user.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

const app = express();

// --------------------------------------------------
// 1. ENVIRONMENT VARIABLES
// --------------------------------------------------

const dbUrl = process.env.ATLASDB_URL;
const secret = process.env.SECRET;

if (!dbUrl) {
    throw new Error("ATLASDB_URL is missing.");
}

if (!secret) {
    throw new Error("SECRET is missing.");
}

// --------------------------------------------------
// 2. DATABASE CONNECTION
// --------------------------------------------------

const dbConnection = mongoose.connect(dbUrl);

dbConnection
    .then(() => {
        console.log("MongoDB connected successfully.");
    })
    .catch((err) => {
        console.error("MongoDB connection error:", err);
    });

// Ensure the database is connected before handling requests.
app.use(async (req, res, next) => {
    try {
        await dbConnection;
        next();
    } catch (err) {
        next(err);
    }
});

// --------------------------------------------------
// 3. APP CONFIGURATION
// --------------------------------------------------

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.engine("ejs", ejsMate);

app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(methodOverride("_method"));

app.use(express.static(path.join(__dirname, "public")));

// --------------------------------------------------
// 4. SESSION STORE
// --------------------------------------------------

const store = MongoStore.create({
    mongoUrl: dbUrl,
    crypto: {
        secret: secret
    },
    touchAfter: 24 * 3600
});

store.on("error", (err) => {
    console.error("MongoDB session store error:", err);
});

const sessionOptions = {
    store: store,
    secret: secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production"
    }
};

app.use(session(sessionOptions));

// --------------------------------------------------
// 5. FLASH MESSAGES
// --------------------------------------------------

app.use(flash());

// --------------------------------------------------
// 6. PASSPORT AUTHENTICATION
// --------------------------------------------------

app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// --------------------------------------------------
// 7. GLOBAL TEMPLATE VARIABLES
// --------------------------------------------------

app.use((req, res, next) => {
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
    res.locals.currUser = req.user;

    next();
});

// --------------------------------------------------
// 8. ROUTES
// --------------------------------------------------

app.use("/listings", listingRouter);

app.use("/listings/:id/reviews", reviewRouter);

app.use("/", userRouter);

// --------------------------------------------------
// 9. PAGE NOT FOUND
// --------------------------------------------------

app.all("*", (req, res, next) => {
    next(new ExpressError(404, "Page Not Found"));
});

// --------------------------------------------------
// 10. GLOBAL ERROR HANDLER
// --------------------------------------------------

app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || "Something went wrong.";

    console.error("Application error:", err);

    res.status(statusCode).send(message);
});

// --------------------------------------------------
// 11. LOCAL SERVER
// --------------------------------------------------

if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 8080;

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

// --------------------------------------------------
// 12. EXPORT APP FOR VERCEL
// --------------------------------------------------

module.exports = app;
