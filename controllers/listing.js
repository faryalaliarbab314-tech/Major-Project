const Listing = require("../models/listing.js");

const ExpressError = require("../utils/ExpressError.js");
const { listingSchema } = require("../schema.js");

module.exports.redirectToListings = (req, res) => {
  res.redirect("/listings");
};
module.exports.index = async (req, res) => {
  let allListings = await Listing.find({});
  res.render("listings/index.ejs", { allListings });
};

module.exports.index2 = async (req, res) => {
  let allListings = await Listing.find({});
  res.render("listings/indexcpy.ejs", { allListings });
};

module.exports.renderNewForm = (req, res) => {
  console.log(req.user);
  res.render("listings/new.ejs");
};

module.exports.showListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
      },
    })
    .populate("owner");
  if (!listing) {
    req.flash("error", "Listing you requested for... does not exist!");
    return res.redirect("/listings");
  }
  console.log(listing);
  res.render("listings/show.ejs", { listing });
};

module.exports.createListing = async (req, res, next) => {
  console.log(req.body.listing);
  let url = req.file.path;
  let filename = req.file.filename;
  console.log(url, "..", filename);
  //wrapAsync triggers the err middleware by passing next(err)
  let result = listingSchema.validate(req.body);
  console.log(result);
  if (result.error) {
    throw new ExpressError(400, result.error);
  }
  if (!req.body || !req.body.listing) {
    throw new ExpressError(400, "Send valid data for listing");
  }

  //
  // GEOMAPPING STEP: Run the instructor's Mapbox SDK code right here!
  //
  let response = await geocodingClient
    .forwardGeocode({
      query: req.body.listing.location, // Grabs the location name string from your form
      limit: 1,
    })
    .send();
  // Extract the coordinates [lng, lat] from our formatted response body structure
  const coordinates = response.body.features[0].geometry.coordinates;

  const newListing = new Listing(req.body.listing);

  newListing.owner = req.user._id;
  newListing.image = { url, filename };

  // 5. NEW: Store the GeoJSON geometry object directly inside your new listing
  newListing.geometry = {
    type: "Point",
    coordinates: coordinates, // [longitude, latitude]
  };

  await newListing.save();

  req.flash("success", "New listing Created!");

  res.redirect("/listings");
};

module.exports.renderEditForm = async (req, res) => {
  let result = listingSchema.validate(req.body);
  console.log(result);
  if (result.error) {
    throw new ExpressError(400, result.error);
  }
  let { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for... does not exist!");
    return res.redirect("/listings");
  }

  let orignalImageUrl = listing.image.url;
  orignalImageUrl = orignalImageUrl.replace("/upload", "upload/w_250");
  res.render("listings/edit.ejs", { listing, orignalImageUrl });
};

module.exports.updateListing = async (req, res) => {
  let result = listingSchema.validate(req.body);
  console.log(result);
  if (result.error) {
    throw new ExpressError(400, result.error);
  }
  if (!req.body || !req.body.listing) {
    throw new ExpressError(400, "Send valid data for listing");
  }
  let { id } = req.params;
  let listing = await Listing.findByIdAndUpdate(id, req.body.listing);

  if (typeof req.file != "undefined") {
    let url = req.file.path;
    let filename = req.file.filename;
    listing.image = { url, filename };
    await listing.save();
  }

  req.flash("success", "Lising Updated!");
  res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res) => {
  let { id } = req.params;
  let deletedListing = await Listing.findByIdAndDelete(id);
  console.log(deletedListing);
  req.flash("success", "Listing Deleted!");
  res.redirect("/listings");
};

// module.exports.filters = async (req, res) => {
//   let { id } = req.params;
//   const listing = await Listing.findById(id);
//   console.log(listing);
//   res.render("listings/trending.ejs");
// };

module.exports.rooms = (req, res) => {
  res.render("listings/rooms.ejs");
};
