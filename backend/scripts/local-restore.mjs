// Logical round trip for synthetic records only. Never opens a configured app database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import mongoose from "mongoose";
import { Server } from "../src/models/Server.js";
import { listServers } from "../src/services/serverService.js";

const uri = process.env.TEST_MONGODB_URI;
assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+$/);
const name = "cloudpulse_test_" + randomUUID().replaceAll("-", "");
const { BSON, ObjectId } = mongoose.mongo;
const owner = new ObjectId();
const archive = [];
const api = createApp({ frontendUrl: "http://localhost:3000" }).listen(0, "127.0.0.1");
await once(api, "listening");
const readiness = async () => (await fetch("http://127.0.0.1:" + api.address().port + "/api/v1/health")).status;
api.unref();
for (const suffix of ["source", "restore"]) {
  const dbName = name + "_" + suffix;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  try {
    assert.equal(mongoose.connection.name, dbName);
    assert.equal(await readiness(), 200);
    await Server.init();
    if (suffix === "source") {
      await Server.create([{ name: "sample", owner }, { name: "other", owner: new ObjectId() }]);
      for (const row of await Server.find().lean()) archive.push(BSON.serialize(row));
    } else {
      await Server.collection.insertMany(archive.map(bytes => BSON.deserialize(bytes)));
      const rows = await Server.find().lean();
      assert.equal(rows.length, 2);
      for (const row of rows) {
        assert.ok(archive.some(bytes => BSON.serialize(row).equals(bytes)));
      }
      const result = await listServers(owner);
      assert.deepEqual(result.servers.map(server => server.name), ["sample"]);
      const other = rows.find(row => !row.owner.equals(owner));
      assert.deepEqual((await listServers(other.owner)).servers.map(server => server.name), ["other"]);
      console.log("Restored two BSON records and verified account-scoped service reads.");
    }
  } finally {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    assert.equal(await readiness(), 503);
  }
}
api.close();
