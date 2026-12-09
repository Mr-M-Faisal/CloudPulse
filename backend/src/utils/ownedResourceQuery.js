import mongoose from "mongoose";
import { HttpError } from "../middleware/errorMiddleware.js";

export function ownedResourceQuery(owner, id, resource) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, `Invalid ${resource} ID.`);
  return { _id: id, owner };
}
