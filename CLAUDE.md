# Workout compare

Local web app to compare workouts from FIT files. React + TypeScript + Vite,
all in the browser: no backend, no login, no uploads. Keep it that way.

## Commands

```sh
npm start                           # dev server, opens the browser
npm test                            # all tests, once
npx vitest run src/compare.test.ts  # one test file
npm run build                       # type check + build; there is no linter
```

Run `npm test` and `npm run build` before committing. For changes to the page,
also load both files from `samples/` in a browser: the tests don't cover the UI.

## How it fits together

```
.fit / .zip → activity.ts → compare.ts → metrics.ts → Chart.tsx, Tables.tsx
              parse         align,       units,       draw
                            average      format
```

| File | Role |
|---|---|
| `src/activity.ts` | FIT file → `Activity`. The only app file that uses the Garmin SDK |
| `src/compare.ts` | Shared grid, resampling, averages, splits. Pure functions |
| `src/metrics.ts` | Which metrics are shown, their units and formats |
| `src/Chart.tsx` | uPlot wrapper: crosshair, zoom, axis range |
| `src/Tables.tsx` | Summary and splits tables |
| `src/App.tsx` | State: files, axis, zoom |

To add a metric: `MetricKey` and `parseFit` in `activity.ts`, then `metricsFor`
in `metrics.ts`. The charts and tables pick it up.

## Rules for the data

- **Missing is `null`, never 0.** Zero is a real reading for power, cadence and speed.
- **Store what FIT gives, convert late.** `Activity` holds m/s, metres and seconds;
  km/h and pace exist only from `metrics.ts` on.
- **Running cadence is doubled** in `parseFit`: on foot, FIT counts one leg.
- **Time leaves out pauses**, using the timer stop/start events.
- **Averages come from the original samples** (`average`), never from the chart
  grid, so the charts and both tables agree. Speed is distance over time.
- **Gaps over 10 s are not interpolated** (`MAX_GAP_S`).

## Rules for the charts

- Zoom lives in `App` state and is passed to every chart. uPlot syncs only the crosshair.
- Keep `lines` memoized in `App`: a new array rebuilds every chart.
- An activity keeps its color slot when others are removed.
- Colors are the CSS variables in `style.css`, for light and dark. The order of
  the series colors keeps neighbors apart for color-blind readers: don't reorder.

## Files

- Never commit a personal FIT file: they hold GPS and health data. `.gitignore`
  blocks `*.fit` outside `samples/`.
- `samples/*.fit` are test fixtures, converted from the TCX files in `source/`.
  The app doesn't read TCX, on purpose.
- Tests build small FIT files with the SDK's `Encoder`: see `fit()` in `activity.test.ts`.
- The Garmin SDK is not open source: use it from npm, don't copy its code here.
