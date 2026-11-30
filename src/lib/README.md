# Store

`createStore` (in `store.ts`) is a tiny wrapper around async data. It holds a value
in memory and lets the UI read it and react to changes.

## Why it exists

SQLite reads are async, but React needs a current value right away. `createStore`
keeps the latest loaded value so components can render instantly, then update when
the data arrives.

## The two pieces

### 1. `createStore(load, initialValue)` — in `src/lib/store.ts`

```ts
export const defaultExerciseStore = createStore<ExerciseItem[]>(loadDefaultExercises, []);
```

It gives you:

- `get()` — the current value (sync).
- `getSnapshot()` — same value, used by `useSyncExternalStore`.
- `subscribe(listener)` — register a callback; returns an unsubscribe function.
- `ensureLoaded()` / `refresh()` — run the async `load` and notify subscribers.
- `setValue(value)` — overwrite the value and notify subscribers.

### 2. `useSyncExternalStore` — in the hook (e.g. `use-exercises.ts`)

```ts
const defaultExercises = useSyncExternalStore(
  defaultExerciseStore.subscribe,
  defaultExerciseStore.getSnapshot
);
```

This makes the component re-render whenever the store notifies. That's all the
"reactivity" the store needs.

## How it flows for exercises

1. A hook subscribes to the store (`useSyncExternalStore`).
2. `ensureLoaded()` reads the exercises from SQLite once and stores the result.
3. Components render the in-memory value immediately.
4. When data changes (sync, save, delete), `setValue` / `refresh` notifies
   subscribers and the UI re-renders.
