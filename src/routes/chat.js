const express = require("express");
const chatRouter = express.Router();
const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const { authorizeChat } = require("../utils/chatAccess");
const {Chat} = require("../models/chat")

chatRouter.get("/chat/:targetUserId", userAuth, async (req, res) => {
  try {
    await authorizeChat(req.user._id, req.params.targetUserId, ConnectionRequest);
    res.json({ messages: [] });
  } catch (err) {
    const status = [400, 403].includes(err.status) ? err.status : 500;
    res.status(status).send(status === 500 ? "Unable to load this conversation." : err.message);
  }
});

module.exports = chatRouter;
