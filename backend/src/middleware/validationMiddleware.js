import { HttpError } from "./errorMiddleware.js";

export function validateBody(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);

    if (!result.success) {
      const { path, message } = result.error.issues[0];
      const field = path.length ? `${path.join(".")}. ` : "";
      throw new HttpError(400, `${field}${message}`);
    }

    request.validatedBody = result.data;
    next();
  };
}
