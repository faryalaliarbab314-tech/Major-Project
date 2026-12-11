
/* ==========================================
   1. ENVIRONMENT CONFIGURATION
========================================== */

if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

/* ==========================================
   2. IMPORTS
========================================== */

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");

const ExpressError = require("./utils/ExpressError.js");

const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");

const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;

const User = require("./models/user.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

const app = express();

/* ==========================================
   3. ENVIRONMENT VARIABLES
========================================== */

const dbUrl = process.env.ATLASDB_URL;
const sessionSecret = process.env.SECRET;

if (!dbUrl) {
  throw new Error("ATLASDB_URL is missing");
}

if (!sessionSecret) {
  throw new Error("SECRET is missing");
}

/* ==========================================
   4. DATABASE CONNECTION
========================================== */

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
}

mongoose.connection.on("connected", () => {
  console.log("MongoDB connected successfully");
});

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err);
});

/* ==========================================
   5. EXPRESS CONFIGURATION
========================================== */

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.engine("ejs", ejsMate);

app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(methodOverride("_method"));

app.use(express.static(path.join(__dirname, "public")));

/* ==========================================
   6. DATABASE MIDDLEWARE
========================================== */

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

/* ==========================================
   7. MONGODB SESSION STORE
========================================== */

const store = MongoStore.create({
  mongoUrl: dbUrl,

  crypto: {
    secret: sessionSecret,
  },

  touchAfter: 24 * 3600,
});

store.on("error", (err) => {
  console.error("MongoDB session store error:", err);
});

/* ==========================================
   8. SESSION CONFIGURATION
========================================== */

const sessionOptions = {
  store,

  secret: sessionSecret,

  resave: false,

  saveUninitialized: false,

  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,

    httpOnly: true,

    secure: process.env.NODE_ENV === "production",

    sameSite: "lax",
  },
};

app.use(session(sessionOptions));

/* ==========================================
   9. FLASH MIDDLEWARE
========================================== */

app.use(flash());

app.use((req, res, next) => {
  if (typeof req.flash !== "function") {
    return next(
      new Error("Connect-flash middleware was not initialized")
    );
  }

  next();
});

/* ==========================================
   10. PASSPORT AUTHENTICATION
========================================== */

app.use(passport.initialize());

app.use(passport.session());

passport.use(
  new LocalStrategy(User.authenticate())
);

passport.serializeUser(User.serializeUser());

passport.deserializeUser(User.deserializeUser());

/* ==========================================
   11. GLOBAL RESPONSE LOCALS
========================================== */

app.use((req, res, next) => {
  res.locals.success = req.flash("success");

  res.locals.error = req.flash("error");

  res.locals.currUser = req.user || null;

  next();
});

/* ==========================================
   12. APPLICATION ROUTES
========================================== */

app.get("/", (req, res) => {
  res.redirect("/listings");
});

app.use("/listings", listingRouter);

app.use("/listings/:id/reviews", reviewRouter);

app.use("/", userRouter);

/* ==========================================
   13. 404 ERROR HANDLER
========================================== */

app.use((req, res, next) => {
  next(new ExpressError(404, "Page Not Found!"));
});

/* ==========================================
   14. GLOBAL ERROR HANDLER
========================================== */

app.use((err, req, res, next) => {
  const {
    statusCode = 500,
    message = "Something went wrong",
  } = err;

  console.error("Application Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(statusCode).render("error.ejs", {
    message,

    success: [],

    error: [message],

    currUser: req.user || null,
  });
});

/* ==========================================
   15. LOCAL SERVER / VERCEL EXPORT
========================================== */

// Start a local server when running locally.
// Vercel handles the serverless request handling.

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 8080;

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
