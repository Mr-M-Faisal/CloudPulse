import mongoose from "mongoose";

export function connectDatabase(uri) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, waitQueueTimeoutMS: 5000, maxPoolSize: 20 });
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === mongoose.STATES.connected;
}
