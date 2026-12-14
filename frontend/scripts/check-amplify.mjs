const { CLOUDPULSE_API_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL } = process.env;
if (!URL.canParse(NEXT_PUBLIC_SOCKET_URL) ||
    new URL(NEXT_PUBLIC_SOCKET_URL).origin !== NEXT_PUBLIC_SOCKET_URL ||
    !NEXT_PUBLIC_SOCKET_URL.startsWith("https://") ||
    new URL(NEXT_PUBLIC_SOCKET_URL).hostname === "localhost" ||
    NEXT_PUBLIC_API_URL !== NEXT_PUBLIC_SOCKET_URL + "/api/v1" ||
    CLOUDPULSE_API_URL !== NEXT_PUBLIC_API_URL) {
  throw new Error("Set NEXT_PUBLIC_SOCKET_URL to the HTTPS API origin and both API URLs to that origin plus /api/v1.");
}
