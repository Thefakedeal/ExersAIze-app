export type AuthUser = {
  id: number;
  name: string;
  email: string;
};

/** Shape returned by `POST /api/register` and `POST /api/login`. */
export type AuthResponse = {
  message: string;
  user: AuthUser;
  token: string;
};

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
