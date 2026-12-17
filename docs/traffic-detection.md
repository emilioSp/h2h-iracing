# How Traffic Is Detected

Traffic shows cars from faster classes up to two seconds behind you on track. It stays hidden during Lone Qualify and while you are on pit road. Cars on pit road are
excluded.

## Which classes are faster?

Traffic uses iRacing's relative class speed (`CarClassRelSpeed`). Only cars with a higher value than yours qualify. This compares classes, not individual drivers or their
current speed.

For example, in a multiclass session at Watkins Glen:

| Your class | Relative speed | Classes that trigger warnings |
| ---------- | -------------- | ----------------------------- |
| GT3        | 52             | LMP2 and GTP                  |
| LMP2       | 150            | GTP                           |
| GTP        | 179            | None                          |

A GTP can trigger a warning for an LMP2 even if their estimated lap times differ by only two seconds. If iRacing gives every car the same relative speed, Traffic stays
hidden.

## How close is the car?

Traffic checks track position, including across the start/finish line. It measures the gap using the approaching car's [reference lap](gap-calculation.md) once the car
has completed at least two laps and a reference is available. Otherwise, it multiplies the fraction of a lap between you by that car's estimated lap time. Without either
timing source, the car is omitted.

The gap tells you how far behind the car is in seconds, not how long until it catches you. Rows move up as cars get closer. When rows overlap, the nearest car is drawn on
top.

## Reading a row

`3  P217  Sam Carter  A 3.51  3120  0.4`

Sam Carter is third in class and 0.4 seconds behind you. A dash means iRacing has not reported a class position. The yellow label is the last word of iRacing's short
class name: `Dallara P217` becomes `P217`, while `GTP` stays `GTP`. The badge shows license, safety rating and iRating.
