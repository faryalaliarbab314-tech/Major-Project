const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const ExpressError = require("../utils/ExpressError.js");
const multer = require("multer");
const { storage } = require("../cloudConfig.js");
const upload = multer({ storage });
const { isLoggedIn, isOwner } = require("../middleware.js");

const listingContoller = require("../controllers/listing.js");

router.get("/", listingController.redirectToListings);

router
  .route("/")
  .get(wrapAsync(listingContoller.index))
  .post(
    isLoggedIn,
    upload.single("listing[image]"),
    wrapAsync(listingContoller.createListing),
  );
// .post(upload.single("listing[image]"), (req, res) => {
//   res.send(req.file);
// });

//New Route:
router.get("/new", isLoggedIn, listingContoller.renderNewForm);

router.get("/trending", listingContoller.index2);

router.get("/rooms", listingContoller.rooms);
router
  .route("/:id")
  .get(wrapAsync(listingContoller.showListing))
  .put(
    isLoggedIn,
    isOwner,
    upload.single("listing[image]"),
    wrapAsync(listingContoller.updateListing),
  )
  .delete(isLoggedIn, isOwner, wrapAsync(listingContoller.destroyListing));

//Edit Route:
router.get(
  "/:id/edit",
  isLoggedIn,
  isOwner,
  wrapAsync(listingContoller.renderEditForm),
);

module.exports = router;
