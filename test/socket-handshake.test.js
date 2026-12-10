const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { io: connect } = require("socket.io-client");
const initializeSocket = require("../src/utils/socket");
const User = require("../src/models/user");
const ConnectionRequest = require("../src/models/connectionRequest");

const sender = "507f1f77bcf86cd799439011";
const target = "507f1f77bcf86cd799439012";
const stranger = "507f1f77bcf86cd799439013";
const user = { _id: sender, firstName: "Verified", lastName: "User" };
const peer = { _id: target, firstName: "Peer", lastName: "User" };
let server, io, url, token, peerToken;

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.CLIENT_ORIGINS = "http://localhost:5173";
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  token = jwt.sign({ _id: sender }, process.env.JWT_SECRET, { expiresIn: "8h" });
  peerToken = jwt.sign({ _id: target }, process.env.JWT_SECRET, { expiresIn: "8h" });
  mock.method(User, "findById", async (id) => [user, peer].find((account) => account._id === id));
  mock.method(ConnectionRequest, "exists", async (query) => query.$or.some((pair) => pair.fromUserId === sender && pair.toUserId === target));
  server = http.createServer();
  io = initializeSocket(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => io.close(resolve));
  mock.restoreAll();
});

const client = (cookie, origin = "http://localhost:5173") => connect(url, {
  transports: ["websocket"],
  reconnection: false,
  timeout: 1500,
  extraHeaders: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
});

test("socket handshake rejects missing and invalid sessions", async () => {
  for (const cookie of [undefined, "token=invalid"]) {
    const socket = client(cookie);
    try {
      const [error] = await once(socket, "connect_error");
      assert.match(error.message, /Authentication required/);
      assert.equal(socket.connected, false);
    } finally { socket.disconnect(); }
  }
});

test("WebSocket upgrades from an untrusted browser origin are rejected", async () => {
  const socket = client(`token=${token}`, "https://untrusted.example");
  try {
    await once(socket, "connect_error");
    assert.equal(socket.connected, false);
  } finally { socket.disconnect(); }
});

test("an authenticated socket cannot access a stranger's conversation", async () => {
  const socket = client(`token=${token}`);
  try {
    await once(socket, "connect");
    const response = await socket.timeout(1500).emitWithAck("joinChat", { targetUserId: stranger });
    assert.equal(response.ok, false);
    assert.equal(response.status, 403);
  } finally { socket.disconnect(); }
});

test("two sockets exchange live messages, and reopening the room starts with no history", { timeout: 5000 }, async () => {
  const socket = client(`token=${token}`);
  const recipient = client(`token=${peerToken}`);
  let reopened;
  const send = (clientSocket, targetUserId, text) => clientSocket.timeout(1500).emitWithAck("sendMessage", {
    targetUserId, userId: stranger, firstName: "Forged", text,
  });
  const join = async (clientSocket, targetUserId) => {
    const result = await clientSocket.timeout(1500).emitWithAck("joinChat", { targetUserId });
    assert.equal(result.ok, true);
  };

  try {
    await Promise.all([once(socket, "connect"), once(recipient, "connect")]);
    assert.equal((await send(socket, target, "before joining")).status, 409);
    await Promise.all([join(socket, target), join(recipient, sender)]);

    const incoming = Promise.all([once(socket, "messageReceived"), once(recipient, "messageReceived")]);
    assert.equal((await send(socket, target, "hello")).ok, true);
    const [[echo], [message]] = await incoming;
    assert.deepEqual(echo, message);
    assert.equal(message.senderId, sender);
    assert.equal(message.firstName, "Verified");
    assert.equal(message.text, "hello");

    const reply = once(socket, "messageReceived");
    assert.equal((await send(recipient, sender, "hello back")).ok, true);
    assert.equal((await reply)[0].senderId, target);

    recipient.disconnect();
    reopened = client(`token=${peerToken}`);
    const texts = [];
    reopened.on("messageReceived", ({ text }) => texts.push(text));
    await once(reopened, "connect");
    await join(reopened, sender);
    assert.deepEqual(texts, []);

    const nextMessage = once(reopened, "messageReceived");
    assert.equal((await send(socket, target, "new message")).ok, true);
    await nextMessage;
    assert.deepEqual(texts, ["new message"]);
  } finally {
    socket.disconnect();
    recipient.disconnect();
    reopened?.disconnect();
  }
});
