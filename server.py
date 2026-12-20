"""Lapline dashboard using publicly hosted historical tif1 data."""
from pathlib import Path

import numpy as np
import pandas as pd
import tif1
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
app = FastAPI(title="Lapline historical telemetry")


def fmt_lap(seconds):
    minutes, remainder = divmod(seconds, 60)
    return f"{int(minutes)}:{remainder:06.3f}"


def select_lap(session, code, number):
    laps = session.laps.pick_drivers(code)
    if laps.empty:
        raise HTTPException(404, f"No laps found for {code} in this session.")
    if number == "fastest":
        lap = laps.pick_fastest()
    else:
        matches = laps[laps["LapNumber"] == int(number)]
        if matches.empty:
            raise HTTPException(404, f"{code} has no lap {number}. Try Fastest lap.")
        lap = matches.iloc[0]
    if lap is None or pd.isna(lap["LapTime"]):
        raise HTTPException(404, f"No timed lap found for {code}.")
    return lap


@app.get("/api/compare")
def compare(year: int = Query(2021, ge=2018, le=2100),
            event: str = "Abu Dhabi", session: str = "R",
            driver_a: str = "VER", driver_b: str = "HAM", lap: str = "fastest"):
    a, b = driver_a.strip().upper(), driver_b.strip().upper()
    if a == b or not all(len(c) == 3 and c.isalpha() for c in (a, b)):
        raise HTTPException(400, "Enter two different three-letter driver codes.")
    if lap != "fastest" and (not lap.isdigit() or int(lap) < 1):
        raise HTTPException(400, "Choose fastest or a positive lap number.")
    try:
        data = tif1.get_session(year, int(event) if event.isdigit() else event, session)
        laps = {c: select_lap(data, c, lap) for c in (a, b)}
        raw = {}
        for c in (a, b):
            tel = laps[c].get_telemetry().add_distance()
            d = tel["Distance"].to_numpy(dtype=float)
            t = (tel["Time"] - tel["Time"].iloc[0]).dt.total_seconds().to_numpy(dtype=float)
            raw[c] = {"d": d, "t": t, "x": tel["X"].to_numpy(dtype=float),
                      "y": tel["Y"].to_numpy(dtype=float), "s": tel["Speed"].to_numpy(dtype=float)}
            if len(d) < 2 or not all(np.isfinite(v).all() for v in raw[c].values()):
                raise HTTPException(422, f"Incomplete telemetry for {c}.")
        length = min(raw[c]["d"][-1] for c in (a, b))
        if length <= 500:
            raise HTTPException(422, "Not enough lap telemetry to compare.")
        grid = np.linspace(0, length, 700)
        traces = {}
        times = {}
        for c in (a, b):
            r = raw[c]
            traces[c] = {key: np.interp(grid, r["d"], r[src])
                         for key, src in (("x", "x"), ("y", "y"), ("speed", "s"))}
            times[c] = np.interp(grid, r["d"], r["t"])
        gap = times[b] - times[a]
        diff = laps[b]["LapTime"].total_seconds() - laps[a]["LapTime"].total_seconds()
        window = max(1, int(500 / (length / (len(grid) - 1))))
        dg = gap[window:] - gap[:-window]
        gain_index = int(np.argmax(np.abs(dg)))
        gain_driver = a if dg[gain_index] >= 0 else b
        drivers = [{"code": c, "lap": int(laps[c]["LapNumber"]),
                    "lapTime": fmt_lap(laps[c]["LapTime"].total_seconds()),
                    "compound": str(laps[c]["Compound"]),
                    "topSpeed": int(raw[c]["s"].max()), "position": pos}
                   for c, pos in ((a, "A"), (b, "B"))]
        return {
            "title": f"{year} {event}: {a} vs {b}", "demo": False,
            "source": "TracingInsights / tif1", "circuit": event, "session": session,
            "year": year, "length": int(length), "grid": grid.round().tolist(),
            "speed": {c: traces[c]["speed"].round(1).tolist() for c in (a, b)},
            "trace": {c: {k: v.round(1).tolist() for k, v in traces[c].items()} for c in (a, b)},
            "gap": gap.round(3).tolist(), "drivers": drivers,
            "winner": a if diff >= 0 else b, "diff": round(abs(diff), 3),
            "gain": {"driver": gain_driver, "seconds": round(abs(float(dg[gain_index])), 3),
                     "from": int(grid[gain_index]), "to": int(grid[gain_index + window])},
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, f"Could not load historical telemetry: {exc}") from exc


@app.get("/")
def index():
    return FileResponse(WEB / "index.html")


app.mount("/assets", StaticFiles(directory=WEB), name="assets")
