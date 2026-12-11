# Client-side authentication

How the app implements the flow in [`auth-imp.md`](auth-imp.md): registration,
login, logout, session restore, guest vs. authenticated requests, and the
response cache.

## Files

| Concern               | File                                              |
| --------------------- | ------------------------------------------------- |
| Auth types            | `src/types/auth.ts`                               |
| Token storage         | `src/services/auth-storage.ts`                    |
| HTTP client + cache   | `src/services/api-client.ts`                      |
| Auth API calls        | `src/services/auth-api.ts`                        |
| Auth state (React)    | `src/providers/auth-provider.tsx`                 |
| Register / login UI   | `src/screens/auth-screen.tsx` + `src/app/auth.tsx` |
| Route gating          | `src/app/_layout.tsx`                             |
| Logout in settings    | `src/screens/settings-screen.tsx`                 |

## Token storage

The access token is stored with `expo-secure-store`:

- **iOS** — Keychain.
- **Android** — Keystore-backed encrypted store.
- **Web** — AsyncStorage (SecureStore is unavailable on web).

The token is written once at register/login, read on launch to restore the
session, and deleted on logout or when a stored token turns out to be invalid.
It is never logged.

> `expo-secure-store` is a native module. After adding it, rebuild the dev
> client (`npx expo run:ios` / `npx expo run:android`, or
> `eas build --profile development`); Expo Go does not bundle it.

## HTTP client — `fetchApi`

`src/services/api-client.ts` exports one function:

```ts
fetchApi<T>(path, options?): Promise<T>
```

Options (all optional):

| Option          | Default | Meaning                                            |
| --------------- | ------- | -------------------------------------------------- |
| `method`        | `'GET'` | `'GET'` \| `'POST'` \| `'PUT'` \| `'DELETE'`       |
| `body`          | —       | JSON-serialized request body.                      |
| `authenticated` | `false` | Attach the stored bearer token (guest when false). |
| `cache`         | `true`  | Cache `GET` responses (ignored for other methods). |

Examples:

```ts
// Guest request, cached for 5 minutes.
const exercises = await fetchApi<{ data: Exercise[] }>('/api/exercises');

// Authenticated request.
const mine = await fetchApi<Exercise[]>('/api/custom-exercises', {
  authenticated: true,
});

// Authenticated, no caching.
const me = await fetchApi<User>('/api/user', { authenticated: true, cache: false });
```

`path` is prefixed with `API_BASE_URL` (from `src/constants/api.ts`). The client
always sends `Accept: application/json`.

### Errors

Non-2xx responses throw `ApiError` with `status` and `message`. The `message`
comes from the response's `message` field (e.g. "The provided credentials are
incorrect."), or a generic "Request failed (<status>)" fallback.

### Cache

Successful `GET` responses are cached in memory for 5 minutes, keyed by
`method:guest|user:path` so guest and authenticated results never collide.
`clearCache()` empties the cache and is called on logout.

## Auth state — `useAuth`

`src/providers/auth-provider.tsx` exposes:

| Value                          | Type                                              |
| ------------------------------ | ------------------------------------------------- |
| `status`                       | `'loading' \| 'authenticated' \| 'unauthenticated'` |
| `user`                         | `AuthUser \| null`                                |
| `skipped`                      | `boolean`                                         |
| `login(email, password)`       | `Promise<void>`                                   |
| `register(name, email, password)` | `Promise<void>`                                |
| `logout()`                     | `Promise<void>`                                   |
| `skip()`                       | `void`                                            |

On launch the provider reads the stored token and calls `GET /api/user`:

- `200` → `status: 'authenticated'`.
- missing token / error → token discarded, `status: 'unauthenticated'`.

A `401` on the restore request (revoked/expired token) is caught here and signs
the user out.

## Route gating

`src/app/_layout.tsx` wraps the app in a root `Stack` and protects the `(tabs)`
group:

```tsx
const showApp = status === 'authenticated' || skipped;

<Stack.Protected guard={showApp} redirectTo="/auth">
  <Stack.Screen name="(tabs)" />
</Stack.Protected>
<Stack.Screen name="auth" />
```

- Not signed in and not skipped → `/auth` is shown.
- Signed in **or** skipped → the tabs are accessible.
- Signing out while inside the tabs returns to `/auth` automatically.

The tabs live in `src/app/(tabs)/` (a route group; URLs like `/`, `/session`,
and `/settings` are unchanged).

## Auth screen

`src/app/auth.tsx` renders `AuthScreen`: a single form with a "Sign up" / "Log
in" toggle and inline error messages. "Skip for now" calls `skip()` and dismisses
the screen; `skipped` is in-memory only, so the prompt returns next launch.

## Logout in settings

`src/screens/settings-screen.tsx` shows an "Account" section:

- **Signed in** — name and email plus a "Log out" button.
- **Signed out** — a "Sign in" row that opens `/auth`.

`logout()` calls `POST /api/logout`, then discards the token and clears the
cache whether or not the server call succeeded.
