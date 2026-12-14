import axios from "axios";
import { env } from "../env";
import { attachResponseDecryption } from "./decrypt";
import { readStoredString } from "../storage";

const adminApi = axios.create({
  baseURL: env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
    // Tells the backend to encrypt responses with the membership key (see decrypt.ts)
    "x-encryption-scope": "membership",
  },
});

adminApi.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = readStoredString("adminToken");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Decrypt `{ _enc: true }` responses before any other response handling
attachResponseDecryption(adminApi);

adminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("adminUser");
      localStorage.removeItem("adminRole");

      if (!window.location.pathname.startsWith("/admin/login")) {
        window.location.href = "/admin/login";
      }
    }

    return Promise.reject(error);
  }
);

export default adminApi;
