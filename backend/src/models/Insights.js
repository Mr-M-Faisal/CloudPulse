import mongoose from "mongoose";
const oid = mongoose.Schema.Types.ObjectId;
export function model(name, fields, indexes = []) {
  const schema = new mongoose.Schema(
    { owner: { type: oid, required: true }, ...fields },
    { timestamps: true, versionKey: false },
  );
  for (const [key, options] of indexes) schema.index(key, options);
  return mongoose.model(name, schema);
}
export const Audit = model("IntegrationAudit", { kind: String, resource: oid, action: String }, [
  [{ owner: 1, createdAt: -1 }],
  [{ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 }],
]);
export const audit = (owner, kind, resource, action) => Audit.create({ owner, kind, resource, action });
export const Account = model(
  "CloudAccount",
  {
    account: String,
    role: String,
    region: String,
    external: String,
    enabled: Boolean,
    inventory: Boolean,
    cache: Object,
    synced: Date,
    next: Date,
    cooldown: Date,
    failures: Number,
    retryUntil: Date,
    blocked: Boolean,
    category: String,
    lease: Date,
    error: String,
  },
  [[{ owner: 1, account: 1 }, { unique: true }], [{ enabled: 1, next: 1 }]],
);
export const Budget = model(
  "CostBudget",
  {
    connection: oid,
    name: String,
    amount: Number,
    currency: String,
    warning: Number,
    critical: Number,
    emailEnabled: Boolean,
    period: String,
    level: Number,
  },
  [[{ owner: 1, connection: 1 }]],
);
