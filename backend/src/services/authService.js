import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { User } from "../models/User.js";
import { HttpError } from "../middleware/errorMiddleware.js";

const bcryptRounds = 12;
const fallbackHash = bcrypt.hashSync(randomBytes(32).toString("hex"), bcryptRounds);

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, bcryptRounds);

  try {
    const user = await User.create({ name, email, passwordHash });
    return publicUser(user);
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, "An account with that email already exists.");
    }

    throw error;
  }
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  const matches = await bcrypt.compare(password, user?.passwordHash ?? fallbackHash);

  if (!user || !matches) {
    throw new HttpError(401, "Email or password is incorrect.");
  }

  return publicUser(user);
}

export async function getUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new HttpError(401, "Sign in to continue.");
  }

  return publicUser(user);
}
