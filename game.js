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

const storageKey = "tebak-gambar-kantor-v1";
const byId = (id) => document.getElementById(id);
const workspace = byId("workspace");
const summary = byId("summary");
const answerInput = byId("answer");
const feedback = byId("feedback");
const checkLabel = byId("check-label");
const skip = byId("skip");
const help = byId("help-dialog");
const answerKey = byId("answer-key");
const normalize = (value) => value.toUpperCase().replace(/[^A-Z]/g, "");
const padded = (value) => String(value).padStart(2, "0");
const emptyEntries = () => puzzles.map(() => ({ status: null, guess: "" }));

let storageAvailable = true;
let entries = emptyEntries();
let current = 0;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && Array.isArray(saved.entries) && saved.entries.length === puzzles.length) {
    entries = saved.entries.map((entry) => ({
      status: ["correct", "skipped"].includes(entry?.status) ? entry.status : null,
      guess: typeof entry?.guess === "string" ? entry.guess.slice(0, 48) : "",
    }));
    if (Number.isInteger(saved.current) && saved.current >= 0 && saved.current <= puzzles.length) {
      current = saved.current;
    }
  }
} catch {
  storageAvailable = false;
  byId("save-note").hidden = true;
}

function save() {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ current, entries }));
  } catch {
    storageAvailable = false;
    byId("save-note").hidden = true;
  }
}

const navButtons = puzzles.map((_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = index + 1;
  button.addEventListener("click", () => goTo(index));
  byId("questions").append(button);
  return button;
});

puzzles.forEach((puzzle) => {
  const item = document.createElement("li");
  const answer = document.createElement("strong");
  const solution = document.createElement("span");
  answer.textContent = puzzle.answer;
  solution.textContent = puzzle.solution;
  item.append(answer, solution);
  byId("answer-list").append(item);
});

function showFeedback(message = "", state = "") {
  feedback.textContent = message;
  feedback.dataset.state = state;
  answerInput.setAttribute("aria-invalid", String(state === "incorrect"));
}

function paintSlots(guess) {
  const value = normalize(guess);
  byId("letter-slots").querySelectorAll(".letter").forEach((slot, index) => {
    slot.textContent = value[index] || "";
  });
}

function renderProgress() {
  const completed = entries.filter(({ status }) => status).length;
  byId("progress").value = completed;
  byId("progress-count").textContent = `${completed} / ${puzzles.length}`;
  navButtons.forEach((button, position) => {
    const state = entries[position].status;
    const description = { correct: ", benar", skipped: ", dilewati" }[state] || "";
    button.dataset.state = state || "";
    button.setAttribute("aria-label", `Soal ${position + 1}${description}`);
    if (position === current) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
}

function renderQuestion() {
  const puzzle = puzzles[current];
  const entry = entries[current];
  const title = byId("question-title");
  const total = document.createElement("span");
  total.textContent = ` / ${puzzles.length}`;
  title.replaceChildren(`Soal ${padded(current + 1)}`, total);
  byId("level").textContent = puzzle.level;
  byId("level").dataset.level = puzzle.level;
  const image = byId("clue");
  image.alt = puzzle.clue;
  image.src = `soal-${padded(current + 1)}.webp`;

  const words = puzzle.answer.split(" ");
  byId("letter-count").textContent = `${normalize(puzzle.answer).length} huruf · ${words.length} kata`;
  const groups = words.map((word) => {
    const group = document.createElement("span");
    group.className = "word";
    for (const _ of word) {
      const cell = document.createElement("span");
      cell.className = "letter";
      group.append(cell);
    }
    return group;
  });
  byId("letter-slots").replaceChildren(...groups);
  answerInput.value = entry.status === "correct" ? puzzle.answer : entry.guess;
  updateAnswerState();
  paintSlots(answerInput.value);
}

function updateAnswerState() {
  const state = entries[current].status;
  const correct = state === "correct";
  answerInput.readOnly = correct;
  checkLabel.textContent = correct ? (current === puzzles.length - 1 ? "Lihat hasil" : "Soal berikutnya") : "Cek jawaban";
  skip.hidden = correct;
  if (correct) showFeedback("Benar!", "correct");
  else if (state === "skipped") showFeedback("Soal ini dilewati. Kamu masih bisa menjawab.", "skipped");
  else showFeedback();
}

function render() {
  const showSummary = current === puzzles.length;
  workspace.hidden = showSummary;
  summary.hidden = !showSummary;
  byId("show-results").hidden = showSummary;
  renderProgress();
  if (showSummary) {
    const correct = entries.filter(({ status }) => status === "correct").length;
    byId("score").textContent = `${correct} / ${puzzles.length}`;
    byId("continue-game").hidden = entries.every(({ status }) => status === "correct");
  } else {
    renderQuestion();
  }
}

function goTo(index) {
  current = index;
  answerKey.open = false;
  save();
  render();
  byId(index === puzzles.length ? "summary-title" : "question-title").focus();
}

answerInput.addEventListener("input", () => {
  entries[current].guess = answerInput.value;
  showFeedback();
  paintSlots(answerInput.value);
  save();
});

byId("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const entry = entries[current];
  if (entry.status === "correct") {
    goTo(current + 1);
    return;
  }
  const value = normalize(answerInput.value);
  if (!value) {
    showFeedback("Isi jawaban terlebih dahulu.", "incorrect");
    answerInput.focus();
    return;
  }
  if (value !== normalize(puzzles[current].answer)) {
    showFeedback("Belum tepat. Coba lagi!", "incorrect");
    answerInput.focus();
    return;
  }
  entry.status = "correct";
  entry.guess = puzzles[current].answer;
  answerInput.value = entry.guess;
  paintSlots(entry.guess);
  updateAnswerState();
  renderProgress();
  save();
});

skip.addEventListener("click", () => {
  entries[current].status = "skipped";
  goTo(current + 1);
});
byId("show-results").addEventListener("click", () => goTo(puzzles.length));
byId("continue-game").addEventListener("click", () => {
  const pending = entries.findIndex(({ status }) => !status);
  const skipped = entries.findIndex(({ status }) => status === "skipped");
  goTo(pending >= 0 ? pending : Math.max(skipped, 0));
});
byId("restart").addEventListener("click", () => {
  if (entries.some(({ status, guess }) => status || guess) &&
      !window.confirm("Hapus progres di browser ini dan mulai ulang?")) return;
  entries = emptyEntries();
  goTo(0);
});
byId("show-help").addEventListener("click", () => help.showModal());

render();
