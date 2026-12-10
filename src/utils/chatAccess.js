const { createHmac } = require("node:crypto");

const roomSecret = process.env.CHAT_ROOM_SECRET;

if (!roomSecret || !/^[a-f0-9]{64}$/i.test(roomSecret)) {
  throw new Error("Invalid CHAT_ROOM_SECRET");
}

const roomKey = Buffer.from(roomSecret, "hex");

const chatError = (message, status = 403) => Object.assign(new Error(message), { status });

const authorizeChat = async (userId, targetUserId, connectionModel) => {
  const sender = String(userId);
  if (
    typeof targetUserId !== "string" ||
    !/^[a-f\d]{24}$/i.test(targetUserId) ||
    !/^[a-f\d]{24}$/i.test(sender) ||
    targetUserId.toLowerCase() === sender.toLowerCase()
  ) {
    throw chatError("Choose a valid connection.", 400);
  }
  const accepted = await connectionModel.exists({
    status: "accepted",
    $or: [
      { fromUserId: sender, toUserId: targetUserId },
      { fromUserId: targetUserId, toUserId: sender },
    ],
  });
  if (!accepted) throw chatError("Chat is available between accepted connections.");
};

const getRoomId = (userId, targetUserId) => createHmac("sha256", roomKey)
  .update([String(userId).toLowerCase(), String(targetUserId).toLowerCase()].sort().join("$"))
  .digest("hex");

const validateMessage = (text) => {
  if (typeof text !== "string" || !text.trim() || text.trim().length > 2000) {
    throw chatError("Messages must contain between 1 and 2,000 characters.", 400);
  }
  return text.trim();
};

module.exports = { chatError, authorizeChat, getRoomId, validateMessage };
