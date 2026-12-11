import { createContext, useContext } from "react";

export type AuthenticatedUser = {
  userId: number;
  fullName: string;
  email: string;
  participationType: "LEARN" | "TEACH" | "BOTH";
};

export const AUTHENTICATED_USER_QUERY_KEY = ["auth", "me"] as const;

export type LoginCredentials = { email: string; password: string };
export type RegistrationDetails = LoginCredentials & {
  fullName: string;
  participationType: "LEARN" | "TEACH" | "BOTH";
};

export type AuthContextValue = {
  user: AuthenticatedUser | null;
  isRestoring: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthenticatedUser>;
  register: (details: RegistrationDetails) => Promise<void>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
