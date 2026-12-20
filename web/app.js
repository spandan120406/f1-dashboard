const colors = { a: "#27f4d2", b: "#ff5a5f", grid: "#262629", yellow: "#ffd21f", text: "#a6a6a1" };

const $ = (id) => document.getElementById(id);
const form = $("compareForm");

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("visible"), 4200);
}

function svgElement(name, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

function scale(value, domainMin, domainMax, rangeMin, rangeMax) {
  if (domainMax === domainMin) return rangeMin;
  return rangeMin + ((value - domainMin) / (domainMax - domainMin)) * (rangeMax - rangeMin);
}

function clearSvg(svg) { while (svg.firstChild) svg.removeChild(svg.firstChild); }

function drawAxes(svg, width, height, margins, yMin, yMax, xMax, yLabel) {
  const plotW = width - margins.left - margins.right;
  const plotH = height - margins.top - margins.bottom;
  for (let i = 0; i <= 4; i++) {
    const y = margins.top + (plotH * i) / 4;
    svg.appendChild(svgElement("line", { x1: margins.left, x2: width - margins.right, y1: y, y2: y, stroke: colors.grid, "stroke-width": 1 }));
    const value = Math.round(yMax - ((yMax - yMin) * i) / 4);
    const text = svgElement("text", { x: margins.left - 10, y: y + 3, fill: colors.text, "font-size": 9, "text-anchor": "end" });
    text.textContent = value;
    svg.appendChild(text);
  }
  for (let i = 0; i <= 5; i++) {
    const x = margins.left + (plotW * i) / 5;
    const text = svgElement("text", { x, y: height - 9, fill: colors.text, "font-size": 9, "text-anchor": i === 0 ? "start" : i === 5 ? "end" : "middle" });
    text.textContent = i === 5 ? `${Math.round(xMax / 1000)} km` : `${Math.round((xMax * i) / 5 / 100) * 0.1} km`;
    svg.appendChild(text);
  }
  if (yLabel) {
    const label = svgElement("text", { x: 12, y: margins.top + 1, fill: colors.text, "font-size": 8, "text-anchor": "start" });
    label.textContent = yLabel;
    svg.appendChild(label);
  }
}

function pathFor(grid, values, margins, width, height, yMin, yMax) {
  const plotW = width - margins.left - margins.right;
  const plotH = height - margins.top - margins.bottom;
  const xMax = grid[grid.length - 1];
  return values.map((value, i) => {
    const x = margins.left + (grid[i] / xMax) * plotW;
    const y = margins.top + ((yMax - value) / (yMax - yMin)) * plotH;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

function drawSpeedChart(data) {
  const svg = $("speedChart");
  clearSvg(svg);
  const rect = svg.getBoundingClientRect();
  const width = Math.max(rect.width, 300);
  const height = Math.max(rect.height, 220);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const margins = { left: 46, right: 18, top: 14, bottom: 36 };
  const all = [...data.speed[data.drivers[0].code], ...data.speed[data.drivers[1].code]];
  const yMin = Math.floor((Math.min(...all) - 20) / 20) * 20;
  const yMax = Math.ceil((Math.max(...all) + 20) / 20) * 20;
  drawAxes(svg, width, height, margins, yMin, yMax, data.length, "KM/H");

  data.drivers.forEach((driver, index) => {
    const path = svgElement("path", {
      d: pathFor(data.grid, data.speed[driver.code], margins, width, height, yMin, yMax),
      fill: "none",
      stroke: index === 0 ? colors.a : colors.b,
      "stroke-width": index === 0 ? 2.8 : 1.8,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
    });
    svg.appendChild(path);
  });

  const hoverLine = svgElement("line", { y1: margins.top, y2: height - margins.bottom, stroke: "#77777b", "stroke-width": 1, "stroke-dasharray": "3 4", opacity: 0 });
  svg.appendChild(hoverLine);
  const overlay = svgElement("rect", { x: margins.left, y: margins.top, width: width-margins.left-margins.right, height: height-margins.top-margins.bottom, fill: "transparent" });
  svg.appendChild(overlay);

  overlay.addEventListener("mousemove", (event) => {
    const bounds = svg.getBoundingRect?.() || svg.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const plotW = width - margins.left - margins.right;
    const ratio = Math.max(0, Math.min(1, (x - margins.left) / plotW));
    const index = Math.round(ratio * (data.grid.length - 1));
    const pointX = margins.left + (data.grid[index] / data.length) * plotW;
    hoverLine.setAttribute("x1", pointX); hoverLine.setAttribute("x2", pointX); hoverLine.setAttribute("opacity", 1);
    const tooltip = $("speedTooltip");
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(width - 140, Math.max(8, pointX + 8))}px`;
    tooltip.style.top = "18px";
    tooltip.innerHTML = `<b>${Math.round(data.grid[index])} m</b><br>${data.drivers[0].code} ${Math.round(data.speed[data.drivers[0].code][index])} km/h<br>${data.drivers[1].code} ${Math.round(data.speed[data.drivers[1].code][index])} km/h`;
  });
  overlay.addEventListener("mouseleave", () => { hoverLine.setAttribute("opacity", 0); $("speedTooltip").hidden = true; });
}

function drawGapChart(data) {
  const svg = $("gapChart");
  clearSvg(svg);
  const rect = svg.getBoundingClientRect();
  const width = Math.max(rect.width, 300);
  const height = Math.max(rect.height, 150);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const margins = { left: 46, right: 18, top: 8, bottom: 28 };
  const absMax = Math.max(0.5, ...data.gap.map(Math.abs));
  const yMin = -absMax; const yMax = absMax;
  drawAxes(svg, width, height, margins, yMin, yMax, data.length, "S");
  const plotW = width-margins.left-margins.right;
  const plotH = height-margins.top-margins.bottom;
  const zeroY = margins.top + ((yMax - 0)/(yMax-yMin))*plotH;
  svg.appendChild(svgElement("line", { x1:margins.left, x2:width-margins.right, y1:zeroY, y2:zeroY, stroke:"#77777b", "stroke-width":1 }));
  const path = svgElement("path", { d:pathFor(data.grid, data.gap, margins, width, height, yMin, yMax), fill:"none", stroke:colors.yellow, "stroke-width":1.8 });
  svg.appendChild(path);
}

function drawTrackMap(data, selectedCode) {
  const svg = $("trackMap");
  clearSvg(svg);
  const rect = svg.getBoundingClientRect();
  const width = Math.max(rect.width, 220);
  const height = Math.max(rect.height, 220);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const trace = data.trace[selectedCode];
  const xs = trace.x, ys = trace.y;
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const pad = 16;
  const scaleX = (width - pad*2)/(xMax-xMin);
  const scaleY = (height - pad*2)/(yMax-yMin);
  const s = Math.min(scaleX, scaleY);
  const ox = (width - (xMax-xMin)*s)/2;
  const oy = (height - (yMax-yMin)*s)/2;
  const points = xs.map((x,i)=>({x:ox+(x-xMin)*s,y:oy+(ys[i]-yMin)*s,speed:trace.speed[i]}));
  const palette = ["#351b9e","#2966e8","#18c8c8","#76dc49","#ffd21f","#ff7a1a","#ff2d3d"];
  const minSpeed = 70, maxSpeed = 346;
  for (let i=1;i<points.length;i++) {
    const avg=(points[i-1].speed+points[i].speed)/2;
    const ratio=Math.max(0,Math.min(1,(avg-minSpeed)/(maxSpeed-minSpeed)));
    const colorIndex=Math.min(palette.length-1,Math.floor(ratio*(palette.length-1)));
    svg.appendChild(svgElement("line",{x1:points[i-1].x,y1:points[i-1].y,x2:points[i].x,y2:points[i].y,stroke:palette[colorIndex],"stroke-width":5,"stroke-linecap":"round"}));
  }
  svg.appendChild(svgElement("circle",{cx:points[0].x,cy:points[0].y,r:5,fill:"#fff"}));
}

function updateSummary(data) {
  const [a,b] = data.drivers;
  $("eventName").textContent = `${data.year} ${data.circuit} ${data.session}`;
  $("driverACode").textContent = a.code;
  $("driverBCode").textContent = b.code;
  $("driverATime").textContent = a.lapTime;
  $("driverBTime").textContent = b.lapTime;
  $("driverALap").textContent = a.lap;
  $("driverBLap").textContent = b.lap;
  $("driverATyre").textContent = a.compound;
  $("driverBTyre").textContent = b.compound;
  $("driverASpeed").textContent = `${a.topSpeed}`;
  $("driverBSpeed").textContent = `${b.topSpeed}`;
  $("deltaLabel").textContent = `${data.winner} leads`;
  $("deltaTime").textContent = `+${data.diff.toFixed(3)} s`;
  document.querySelectorAll(".legend span").forEach((span,index)=>{ span.innerHTML = `<i class="${index===0?'legend-a':'legend-b'}"></i>${index===0?a.code:b.code}`; });
  $("mapToggle").innerHTML = `${a.code} <span>⌄</span>`;
  $("gainDriver").textContent = data.gain.driver;
  $("gainSeconds").textContent = `+${data.gain.seconds.toFixed(3)} s`;
  $("gainFrom").textContent = `${data.gain.from.toLocaleString()} m`;
  $("gainTo").textContent = `${data.gain.to.toLocaleString()} m`;
  $("sourceText").textContent = data.source;
}

let currentData = null;
async function loadComparison(event) {
  event?.preventDefault?.();
  const button = $("compareButton");
  button.disabled = true;
  button.querySelector("span").textContent = "Loading";
  const params = new URLSearchParams({
    year: $("year").value,
    event: $("event").value,
    session: $("session").value,
    driver_a: $("driverA").value,
    driver_b: $("driverB").value,
    lap: $("lap").value,
  });
  try {
    const response = await fetch(`/api/compare?${params}`);
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || "Could not load the session");
    }
    currentData = await response.json();
    updateSummary(currentData);
    drawSpeedChart(currentData);
    drawGapChart(currentData);
    drawTrackMap(currentData, currentData.drivers[0].code);
    if (currentData.demo) showToast("FastF1 was unavailable. Synthetic Abu Dhabi demo data is shown.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Compare laps";
  }
}

form.addEventListener("submit", loadComparison);
$("themeButton").addEventListener("click", () => document.body.classList.toggle("high-contrast"));
$("mapToggle").addEventListener("click", () => {
  if (!currentData) return;
  const codes = currentData.drivers.map(d=>d.code);
  const current = $("mapToggle").textContent.trim().replace("⌄","");
  const next = current === codes[0] ? codes[1] : codes[0];
  $("mapToggle").innerHTML = `${next} <span>⌄</span>`;
  drawTrackMap(currentData, next);
});

window.addEventListener("resize", () => {
  if (!currentData) return;
  drawSpeedChart(currentData);
  drawGapChart(currentData);
  drawTrackMap(currentData, $("mapToggle").textContent.trim().replace("⌄",""));
});

loadComparison();
