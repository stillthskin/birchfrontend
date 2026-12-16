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
      confirmContact: false, // true right after sign-in: ask the user to check their email and phone (not persisted)

      // { email, password } -> user. Throws with the server's message on failure.
      async login(credentials) {
        const { token, user } = await api.login(credentials);
        set({ token, user, confirmContact: true });
        return user;
      },

      logout() {
        set({ token: null, user: null, confirmContact: false });
      },

      // { email, phone, currentPassword? } -> updates the signed-in user (and token, if the server sends a new one).
      async updateProfile(f) {
        const { token, user } = await api.updateProfile(f);
        set({ ...(token ? { token } : {}), user: { ...get().user, ...user }, confirmContact: false });
      },
      dismissContact() { set({ confirmContact: false }); },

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
