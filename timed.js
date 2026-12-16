"use strict";
const puzzles = [
  { answer: "KOTAK SURAT", level: "Mudah", clue: "Kotak kardus dan amplop surat.", solution: "KOTAK + SURAT" },
  { answer: "KURSI KANTOR", level: "Mudah", clue: "Kursi beroda dan gedung dengan orang yang sedang bekerja.", solution: "KURSI + KANTOR" },
  { answer: "PAPAN TULIS", level: "Mudah", clue: "Papan kayu dan tangan yang sedang menulis.", solution: "PAPAN + TULIS" },
  { answer: "NOTA", level: "Sedang", clue: "Huruf N dan gambar otak. Huruf K dicoret.", solution: "N + (OTAK − K)" },
  { answer: "LEMBUR", level: "Sedang", clue: "Lem dan burung. Huruf UNG dicoret dari gambar burung.", solution: "LEM + (BURUNG − UNG)" },
  { answer: "ARSIP", level: "Sedang", clue: "Jam tangan dengan LOJI dicoret, lalu siput dengan UT dicoret.", solution: "(ARLOJI − LOJI) + (SIPUT − UT)" },
  { answer: "RAPAT", level: "Sedang", clue: "Rak dengan K dicoret, lalu kaleng cat dengan petunjuk C menjadi P.", solution: "(RAK − K) + CAT (C → P)" },
  { answer: "LAPORAN", level: "Susah", clue: "Labu dengan BU dicoret, bor dengan B menjadi P, dan huruf AN.", solution: "(LABU − BU) + BOR (B → P) + AN" },
  { answer: "KARTU NAMA", level: "Susah", clue: "Baris atas berisi kardus tanpa DUS dan tupai tanpa PAI. Baris bawah berisi nasi tanpa SI dan madu tanpa DU.", solution: "(KARDUS − DUS) + (TUPAI − PAI) / (NASI − SI) + (MADU − DU)" },
  { answer: "MEJA KERJA", level: "Susah", clue: "Baris atas berisi merak tanpa RAK dan jam tanpa M. Baris bawah berisi per dengan P menjadi K dan jas tanpa S.", solution: "(MERAK − RAK) + (JAM − M) / PER (P → K) + (JAS − S)" },
  { answer: "SQF", level: "Bonus", clue: "Es batu, sebuah kunci bertuliskan KEY, dan pelat F 2457 B dengan tulisan Bogor.", solution: "Es batu → S · Key → Q · Pelat Bogor → F" },
  { answer: "NONATERO", level: "Bonus", clue: "Seorang perempuan muda dan terong dengan huruf NG dicoret.", solution: "NONA + (TERONG − NG)" },
];

const byId = (id) => document.getElementById(id);
const storageKey = "tebak-gambar-kantor-timed-v1";
const participant = byId("participant");
const answerInput = byId("answer");
const help = byId("help-dialog");
const empty = () => ({ active: null, results: [] });
let hasStorage = true;
let stored = null;
let data = empty();
let renderedQuestion = null;
let shownPanel = "";
let notice = "";
let publishing = null;
let publishError = "";

function validAttempt(item) {
  return item && typeof item.id === "string" && typeof item.name === "string" &&
    Number.isFinite(item.startedAt) && (item.openedAt === null || Number.isFinite(item.openedAt)) &&
    (item.submittedAt === null || Number.isFinite(item.submittedAt)) &&
    Array.isArray(item.answers) && item.answers.length <= puzzles.length &&
    item.answers.every((answer) => answer && Object.hasOwn(TimedQuiz.labels, answer.status) &&
      Number.isFinite(answer.durationMs) && answer.durationMs >= 0 && answer.durationMs <= TimedQuiz.questionMs);
}

function readStorage() {
  if (!hasStorage) return false;
  try {
    const latest = localStorage.getItem(storageKey);
    if (latest === stored) return false;
    stored = latest;
    const value = JSON.parse(latest);
    data = {
      active: validAttempt(value?.active) ? value.active : null,
      results: Array.isArray(value?.results)
        ? value.results.filter((item) => validAttempt(item) && item.submittedAt !== null)
        : [],
    };
    return true;
  } catch {
    hasStorage = false;
    byId("save-note").textContent = "Browser tidak dapat menyimpan riwayat. Unduh CSV sebelum menutup halaman.";
    return false;
  }
}

function writeStorage(next) {
  data = next;
  if (!hasStorage) return;
  try {
    stored = JSON.stringify(next);
    localStorage.setItem(storageKey, stored);
  } catch {
    hasStorage = false;
    byId("save-note").textContent = "Browser tidak dapat menyimpan riwayat. Unduh CSV sebelum menutup halaman.";
  }
}

function secondsLabel(ms, round = Math.floor) {
  const value = round(ms / 1000);
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(value / 60) % 60;
  const seconds = value % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return (hours ? pad(hours) + ":" : "") + pad(minutes) + ":" + pad(seconds);
}

function showClock(attempt, now) {
  const ms = TimedQuiz.remaining(attempt, now);
  const label = byId("time-readout");
  label.textContent = secondsLabel(ms, Math.ceil);
  label.dataset.urgent = String(ms <= 15_000);
  byId("timer").value = ms;
}

function paintSlots() {
  const value = TimedQuiz.normalize(answerInput.value);
  byId("letter-slots").querySelectorAll(".letter").forEach((item, index) => {
    item.textContent = value[index] || "";
  });
}

function showQuestion(attempt) {
  const index = attempt.answers.length;
  const key = attempt.id + ":" + index;
  if (key !== renderedQuestion) {
    renderedQuestion = key;
    const puzzle = puzzles[index];
    const title = byId("question-title");
    const total = document.createElement("span");
    total.textContent = " / " + puzzles.length;
    title.replaceChildren("Soal " + String(index + 1).padStart(2, "0"), total);
    const level = byId("question-level");
    level.textContent = puzzle.level;
    level.dataset.level = puzzle.level;
    const image = byId("clue");
    image.alt = puzzle.clue;
    image.src = "soal-" + String(index + 1).padStart(2, "0") + ".webp";
    const words = puzzle.answer.split(" ");
    byId("answer-format").textContent = TimedQuiz.normalize(puzzle.answer).length + " huruf · " + words.length + " kata";
    const groups = words.map((word) => {
      const group = document.createElement("span");
      group.className = "word";
      for (const _ of word) {
        const slot = document.createElement("span");
        slot.className = "letter";
        group.append(slot);
      }
      return group;
    });
    byId("letter-slots").replaceChildren(...groups);
    byId("answer-feedback").textContent = "";
    answerInput.removeAttribute("aria-invalid");
    answerInput.value = "";
  }
  byId("question-notice").textContent = notice;
  showClock(attempt, Date.now());
}

function showResult(attempt) {
  byId("result-name").textContent = attempt.name;
  byId("result-score").textContent = (attempt.databaseScore ?? TimedQuiz.score(attempt)) + " / " + puzzles.length;
  byId("result-duration").textContent = secondsLabel(TimedQuiz.duration(attempt));
  const time = byId("result-timestamp");
  time.dateTime = new Date(attempt.submittedAt).toISOString();
  time.textContent = TimedQuiz.formatTimestamp(attempt.submittedAt);
  const sending = publishing === attempt.id;
  const viewBoard = byId("open-leaderboard");
  byId("retry-result").hidden = Boolean(sending || attempt.databaseSubmittedAt);
  byId("play-again").disabled = sending;
  viewBoard.className = attempt.databaseSubmittedAt ? "primary" : "secondary";
  byId("database-status").textContent = attempt.databaseSubmittedAt
    ? "Hasil sudah tersimpan dan tampil di leaderboard."
    : sending ? "Menyimpan hasil ke database…"
      : publishError || "Hasil ini tersimpan di browser dan belum masuk leaderboard.";
  const rows = attempt.answers.map((answer, index) => {
    const row = document.createElement("tr");
    const columns = [index + 1, TimedQuiz.labels[answer.status], secondsLabel(answer.durationMs), puzzles[index].answer];
    columns.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  });
  byId("result-rows").replaceChildren(...rows);
}

async function sendResult(attempt) {
  if (publishing || attempt.databaseSubmittedAt) return;
  publishing = attempt.id;
  publishError = "";
  render();
  try {
    const saved = await QuizLeaderboard.submit(attempt, puzzles);
    readStorage();
    const result = { ...attempt, databaseSubmittedAt: saved.submittedAt, databaseScore: saved.score };
    const active = data.active?.id === result.id ? result : data.active;
    writeStorage({ active, results: [...data.results.filter(({ id }) => id !== result.id), result] });
  } catch (error) {
    publishError = (error instanceof Error ? error.message : "Hasil tidak terkirim.") + " Salinan hasil tetap tersimpan di browser.";
  } finally {
    publishing = null;
    render();
  }
}

function render(focus = false) {
  const attempt = data.active;
  const panel = !attempt ? "start" : attempt.submittedAt !== null ? "result" :
    attempt.answers.length === puzzles.length ? "finish" : "question";
  for (const id of ["start", "question", "finish", "result"]) byId(id + "-panel").hidden = panel !== id;
  byId("progress-card").hidden = !attempt;
  byId("progress").value = attempt?.answers.length || 0;
  byId("progress-count").textContent = (attempt?.answers.length || 0) + " / " + puzzles.length;
  byId("download-previous").hidden = data.results.length < 1;
  if (panel === "question") showQuestion(attempt);
  if (panel === "result") showResult(attempt);
  if (focus && (shownPanel !== panel || panel === "question")) {
    const target = { start: "participant", question: "question-title", finish: "finish-title", result: "result-title" }[panel];
    byId(target).focus();
  }
  shownPanel = panel;
}

function nextQuestion(guess) {
  // A tab that advanced elsewhere must not submit this tab's old question.
  if (readStorage()) {
    render();
    return;
  }
  const attempt = data.active;
  if (!attempt || attempt.openedAt === null) return;
  const next = TimedQuiz.record(attempt, puzzles, guess, Date.now());
  if (!next) {
    byId("answer-feedback").textContent = "Tulis jawaban sebelum mengirim.";
    answerInput.setAttribute("aria-invalid", "true");
    answerInput.focus();
    return;
  }
  notice = next.answers.at(-1).status === "timeout"
    ? "Waktu soal " + next.answers.length + " habis." : "";
  writeStorage({ ...data, active: next });
  render(true);
}

function tick() {
  if (document.hidden || !data.active || data.active.openedAt === null) return;
  const now = Date.now();
  showClock(data.active, now);
  if (TimedQuiz.remaining(data.active, now) === 0) nextQuestion("");
}

function download(attempts, filename) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", TimedQuiz.csv(attempts, puzzles.length)], {
    type: "text/csv;charset=utf-8",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

participant.addEventListener("input", () => participant.setCustomValidity(""));
byId("start-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (readStorage() && data.active) return render();
  const name = participant.value.trim().replace(/\s+/gu, " ");
  if (!name) {
    participant.setCustomValidity("Isi nama peserta.");
    participant.reportValidity();
    return;
  }
  notice = "";
  const id = crypto.randomUUID();
  writeStorage({ ...data, active: TimedQuiz.start(id, name, Date.now()) });
  render(true);
});

answerInput.addEventListener("input", () => {
  byId("answer-feedback").textContent = "";
  answerInput.removeAttribute("aria-invalid");
  paintSlots();
});
byId("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  nextQuestion(answerInput.value);
});

byId("submit-result").addEventListener("click", () => {
  readStorage();
  if (!data.active) return render();
  const result = TimedQuiz.submit(data.active, puzzles.length, Date.now());
  if (!result) return render();
  writeStorage({ active: result, results: [...data.results.filter(({ id }) => id !== result.id), result] });
  render(true);
  sendResult(result);
});
byId("retry-result").addEventListener("click", () => {
  readStorage();
  if (data.active?.submittedAt != null) sendResult(data.active);
});
byId("play-again").addEventListener("click", () => {
  readStorage();
  if (!data.active || data.active.submittedAt === null) return render();
  participant.value = "";
  notice = "";
  publishError = "";
  writeStorage({ ...data, active: null });
  render(true);
});
byId("download-result").addEventListener("click", () => {
  if (data.active?.submittedAt !== null && data.active?.submittedAt !== undefined) {
    download([data.active], "hasil-tebak-gambar-" + data.active.id.slice(0, 8) + ".csv");
  }
});
byId("download-previous").addEventListener("click", () => download(data.results, "rekap-tebak-gambar.csv"));
byId("show-help").addEventListener("click", () => help.showModal());

window.addEventListener("storage", (event) => {
  if (event.key === storageKey && readStorage()) {
    notice = "";
    render();
    tick();
  }
});
document.addEventListener("visibilitychange", tick);

readStorage();
render();
tick();
setInterval(tick, 250);

