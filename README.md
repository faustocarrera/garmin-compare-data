# Workout compare

Compare two or more workouts from their FIT files: heart rate, pace or speed,
cadence and power, lined up by time or by distance.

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

## If something goes wrong

| Message or problem | Reason |
|---|---|
| `not a FIT file` | Another format, such as TCX or GPX. Export the FIT file instead |
| `no data points in the file` | A FIT file without a recording, such as a planned workout or a course |
| A chart is missing | None of the files has that data, such as power without a power meter |
| A line has gaps | The device recorded nothing there for more than 10 seconds |

## Development

```sh
npm test        # run the tests
npm run build   # check the types and build into dist/
```

FIT files are read with Garmin's official
[FIT JavaScript SDK](https://www.npmjs.com/package/@garmin/fitsdk), which has its own license.
