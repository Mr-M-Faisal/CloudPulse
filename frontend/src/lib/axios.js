import axios from "axios";

export const api = axios.create({ baseURL: "/api/v1", timeout: 15000 });

export function apiErrorMessage(error, fallback) {
  const message = error.response?.data?.message;
  return typeof message === "string" ? message : fallback;
}
