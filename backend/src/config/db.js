import mongoose from "mongoose";
import { retry } from "../operations/policy.js";
import { ops } from "../operations/runtime.js";

let opening;
export function connectDatabase(uri) {
  if (opening) return opening;
  let last;
  opening = retry(() => {
    if (last) ops.transition("startup", "Recovering", last);
    return mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000, waitQueueTimeoutMS: 5000, maxPoolSize: 20,
      bufferCommands: false,
    });
  }, {
    onFailure(category, again) {
      last = category;
      ops.transition("startup", "Detected", category);
      ops.transition("startup", again ? "Recovery scheduled" : "Manual intervention required", category);
    },
  }).then(client => {
    if (last) ops.transition("startup", "Recovered", last);
    return client;
  }).finally(() => { opening = undefined; });
  return opening;
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === mongoose.STATES.connected;
}
