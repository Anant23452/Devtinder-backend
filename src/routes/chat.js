const express = require("express");
const chatRouter = express.Router();
const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const { authorizeChat, getRoomId } = require("../utils/chatAccess");
const { Chat } = require("../models/chat")

chatRouter.get("/chat/:targetUserId", userAuth, async (req, res) => {
  try {

    // extract authenticated user 
    let userId = req.user._id;
    let targetUserId = req.params.targetUserId;

    //authentication of user 
    await authorizeChat(userId, targetUserId, ConnectionRequest);

    //room id 
    const roomId = getRoomId(userId, targetUserId)

    //mongodb query
    // const chat = await Chat.findOne(
    //   {roomId},
    //   {messages:{$slice:-20}}
    // )

      // with populate 
    const chat = await Chat.findOne(
      { roomId },
      { messages: { $slice: -20 } }
    ).populate("messages.senderId", "firstName lastName");



    //handling empty conversaton
    if (!chat) {
      return res.status(200).json({
        messages: [],
      })
    }
    //Response formatting
    const messages = chat.messages.map((msg)=>{
      const sender= msg.senderId;
      return {
        id:String(msg._id),
        senderId:sender?String(sender._id):null,
        firstName:sender?.firstName??"unknown user",
        lastName:sender?.lastName??"",
        text:msg.text,
        createdAt:msg.createdAt

      }
    })

    //when conversaton prev exit
    return res.status(200).json({
      messages:messages,
    })


    // res.json({ messages: [] });



  } catch (err) {
    const status = [400, 403].includes(err.status) ? err.status : 500;
    res.status(status).send(status === 500 ? "Unable to load this conversation." : err.message);
  }
});

module.exports = chatRouter;
