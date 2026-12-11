# How Exercise Sync Works

A plain-language explanation of how exercises move between the app and the server.

## The short version

- There are two kinds of exercises: **default** (built into the server) and **custom** (made by the user).
- The app always saves exercises **on the phone first**. The list you see comes from the phone's database.
- **Default exercises** are downloaded from the server and stored locally. No login needed.
- **Custom exercises** are downloaded from the server after login, and new ones are uploaded in the background.
- If you are not logged in, nothing custom is uploaded or downloaded. The app keeps working offline.
- Network work happens in the background. If it fails, the app logs the error and keeps the local copy.

## Two directions

| Direction | What happens | Needs login? |
| --- | --- | --- |
| Server → phone | Default and custom exercises are fetched and saved into the local `exercises` table. | Default: no. Custom: yes. |
| Phone → server | A newly added custom exercise is sent to the server in the background. | Yes |

## Pulling exercises from the server

Both pull functions live in `src/services/exercise-api.ts`.

### Default exercises

1. `fetchDefaultExercises()` calls `GET /api/exercises`.
2. The server returns one response with all default exercises.
3. Each one is converted to the app's `ExerciseItem` shape. The server's `uuid` becomes the local `id`, and `is_custom` is always `false`.
4. `upsertDefaultExercises()` saves them with `is_custom = 0`.

### Custom exercises

1. `fetchCustomExercises()` calls `GET /api/custom-exercises` **with the bearer token**.
2. That endpoint is paginated, so the function loops through every page until `meta.last_page` is reached.
3. `upsertCustomExercises()` saves them with `is_custom = 1`.

### When a pull runs

| Timing | Function | File |
| --- | --- | --- |
| App starts | `syncDefaultExercises()` | `src/app/_layout.tsx` |
| Exercise screens load | `syncDefaultExercises()` (already in-memory, so it runs once) | `src/hooks/use-exercises.ts` |
| User becomes signed in | `syncCustomExercises()` | `src/app/_layout.tsx` |

`syncDefaultExercises()` remembers its in-flight promise so repeated calls do not re-download.

## Adding a new custom exercise

1. The user fills in the form and taps **Add Exercise**.
2. `saveCustomExercise()` writes the exercise to the phone's database immediately, with a temporary id like `custom_1718000000000_ab12c`.
3. The screen calls `void uploadCustomExercise(exercise)`. Because of `void`, the app **does not wait** for the network — the user is taken back right away.
4. `uploadCustomExercise()` checks whether a login token exists.
   - **No token** → it stops. Guests only keep the local copy.
   - **Token exists** → it calls `createCustomExercise()`, which sends `POST /api/custom-exercises` with the name, note, type, categories, and track options.
5. If the upload succeeds, the server returns the saved exercise with its real `uuid`. `replaceCustomExercise()` swaps the temporary local record for the server version.
6. If the upload fails, the error is logged and the local exercise stays usable.

### Why the id is swapped

The server creates its own `uuid` for every custom exercise. If the app kept the temporary `custom_…` id, the next custom-exercise pull would see the same exercise under its `uuid` and store it a **second time**. Swapping the id after a successful upload keeps the local list and the server list in sync.

## The database write queue

### The problem

expo-sqlite can only run **one transaction per database connection at a time**. Exercise syncs can easily overlap:

- default sync starts when the app opens,
- custom sync starts after login,
- React StrictMode can run an effect twice in development,
- a background upload can finish while a sync is running.

When two of these tried to open a transaction, the second one failed with:

```
cannot start a transaction within a transaction
```

### The fix

`src/services/exercise-storage.ts` keeps a simple promise queue:

```ts
let writeQueue: Promise<unknown> = Promise.resolve();

function queueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.catch(() => undefined);
  return result;
}
```

Every transactional write (`upsertExercises` and `replaceCustomExercise`) runs through `queueWrite`. The queue is a **first-come, first-served line**: only one write runs at a time, and the next starts after the previous one finishes — success or failure. Network requests still run in parallel; only the `BEGIN … COMMIT` blocks are lined up.

#### The two pieces of state

1. **`writeQueue`** — a promise meaning "everything queued so far has finished." It starts already resolved (`Promise.resolve()`), so the line begins empty.
2. **`operation`** — the write you want to run, such as the `db.withTransactionAsync(...)` body.

#### What happens on each call

1. `writeQueue.then(operation, operation)` schedules `operation` to run **after the current tail** of the line settles. Passing `operation` as both the fulfilled and rejected handler means it runs whether the previous task succeeded or failed — a failure never stops the line.
2. `result` is *this* operation's own promise. It is returned to the caller, so the caller can still `await` it and see its success or error.
3. `writeQueue = result.catch(() => undefined)` moves the tail forward to this operation. The `.catch()` turns a rejected result into a resolved one **for the tail only**, so the queue stays usable after a failure. The caller's `result` is untouched and still rejects.

#### A timeline

If three writes arrive almost together (`A`, `B`, `C`):

```
call queueWrite(A)  → runs after [empty]  → A starts
call queueWrite(B)  → runs after A        → waits
call queueWrite(C)  → runs after B        → waits

A finishes → B starts → B finishes → C starts → C finishes
```

Without the queue, all three would call `BEGIN` on the same SQLite connection, and the second would throw the `cannot start a transaction within a transaction` error.

#### Important details

- **`result` vs `writeQueue`:** the caller gets `result` (may reject), while the queue tail is `result.catch(...)` (never rejects). That is how one failed write does not poison the next.
- **Scope:** the queue is a module-level variable in `src/services/exercise-storage.ts`, so it only serializes exercise writes. Other modules such as `schedule-storage.ts` have their own transactions and are not covered by it.
- **What is queued:** only `db.withTransactionAsync` blocks. Plain reads and single statements are not queued because they do not open a transaction.
- **`await getDb()` stays outside the queue:** opening the database is memoized and returns the same connection, so it does not need to be serialized.

## Where this lives in the code

| What | File |
| --- | --- |
| Server calls and response mapping | `src/services/exercise-api.ts` |
| Local database saving | `src/services/exercise-storage.ts` |
| Sync orchestration and background upload | `src/services/exercise-sync.ts` |
| Sync triggers | `src/app/_layout.tsx`, `src/hooks/use-exercises.ts` |
| Add form submit | `src/screens/add-exercise-screen.tsx` |

## Three things worth remembering

1. **Local first.** The phone database is the source of truth for what the user sees. Server calls only add to or refresh it.
2. **Only logged-in users touch the server.** Guests can create custom exercises, but those stay on that device.
3. **One transaction at a time.** All exercise database writes go through the queue so overlapping syncs cannot crash.
