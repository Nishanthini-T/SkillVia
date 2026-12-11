import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  AuthContext,
  AUTHENTICATED_USER_QUERY_KEY,
  type AuthenticatedUser,
  type LoginCredentials,
  type RegistrationDetails,
} from "@/lib/auth-context";
import { useNavigate } from "@tanstack/react-router";

import {
  apiRequest,
  AUTH_UNAUTHORIZED_EVENT,
  clearAccessToken,
  getAccessToken,
  storeAccessToken,
} from "@/lib/api";

type LoginResponse = AuthenticatedUser & { token: string; message: string };
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [clientReady, setClientReady] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const authGeneration = useRef(0);
  const userQuery = useQuery({
    queryKey: AUTHENTICATED_USER_QUERY_KEY,
    queryFn: ({ signal }) => apiRequest<AuthenticatedUser>("/users/me", { signal }),
    enabled: clientReady && hasToken,
    staleTime: 60_000,
    retry: false,
  });
  const user = userQuery.data ?? null;
  const isRestoring = !clientReady || (hasToken && userQuery.isPending);

  useEffect(() => {
    setHasToken(Boolean(getAccessToken()));
    setClientReady(true);
  }, []);

  const logout = useCallback(() => {
    authGeneration.current += 1;
    void apiRequest<void>("/users/logout", { method: "POST", notifyUnauthorized: false }).catch(
      () => {},
    );
    clearAccessToken();
    queryClient.clear();
    setHasToken(false);
  }, [queryClient]);

  useEffect(() => {
    const onUnauthorized = () => {
      authGeneration.current += 1;
      clearAccessToken();
      queryClient.clear();
      setHasToken(false);
      void navigate({ to: "/login" });
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized);
  }, [navigate, queryClient]);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      const result = await apiRequest<LoginResponse>("/users/login", {
        method: "POST",
        authenticated: false,
        body: JSON.stringify(credentials),
      });
      queryClient.clear();
      storeAccessToken(result.token);
      const generation = ++authGeneration.current;
      try {
        const currentUser = await apiRequest<AuthenticatedUser>("/users/me");
        if (generation !== authGeneration.current || getAccessToken() !== result.token) {
          throw new Error("Sign-in was cancelled before the account could be restored.");
        }
        queryClient.setQueryData(AUTHENTICATED_USER_QUERY_KEY, currentUser);
        setHasToken(true);
        return currentUser;
      } catch (error) {
        if (getAccessToken() === result.token) {
          clearAccessToken();
          setHasToken(false);
          queryClient.clear();
        }
        throw error;
      }
    },
    [queryClient],
  );

  const register = useCallback(async (details: RegistrationDetails) => {
    await apiRequest<string>("/users/register", {
      method: "POST",
      authenticated: false,
      body: JSON.stringify(details),
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, isRestoring, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
