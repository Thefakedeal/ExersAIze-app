# Mobile App Authentication

This guide describes how a mobile client (iOS, Android, or React Native) authenticates against the Exersaize API. It covers registration, login, logout, the current-user endpoint, and the authenticated routes, including token storage and error handling.

This document focuses on the client implementation flow.

## Overview

Authentication uses Laravel Sanctum personal access tokens:

1. The client registers or logs in and receives a plain-text access token.
2. The client stores the token securely and sends it as a bearer token on every authenticated request.
3. The client calls `POST /api/logout` to revoke the token when the user signs out.

There is no cookie or stateful (SPA) authentication. The token is the only credential the API accepts.

## Base URL

All requests are relative to the application URL in `APP_URL`. With the default local configuration:

```
http://localhost:8000/api
```

Send these headers on every request:

| Header          | Value                                          |
| --------------- | ---------------------------------------------- |
| `Accept`        | `application/json`                             |
| `Content-Type`  | `application/json` (requests with a body)      |
| `Authorization` | `Bearer <token>` (authenticated requests only) |

## Token storage

- The plain-text token is returned exactly once, at registration and login. The server stores only its SHA-256 hash and cannot return it again.
- Store the token in platform secure storage: the iOS Keychain or Android EncryptedSharedPreferences / Keystore-backed storage. Do not store it in plain `UserDefaults`, `SharedPreferences`, or logs.
- Treat the token like a password: never log it, and do not commit it to source control.
- Tokens do not expire by default (`sanctum.expiration` is `null`). They remain valid until the user logs out on that device or the token is deleted server-side.
- `POST /api/logout` revokes only the token used for that request. Tokens issued to the same user on other devices stay valid.

## Endpoints

### Register

`POST /api/register`

Creates a user, hashes the password, and returns an access token. No authentication is required.

#### Request parameters

| Field         | Type   | Required | Rules                                                                                                                                                                          |
| ------------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`        | string | Yes      | Maximum 255 characters                                                                                                                                                         |
| `email`       | string | Yes      | Valid email, maximum 255 characters, not already registered                                                                                                                    |
| `password`    | string | Yes      | Minimum 8 characters; in production, minimum 12 with mixed case, letters, numbers, symbols, and not found in known data breaches                                               |
| `device_name` | string | No       | Maximum 255 characters; stored as the token name. Defaults to `mobile`. Send the device identifier (e.g. `iPhone`, `Pixel 8`) so tokens issued per device can be distinguished |

#### Example request

```http
POST /api/register HTTP/1.1
Accept: application/json
Content-Type: application/json

{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "correct-horse-battery",
  "device_name": "iPhone"
}
```

#### Success response

`201 Created`

```json
{
  "message": "Registration successful.",
  "user": {
    "id": 1,
    "name": "Jane Doe",
    "email": "jane@example.com"
  },
  "token": "1|plain-text-token",
  "token_type": "Bearer"
}
```

#### Validation error

`422 Unprocessable Entity`

```json
{
  "message": "The email has already been taken.",
  "errors": {
    "email": ["The email has already been taken."]
  }
}
```

---

### Login

`POST /api/login`

Validates credentials and returns an access token. No authentication is required. Incorrect email or password returns the same generic error so the API does not reveal whether an account exists.

#### Request parameters

| Field         | Type   | Required | Rules                                                                  |
| ------------- | ------ | -------- | ---------------------------------------------------------------------- |
| `email`       | string | Yes      | Valid email, maximum 255 characters                                    |
| `password`    | string | Yes      | Non-empty string                                                       |
| `device_name` | string | No       | Maximum 255 characters; stored as the token name. Defaults to `mobile` |

#### Example request

```http
POST /api/login HTTP/1.1
Accept: application/json
Content-Type: application/json

{
  "email": "jane@example.com",
  "password": "correct-horse-battery",
  "device_name": "Pixel 8"
}
```

#### Success response

`200 OK`

```json
{
  "message": "Login successful.",
  "user": {
    "id": 1,
    "name": "Jane Doe",
    "email": "jane@example.com"
  },
  "token": "2|plain-text-token",
  "token_type": "Bearer"
}
```

#### Incorrect credentials

`401 Unauthorized`

```json
{
  "message": "The provided credentials are incorrect."
}
```

---

### Logout

`POST /api/logout`

Revokes the token used to authenticate the request. Requires a valid bearer token. The request has no body.

#### Example request

```http
POST /api/logout HTTP/1.1
Accept: application/json
Authorization: Bearer 2|plain-text-token
```

#### Success response

`200 OK`

```json
{
  "message": "Logged out successfully."
}
```

After a successful logout the client must discard the stored token immediately.

#### Missing or invalid token

`401 Unauthorized`

```json
{
  "message": "Unauthenticated."
}
```

---

### Current user

`GET /api/user`

Returns the authenticated user. Requires a valid bearer token.

The response is the raw user model with hidden fields removed; it is **not** wrapped in a `data` key and is not identical to the `user` object returned by register/login.

#### Example response

`200 OK`

```json
{
  "id": 1,
  "name": "Jane Doe",
  "email": "jane@example.com",
  "email_verified_at": null,
  "created_at": "2026-11-28T10:00:00.000000Z",
  "updated_at": "2026-11-28T10:00:00.000000Z"
}
```

The `password` and `remember_token` fields are never returned. Use this endpoint to restore a logged-in session on app launch when a stored token already exists.

## Authenticated routes

The following routes require the `Authorization: Bearer <token>` header and return `401 Unauthorized` when it is missing or invalid.

| Method   | Path                           | Purpose                                     |
| -------- | ------------------------------ | ------------------------------------------- |
| `POST`   | `/api/logout`                  | Revoke the current token                    |
| `GET`    | `/api/user`                    | Return the authenticated user               |
| `GET`    | `/api/custom-exercises`        | List the user's custom exercises            |
| `POST`   | `/api/custom-exercises`        | Create a custom exercise                    |
| `GET`    | `/api/custom-exercises/{uuid}` | Retrieve one of the user's custom exercises |
| `PUT`    | `/api/custom-exercises/{uuid}` | Update one of the user's custom exercises   |
| `DELETE` | `/api/custom-exercises/{uuid}` | Delete one of the user's custom exercises   |
| `GET`    | `/api/custom-routines`         | List the user's custom routines             |
| `POST`   | `/api/custom-routines`         | Create a custom routine                     |
| `GET`    | `/api/custom-routines/{uuid}`  | Retrieve one of the user's custom routines  |
| `PUT`    | `/api/custom-routines/{uuid}`  | Update one of the user's custom routines    |
| `DELETE` | `/api/custom-routines/{uuid}`  | Delete one of the user's custom routines    |

The public read-only routes `GET /api/exercises`, `GET /api/exercises/{uuid}`, `GET /api/routines`, and `GET /api/routines/{uuid}` do **not** require a token. Custom exercise and routine endpoints require a token but no staff permission; results and actions are always scoped to the authenticated user.

See [API.md](API.md) for the full request and response details of the custom exercise and routine endpoints.

## Error handling

| Status                      | Meaning                                                            | Client action                                                                                                 |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `401 Unauthorized`          | Missing, invalid, or revoked token; or incorrect login credentials | On login, show a credentials error. Elsewhere, clear the stored token and return the user to the login screen |
| `404 Not Found`             | Unknown resource, or a resource owned by another user              | Treat as "not found"; do not reveal cross-user data                                                           |
| `422 Unprocessable Entity`  | Validation failed                                                  | Map the `errors` object to form fields                                                                        |
| `500 Internal Server Error` | Unexpected server error                                            | Show a generic error message                                                                                  |

Validation errors use Laravel's default structure:

```json
{
  "message": "The email field is required. (and 1 more error)",
  "errors": {
    "email": ["The email field is required."],
    "password": ["The password field is required."]
  }
}
```

## Client implementation pattern

Use a single authenticated HTTP client that injects the token and handles `401` centrally. The following is pseudocode; adapt it to the platform's networking stack.

```text
let token = secureStore.read("access_token")

function authHeaders():
    if token is null:
        return { "Accept": "application/json" }
    return {
        "Accept": "application/json",
        "Authorization": "Bearer " + token
    }

function request(method, path, body):
    response = http.request(method, baseUrl + path, authHeaders(), body)

    if response.status == 401 and path != "/login":
        # Token expired or revoked. Sign the user out locally.
        secureStore.delete("access_token")
        token = null
        navigateToLogin()

    return response

function register(name, email, password, deviceName):
    response = request("POST", "/register", {
        "name": name,
        "email": email,
        "password": password,
        "device_name": deviceName
    })
    if response.status == 201:
        token = response.body.token
        secureStore.write("access_token", token)
    return response

function login(email, password, deviceName):
    response = request("POST", "/login", {
        "email": email,
        "password": password,
        "device_name": deviceName
    })
    if response.status == 200:
        token = response.body.token
        secureStore.write("access_token", token)
    return response

function logout():
    request("POST", "/logout")
    secureStore.delete("access_token")
    token = null

function restoreSession():
    if token is not null:
        response = request("GET", "/user")
        if response.status == 200:
            currentUser = response.body
```

## Session lifecycle

```text
app launch
  └─ restoreSession()          // GET /api/user if a token is stored
       ├─ 200  → stay signed in
       └─ 401  → clear token, show login

sign up / sign in
  └─ register() or login()     // store token, save user

authenticated request
  └─ send "Authorization: Bearer <token>"

sign out
  └─ logout()                  // POST /api/logout, then discard token
```
