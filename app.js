
// Load environment variables locally
if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

// ===============================
// IMPORTS
// ===============================

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");

const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");

const ExpressError = require("./utils/ExpressError.js");

const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");

const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

// ===============================
// ENVIRONMENT VARIABLES
// ===============================

const dbUrl = process.env.ATLASDB_URL;
const sessionSecret = process.env.SECRET;

if (!dbUrl) {
  throw new Error("ATLASDB_URL is missing");
}

if (!sessionSecret) {
  throw new Error("SECRET is missing");
}

// ===============================
// DATABASE CONNECTION
// ===============================

let dbConnectionPromise;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!dbConnectionPromise) {
    dbConnectionPromise = mongoose.connect(dbUrl).catch((err) => {
      dbConnectionPromise = null;
      throw err;
    });
  }

  await dbConnectionPromise;
  console.log("Connected to MongoDB");
}

// Ensure database is connected before handling requests
app.use((req, res, next) => {
  connectDB()
    .then(() => next())
    .catch(next);
});

// ===============================
// APP CONFIGURATION
// ===============================

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.set("trust proxy", 1);

app.engine("ejs", ejsMate);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(methodOverride("_method"));

app.use(express.static(path.join(__dirname, "public")));

// ===============================
// SESSION STORE
// ===============================

const store = MongoStore.create({
  mongoUrl: dbUrl,
  crypto: {
    secret: sessionSecret,
  },
  touchAfter: 24 * 3600,
});

store.on("error", (err) => {
  console.error("MongoDB Session Store Error:", err);
});

// ===============================
// SESSION CONFIGURATION
// ===============================

const sessionOptions = {
  store: store,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,

  cookie: {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  },
};

// ===============================
// MIDDLEWARE
// ===============================

app.use(session(sessionOptions));

app.use(flash());

// Diagnostic middleware
app.use((req, res, next) => {
  console.log("Flash middleware:", typeof req.flash);

  next();
});

// ===============================
// PASSPORT AUTHENTICATION
// ===============================

app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// ===============================
// GLOBAL RESPONSE LOCALS
// ===============================

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currUser = req.user || null;

  next();
});

// ===============================
// ROUTES
// ===============================

app.get("/", (req, res) => {
  res.redirect("/listings");
});

app.use("/listings", listingRouter);

app.use("/listings/:id/reviews", reviewRouter);

app.use("/", userRouter);

// ===============================
// 404 ERROR HANDLER
// ===============================

app.use((req, res, next) => {
  next(new ExpressError(404, "Page Not Found!"));
});

// ===============================
// GLOBAL ERROR HANDLER
// ===============================

app.use((err, req, res, next) => {
  const {
    statusCode = 500,
    message = "Something went wrong",
  } = err;

  console.error("Application Error:", err);

  // Do not call req.flash() here.
  // An earlier middleware may have failed
  // before connect-flash was initialized.

  res.status(statusCode).render("error.ejs", {
    message,
    success: [],
    error: [message],
    currUser: req.user || null,
  });
});

// ===============================
// SERVER START
// ===============================

// Vercel handles the server itself.
// Listen locally only when running outside Vercel.

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 8080;

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

// Export Express application for Vercel
module.exports = app;
