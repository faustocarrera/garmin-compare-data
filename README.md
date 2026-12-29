# Workout compare

Compare two or more workouts from their FIT files: heart rate, pace or speed,
cadence and power, lined up by time or by distance.

Everything runs in your browser. There is no server and no login, and the files
never leave your computer.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

Then drop the files on the page. To try it, use the two in `samples/`: the same
indoor ride recorded by two watches.

## Get the FIT files

In Garmin Connect, open the activity and choose **Export File** (*Export
Original*) from the gear menu. You can drop the `.zip` as it is.

## Use it

- **Time / Distance** chooses how the workouts are lined up. Time leaves out pauses.
- **Move** over a chart to read the values on all of them.
- **Drag** to zoom. The averages and the splits follow the zoom; double-click to reset.

Compare the same kind of workout: a ride against a run says very little.

## Development

```sh
npm test
npm run build
```

FIT files are read with Garmin's official
[FIT JavaScript SDK](https://www.npmjs.com/package/@garmin/fitsdk), which has its own license.
