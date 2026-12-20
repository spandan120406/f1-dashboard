# F1 Dashboard · Lapline

Compare two drivers' historical F1 laps using publicly hosted TracingInsights data via tif1. No F1 TV subscription or F1 login is required. Internet access is needed for uncached data. Coverage begins in 2018 and depends on published files.

## Dashboard preview

![Lapline comparing Leclerc and Norris at Monaco 2024](docs/dashboard.png)

## Start on macOS

Use Python 3.11 or newer. In Terminal, change to this extracted folder, then run

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 8001
```

Open http://127.0.0.1:8001 in your browser. Keep Terminal open. If port 8001 is busy, use 8002 in both places. Stop with Control+C.

## Try a comparison

Start with year 2021, Grand Prix Abu Dhabi, Race, VER and HAM, and lap `fastest`. Click Compare laps. Then try 2022, Bahrain, Race, LEC and VER. Enter a positive lap number to compare that lap for both drivers if available. Driver codes must match the session. The first request may take time while files download.

The dashboard shows speed, time delta, a speed-coloured map and the largest change over a 500 m window. Positive gap means driver A reached that distance sooner in the selected lap. Fastest laps can come from different laps and do not represent the live race gap.

## Command line

```bash
python compare.py 2021 "Abu Dhabi" R VER HAM
python compare.py 2022 Bahrain R LEC VER
```

Plots are written to `out/`. Use `--lap 5` for a specific lap or `--out myplots` to change the output directory.

## Troubleshooting

If a session is unavailable, try another published race and check your internet connection. No synthetic data is substituted. For installation errors, check `python3 --version`; tif1 requires Python 3.11 or newer. The dashboard uses tif1's cache. Historical data is not live timing. This independent project is not affiliated with Formula 1.

Data source: https://github.com/TracingInsights/tif1

## Credits

Adapted from [Dylan Tombs’ F1 comparison project](https://github.com/DylanTombs/data-science-projects/tree/main/f1). Historical data is provided by [TracingInsights](https://github.com/TracingInsights/tif1).

## Photo credit

The header uses [2022 Red Bull RB18](https://commons.wikimedia.org/wiki/File:2022_Red_Bull_RB18.jpg) by Calreyn88, dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The image was resized and cropped for display. It is an archive illustration and does not change with the selected session.
