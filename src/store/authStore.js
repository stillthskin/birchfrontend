// Signed-in session: token and user, kept in localStorage so a reload stays signed in.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, configureAuth } from "../api/index.js";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      booting: true, // true until restore() has checked a saved session

      // { email, password } -> user. Throws with the server's message on failure.
      async login(credentials) {
        const { token, user } = await api.login(credentials);
        set({ token, user });
        return user;
      },

      logout() {
        set({ token: null, user: null });
      },

      // Run once on start: drop a saved token that has expired or the server rejects.
      async restore() {
        if (!get().token) return set({ booting: false });
        try {
          const user = await api.me();
          set({ user: { ...get().user, ...user } });
        } catch {
          set({ token: null, user: null });
        } finally {
          set({ booting: false });
        }
      },
    }),
    { name: "birch_auth", partialize: ({ token, user }) => ({ token, user }) },
  ),
);

// The API client reads the token from here, and a 401 signs the user out.
configureAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => useAuthStore.getState().logout(),
});
