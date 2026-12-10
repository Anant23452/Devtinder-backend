const test = require("node:test");
const assert = require("node:assert/strict");
const { registerChatHandlers } = require("../src/utils/chatHandlers");
const { authorizeChat, getRoomId } = require("../src/utils/chatAccess");

const sender = "507f1f77bcf86cd799439011";
const target = "507f1f77bcf86cd799439012";
const forged = "507f1f77bcf86cd799439013";

const fixture = ({ accepted = true, expired = false } = {}) => {
  const events = {}, rooms = new Set(), emitted = [], queries = [];
  const socket = {
    connected: true,
    rooms,
    on: (event, handler) => { events[event] = handler; },
    join: async (room) => { rooms.add(room); },
    emit: (...args) => { emitted.push(args); },
    disconnect: () => { socket.disconnected = true; },
  };
  registerChatHandlers({ to: (room) => ({ emit: (...args) => emitted.push([room, ...args]) }) }, socket, {
    authenticate: async () => {
      if (expired) throw new Error("Expired token");
      return { user: { _id: sender, firstName: "Verified", lastName: "User" } };
    },
    authorize: (userId, targetUserId) => authorizeChat(userId, targetUserId, {
      exists: async (query) => { queries.push(query); return accepted; },
    }),
  });
  return { events, rooms, emitted, queries, socket };
};

test("unauthorized clients cannot join a room or broadcast a message", async () => {
  const state = fixture({ accepted: false });
  await state.events.joinChat({ targetUserId: target });
  await state.events.sendMessage({ targetUserId: target, text: "hello" });
  assert.equal(state.rooms.size, 0);
  assert.ok(state.emitted.every((event) => event[1].status === 403));
});

test("a forged sender and name cannot change the authenticated identity", async () => {
  const state = fixture();
  await state.events.joinChat({ userId: forged, targetUserId: target });
  await state.events.sendMessage({ userId: forged, firstName: "Forged", targetUserId: target, text: " hello " });
  assert.deepEqual([...state.rooms], [getRoomId(sender, target)]);
  assert.equal(getRoomId(sender, target), getRoomId(target, sender));
  assert.equal(state.emitted[0][2].senderId, sender);
  assert.equal(state.emitted[0][2].firstName, "Verified");
  assert.equal(state.emitted[0][2].text, "hello");
  assert.equal(state.queries[0].status, "accepted");
  assert.deepEqual(state.queries[0].$or, [
    { fromUserId: sender, toUserId: target },
    { fromUserId: target, toUserId: sender },
  ]);
});

test("expired sessions disconnect before room joins or broadcasts", async () => {
  const state = fixture({ expired: true });
  await state.events.sendMessage({ targetUserId: target, text: "hello" });
  assert.equal(state.socket.disconnected, true);
  assert.equal(state.queries.length, 0);
  assert.equal(state.emitted[0][1].status, 401);
});

test("empty, oversized or untyped messages are rejected without broadcasting", async () => {
  for (const text of [" ", "a".repeat(2001), { text: "invalid" }]) {
    const state = fixture();
    await state.events.joinChat({ targetUserId: target });
    await state.events.sendMessage({ targetUserId: target, text });
    assert.equal(state.emitted[0][1].status, 400);
  }
});

test("self-chat, operator payloads and invalid identifiers never reach the database", async () => {
  const model = { exists: async () => { throw new Error("Database should not be called"); } };
  for (const value of [sender, "invalid", { $ne: null }, undefined]) {
    await assert.rejects(authorizeChat(sender, value, model), { status: 400 });
  }
});
