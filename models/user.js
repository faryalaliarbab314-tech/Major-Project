const mongoose = require("mongoose");
const passportLocalMongoose = require("passport-local-mongoose").default; //it is used for authentication and authorization means the user should be authentic , real not a hacker and he or she should be given access to those areas which are related to them no extra info should be given.

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
  },
});

userSchema.plugin(passportLocalMongoose);

module.exports = mongoose.model("User", userSchema);
