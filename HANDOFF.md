# Power difference: Favero pedals vs Tacx Flow

**The Tacx Flow reads 57 W less than the Favero pedals on average: 79 W against
136 W, or 42% lower.**

One indoor ride on 30 July 2025, 1 h 02 min, recorded by two watches at the same
time. Both devices were calibrated.

> **To confirm:** the files don't say which watch recorded which device. This
> assumes Fenix 8 = Tacx Flow and Coros = Favero pedals. If it was the other way
> round, swap the two names everywhere below.

## Whole ride

| | Tacx Flow | Favero pedals | Difference |
|---|---|---|---|
| Average | 79 W | 136 W | +57 W |
| Maximum | 160 W | 278 W | +118 W |
| Seconds at 0 W | 33 | 0 | |

Difference is always Favero minus Tacx. It was between +38 and +86 W for 90% of
the ride.

## By power level

| Tacx reading | Time | Tacx average | Favero average | Difference | Over the Tacx |
|---|---|---|---|---|---|
| 0–50 W | 21:49 | 37 W | 92 W | +55 W | +151% |
| 50–100 W | 25:41 | 81 W | 127 W | +46 W | +56% |
| 100–150 W | 13:33 | 133 W | 212 W | +79 W | +59% |
| 150 W or more | 1:32 | 152 W | 237 W | +84 W | +55% |

## By steady block

| Minutes | Tacx | Favero | Difference |
|---|---|---|---|
| 1–5 | 39 W | 103 W | +65 W |
| 6–10 | 77 W | 126 W | +49 W |
| 11–15 | 116 W | 192 W | +76 W |
| 19–22 | 40 W | 95 W | +55 W |
| 24–32 | 142 W | 225 W | +83 W |
| 34–42 | 36 W | 84 W | +47 W |
| 45–62 | 83 W | 128 W | +45 W |

## What it means

- **They follow each other.** Power goes up and down together (correlation 0.94);
  the Tacx just reads lower.
- **It is not one fixed percentage.** The gap is 55–59% above 50 W, but 151% below.
- **It is not one fixed number of watts.** It goes from about +45 to +84 W.
- **The best straight line** is `Favero ≈ 1.21 × Tacx + 40 W`. It is still off by
  11 W on average, so use it as an estimate only.
- **The data can't say which one is right**, only how far apart they are.

## Limits

One ride, and few seconds above 150 W on the Tacx. Repeat it before relying on
the formula.

## Source

- Data: `samples/indoor_bike_fenix8.fit` and `samples/indoor_bike_coros.fit`,
  aligned by time from the start, without pauses.
- To get the numbers again: `npm start`, add the Fenix file first, then the Coros
  one, and use **Export JSON** on the power chart.
