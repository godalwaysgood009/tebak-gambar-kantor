"use strict";

const byId = (id) => document.getElementById(id);
const refresh = byId("refresh-board");
const cacheKey = "tebak-gambar-kantor-leaderboard-v1";
let displayed = null;

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && Array.isArray(saved.rows) && saved.rows.every((entry) => entry &&
        typeof entry.name === "string" && Number.isFinite(entry.postedAt) &&
        Number.isSafeInteger(entry.durationMs) && entry.durationMs >= 0 &&
        Number.isInteger(entry.score) && Number.isInteger(entry.rank))) {
      return saved.rows;
    }
  } catch {
    // The shared leaderboard is still available if browsing storage is disabled.
  }
  return null;
}

function render(rows) {
  displayed = rows;
  byId("board-count").textContent = rows.length + " peserta";
  byId("board-table").hidden = !rows.length;
  byId("board-empty").hidden = Boolean(rows.length);
  byId("board-rows").replaceChildren(...rows.map((entry) => {
    const row = document.createElement("tr");
    row.dataset.top = String(entry.rank === 1);
    const badge = document.createElement("span");
    badge.className = "rank-badge";
    badge.textContent = entry.rank;
    const time = document.createElement("time");
    time.dateTime = new Date(entry.postedAt).toISOString();
    time.textContent = TimedQuiz.formatTimestamp(entry.postedAt);
    const values = [badge, entry.name, entry.score + " / " + QuizLeaderboard.questionCount,
      QuizLeaderboard.formatDuration(entry.durationMs), time];
    for (const value of values) {
      const cell = document.createElement("td");
      cell.append(value);
      row.append(cell);
    }
    return row;
  }));
}

async function refreshBoard(manual = false) {
  if (refresh.disabled) return;
  refresh.disabled = true;
  byId("board-status").textContent = "Memuat hasil dari GitHub…";
  try {
    const issues = await QuizLeaderboard.loadIssues();
    const rows = QuizLeaderboard.rank(issues);
    render(rows);
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ rows }));
    } catch {
      // The current results can be displayed without caching them.
    }
    byId("board-status").textContent = manual ? "Papan peringkat diperbarui." : "";
  } catch {
    if (displayed === null) {
      byId("board-count").textContent = "Hasil belum tersedia";
      byId("board-status").textContent = "Hasil dari GitHub gagal dimuat. Coba muat ulang.";
    } else {
      byId("board-status").textContent = "GitHub sedang tidak dapat dihubungi. Menampilkan hasil terakhir yang tersimpan.";
    }
  } finally {
    refresh.disabled = false;
  }
}

const cached = restore();
if (cached !== null) render(cached);
refresh.addEventListener("click", () => refreshBoard(true));
refreshBoard();
