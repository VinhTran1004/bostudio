/**
 * @file frontend/src/api/axiosClient.js
 * @description Cấu hình Axios gọi RESTful API tới Backend Express.
 * Tự động gắn Header Authorization: Bearer <token> từ localStorage.
 */

import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

export const TOKEN_KEY = "bo_studio_token";
export const USER_KEY = "bo_studio_user";

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== "/dang-nhap" && currentPath !== "/dang-ky") {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        window.dispatchEvent(new Event("bo:auth-expired"));
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
