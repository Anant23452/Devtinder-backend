const { Server } = require("socket.io");
const { authenticateSession, readSessionCookie } = require("./session");
const { isAllowedOrigin } = require("../config/origins");
const { authorizeChat } = require("./chatAccess");
const { registerChatHandlers } = require("./chatHandlers");

const authenticateAccount = (socket) =>
  authenticateSession(readSessionCookie(socket.handshake.headers.cookie));

const authorizeConnection = (userId, targetUserId) =>
  authorizeChat(userId, targetUserId, require("../models/connectionRequest"));

const initializeSocket = (server, {
  authenticate = authenticateAccount,
  authorize = authorizeConnection,
  allowOrigin = isAllowedOrigin,
} = {}) => {
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => callback(null, allowOrigin(origin)),
      credentials: true,
    },
    // CORS applies to polling. Check the origin of WebSocket handshakes too.
    allowRequest: (request, callback) => callback(null, allowOrigin(request.headers.origin)),
    maxHttpBufferSize: 16 * 1024,
  });

  io.use(async (socket, next) => {
    try {
      const { expiresAt } = await authenticate(socket);
      socket.data.expiresAt = expiresAt;
      next();
    } catch {
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    if (socket.data.expiresAt !== undefined) {
      const expiresIn = Math.max(0, socket.data.expiresAt - Date.now());
      const expiryTimer = setTimeout(() => socket.disconnect(true), expiresIn);
      expiryTimer.unref();
      socket.once("disconnect", () => clearTimeout(expiryTimer));
    }
    registerChatHandlers(io, socket, { authenticate, authorize });
  });

  return io;
};

module.exports = initializeSocket;
