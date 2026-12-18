const ownerRoom = (ownerId) => `owner:${ownerId}`;

export function joinMetricRoom(socket) {
  const { userId, expiresAt } = socket.data.session;
  const deadline = setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now()));
  deadline.unref();
  socket.once("disconnect", () => clearTimeout(deadline));
  if (socket.data.session.sessionId) socket.join("session:" + socket.data.session.sessionId);
  socket.join(ownerRoom(userId));
}

export function emitMetric(io, ownerId, reading) {
  io.to(ownerRoom(ownerId)).emit("metric:updated", reading);
}

export function emitServerStatus(io, server) {
  io.to(ownerRoom(server.owner)).emit("server:status", {
    serverId: server._id,
    status: server.status,
    statusUpdatedAt: server.updatedAt,
  });
}
