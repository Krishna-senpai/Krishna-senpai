const fs = require("fs");
const https = require("https");
const path = require("path");

const USERNAME = process.env.GITHUB_USERNAME || "Krishna-senpai";
const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "assets", "isometric-streak-live.svg");
const README_FILE = path.join(ROOT, "README.md");
const CONTRIBUTIONS_URL = `https://github.com/users/${USERNAME}/contributions`;

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "isometric-streak-generator" } }, (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => { body += chunk; });
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`Request failed ${res.statusCode}: ${body.slice(0, 200)}`));
            return;
          }
          resolve(body);
        });
      })
      .on("error", reject);
  });
}

function parseContributionDays(html) {
  const dayPattern = /<td(?=[^>]*ContributionCalendar-day)(?=[^>]*data-date="([^"]+)")(?=[^>]*data-level="([^"]+)")[^>]*><\/td>\s*<tool-tip[^>]*>([\s\S]*?)<\/tool-tip>/g;
  const days = [];
  for (const match of html.matchAll(dayPattern)) {
    const tooltip = match[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const countMatch = tooltip.match(/([\d,]+)\s+contribution/);
    const count = countMatch ? Number(countMatch[1].replace(/,/g, "")) : 0;
    days.push({
      date: match[1],
      level: Number(match[2]),
      count
    });
  }
  if (!days.length) throw new Error("Could not parse GitHub contribution calendar.");
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function parseDate(key) {
  return new Date(`${key}T00:00:00Z`);
}

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonths(date, months) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function startOfWeek(date) {
  return addDays(date, -date.getUTCDay());
}

function monthName(date) {
  return date.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
}

function formatDay(date) {
  return `${monthName(date)} ${String(date.getUTCDate()).padStart(2, "0")}`;
}

function formatRange(start, end) {
  return `${formatDay(start)} - ${formatDay(end)}, ${end.getUTCFullYear()}`;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function computeStats(days) {
  let current = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (days[i].count > 0 || days[i].level > 0) current += 1;
    else break;
  }

  let best = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0 || day.level > 0) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }

  const total = days.reduce((sum, day) => sum + day.count, 0);
  const active = days.filter((day) => day.count > 0 || day.level > 0).length;
  const peak = days.reduce((bestDay, day) => (day.count > bestDay.count ? day : bestDay), days[0]);
  return { current, best, total, active, peak };
}

function towerHeight(count) {
  if (count <= 0) return 0;
  if (count >= 20) return 80;
  if (count >= 15) return 70;
  if (count >= 10) return 60;
  if (count >= 7) return 48;
  if (count >= 5) return 40;
  if (count >= 3) return 32;
  if (count >= 2) return 26;
  return 20;
}

function towerColors(count) {
  if (count >= 15) return ["#22d3ee", "#0891b2", "#164e63"];
  if (count >= 8)  return ["#38bdf8", "#0284c7", "#075985"];
  if (count >= 5)  return ["#818cf8", "#4f46e5", "#3730a3"];
  if (count >= 2)  return ["#a78bfa", "#7c3aed", "#5b21b6"];
  return ["#c4b5fd", "#8b5cf6", "#6d28d9"];
}

function renderTile(cx, by) {
  return `<polygon points="${cx},${by - 7} ${cx + 15},${by} ${cx},${by + 7} ${cx - 15},${by}" fill="#1e293b" stroke="#334155" stroke-width="0.9" opacity="0.9" />`;
}

function renderTower(day, position) {
  const { cx, by } = position;
  if (day.count <= 0) return renderTile(cx, by);

  const height = towerHeight(day.count);
  const topY = by - height;
  const [top, left, right] = towerColors(day.count);
  const label = String(day.count);
