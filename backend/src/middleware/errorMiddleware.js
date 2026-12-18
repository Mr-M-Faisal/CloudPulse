export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorMiddleware(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof HttpError) {
    return response.status(error.status).json({ message: error.message });
  }

  if (error.type === "entity.parse.failed") {
    return response.status(400).json({ message: "Request body must be valid JSON." });
  }

  if (error.type === "entity.too.large") {
    return response.status(413).json({ message: "Request body is too large." });
  }

  if (["encoding.unsupported", "charset.unsupported"].includes(error.type)) {
    return response.status(415).json({ message: "Unsupported request encoding." });
  }
  if (error.code === 50 || ["MongoWaitQueueTimeoutError", "MongoServerSelectionError",
    "MongooseServerSelectionError", "MongoNetworkTimeoutError"].includes(error.name)) {
    return response.set("Retry-After", "5").status(503).json({ message: "Database temporarily unavailable." });
  }
  return response.status(500).json({ message: "The server could not complete your request." });
}
