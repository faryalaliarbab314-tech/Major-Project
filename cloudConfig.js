
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");

// Cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

// Cloudinary storage configuration
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "wanderlust_DEV",
    allowedFormats: ["png", "jpeg", "jpg"],
  },
});

// Mapbox geocoding configuration
const geocodingClient = mbxGeocoding({
  accessToken: process.env.MAP_TOKEN,
});

// Export configurations
module.exports = {
  cloudinary,
  storage,
  geocodingClient,
};
