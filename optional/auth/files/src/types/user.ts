export type UserRole = "admin" | "user";

export interface User {
  id: number;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}
