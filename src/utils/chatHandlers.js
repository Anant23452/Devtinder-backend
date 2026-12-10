const { randomUUID } = require("node:crypto");
const { chatError, getRoomId, validateMessage } = require("./chatAccess");
const { Chat } = require("../models/chat");

const registerChatHandlers = (io, socket, { authenticate, authorize }) => {
  const run = (operation) => async (payload, acknowledge) => {
    const reply = typeof acknowledge === "function" ? acknowledge : () => {};
    try {
      let user;
      try {
        // Recheck the session and account before each application event.
        ({ user } = await authenticate(socket));
      } catch {
        
        throw chatError("Please log in again.", 401);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw chatError("Invalid chat request.", 400);
      }
      const { targetUserId } = payload;
      await authorize(user._id, targetUserId);
      if (!socket.connected) return;

      const roomId = getRoomId(user._id, targetUserId);
      await operation({ user, payload, roomId });
      reply({ ok: true });
    } catch (error) {
      console.error("Chat handler error:", error);
      const status = [400, 401, 403, 409].includes(error.status) ? error.status : 500;
      const response = {
        ok: false,
        status,
        error: status === 500 ? "Unable to process this chat request." : error.message,
      };
      reply(response);
      socket.emit("chatError", response);
      if (status === 401) socket.disconnect(true);
    }
  };

  socket.on("joinChat", run(({ roomId }) => socket.join(roomId)));

  socket.on("sendMessage", run(async({ user, payload, roomId }) => {
    if (!socket.rooms.has(roomId)) {
      throw chatError("Join the conversation before sending.", 409);
    }
    const text = validateMessage(payload.text);

    //Mongoodb implementation 

    const savedChat = await Chat.findOneAndUpdate(
    { roomId },
    {
        $setOnInsert: {
            participants: [user._id, payload.targetUserId]
        },
        $push: {
            // Complete this part yourself
            messages:{
              senderId:user._id,
              text,
            }
        }
    },
    {
        upsert: true,
        new: true,
        runValidators: true
    }
);
   const savedMessage = savedChat.messages.at(-1)


    // Broadcast includes the sender. Neither the server nor the adapter stores the text.
    io.to(roomId).emit("messageReceived", {
      id: String(savedMessage._id),
      senderId: String(user._id),
      firstName: user.firstName,
      lastName: user.lastName,
      text: savedMessage.text,
    });
  }));
};

module.exports = { registerChatHandlers };
