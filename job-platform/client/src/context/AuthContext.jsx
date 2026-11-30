import { useEffect, useState } from "react";
import api, { setUnauthorizedHandler } from "../api/axios";
import { clearToken, getToken, setToken } from "../api/tokens";
import { AuthContext } from "./authContextInstance";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    const token = getToken();
    if (!token) {
      return () => setUnauthorizedHandler(undefined);
    }
    api
      .get("/auth/me")
      .then((res) => setUser(res.data.user))
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
    return () => setUnauthorizedHandler(undefined);
  }, []);

  const login = (token, user, rememberMe = false) => {
    setToken(token, rememberMe);
    setUser(user);
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
