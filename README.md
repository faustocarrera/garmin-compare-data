# Workout compare

Compare two or more workouts from their FIT files: heart rate, pace or speed,
cadence and power, lined up by time, distance or clock.

Everything runs in your browser. There is no login, and the files never leave
your computer.

## Install

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/faustocarrera/garmin-compare-data.git
cd garmin-compare-data
npm install
```

## Run

```sh
npm start
```

The page opens at <http://localhost:5173>. Press `Ctrl+C` in the terminal to stop it.

## Compare workouts

1. **Get the files.** In Garmin Connect, open each activity and choose
   **Export File** from the gear menu. For other brands, export the FIT file
   from their app.
2. **Drop them on the page**, up to 8. The `.zip` from Garmin Connect works as it is.
3. **Choose how to line them up**, with the switch above the charts:

   | Align by | Good for |
   |---|---|
   | Time | The same workout or intervals. Pauses are left out |
   | Distance | The same route or race distance |
   | Clock | One workout recorded by several devices, started at different moments |

   Clock needs recordings that overlap, and trusts the clock of each device. Two
   devices can be a few seconds apart: if Time gives a higher `correlation` in the
   export, use Time.

4. **Read the charts:**

   | Action | Result |
   |---|---|
   | Move over a chart | Values at that point, on all the charts |
   | Drag on a chart | Zoom. The averages and splits follow |
   | Double-click | Reset the zoom |
   | Open *Splits as a table* | Averages for each slice of the visible part |

To try it without your own files, drop the two in `samples/`: the same indoor
ride recorded by two watches.

Compare the same kind of workout: a ride against a run says very little.

## Export a comparison as JSON

With exactly two activities on the page, each chart has an **Export JSON**
button. It saves what the chart shows, with the same alignment and zoom. For
example, two power meters on the same ride:

```json
{
  "metric": "power",
  "unit": "W",
  "alignedBy": "time",
  "range": { "from": 0, "to": 3755 },
  "reference": "indoor_bike_fenix8",
  "comparedWith": "indoor_bike_coros",
  "summary": {
    "averages": [78.67, 135.76],
    "difference": 57.09,
    "differencePercent": 72.56,
    "correlation": 0.94
  },
  "bands": [
    { "from": 50, "to": 100, "points": 1541, "averages": [81.42, 126.92], "difference": 45.5, "differencePercent": 55.88 }
  ],
  "points": [
    { "at": 0, "values": [40, 118], "difference": 78 }
  ]
}
```

| Field | Meaning |
|---|---|
| `reference` | The activity you added first. In every pair of numbers it comes first |
| `difference` | The other activity minus the reference |
| `correlation` | 1 when both go up and down together, even if one always reads higher |
| `bands` | The difference at each level of the reference, such as every 50 W |
| `points` | Every second, or every 10 m. `null` is a missing reading |
| `from`, `to`, `at` | Seconds or metres from the start, or a UTC date when aligned by clock |

Pace is in seconds per km.

## If something goes wrong

| Message or problem | Reason |
|---|---|
| `not a FIT file` | Another format, such as TCX or GPX. Export the FIT file instead |
| `no data points in the file` | A FIT file without a recording, such as a planned workout or a course |
| A chart is missing | None of the files has that data, such as power without a power meter |
| *Clock* is disabled | The activities were not recorded at the same moment |
| *Export JSON* is disabled | There are not exactly two activities on the page |
| A line has gaps | The device recorded nothing there for more than 10 seconds |

## Development

```sh
npm test        # run the tests
npm run build   # check the types and build into dist/
```

FIT files are read with Garmin's official
[FIT JavaScript SDK](https://www.npmjs.com/package/@garmin/fitsdk), which has its own license.
