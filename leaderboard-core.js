"use strict";

const QuizLeaderboard = (() => {
  const questionCount = 12;

  function endpoint() {
    const url = globalThis.QUIZ_DATABASE?.url || "";
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) {
      throw new Error("Database leaderboard belum terhubung.");
    }
    return url;
  }

  function readScript(url) {
    return new Promise((resolve, reject) => {
      const callback = "quizBoard" + crypto.randomUUID().replaceAll("-", "");
      const script = document.createElement("script");
      let timer;
      function dispose() {
        clearTimeout(timer);
        delete globalThis[callback];
        script.remove();
      }
      globalThis[callback] = (value) => { dispose(); resolve(value); };
      script.onerror = () => { dispose(); reject(new Error("Database leaderboard belum bisa dihubungi.")); };
      timer = setTimeout(() => { dispose(); reject(new Error("Database leaderboard belum bisa dihubungi.")); }, 8000);
      url.searchParams.set("callback", callback);
      script.src = url.href;
      document.head.append(script);
    });
  }

  async function read(parameters) {
    const url = new URL(endpoint());
    url.search = new URLSearchParams(parameters);
    let data;
    try {
      const response = await fetch(url, { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error();
      data = await response.json();
    } catch {
      data = await readScript(url);
    }
    if (data?.ok !== true) throw new Error(data?.error || "Hasil belum bisa dimuat.");
    return data;
  }

  async function send(payload) {
    let response;
    try {
      const result = await fetch(endpoint(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        credentials: "omit",
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
      });
      if (result.ok) response = await result.json();
    } catch {
      // Google can redirect the POST response without CORS. The public receipt confirms the write.
    }
    if (response?.ok === false) throw new Error(response.error || "Hasil belum tersimpan.");
    if (response?.receipt) return response.receipt;

    for (const delay of [0, 900, 1800]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const check = await read({ action: "receipt", id: payload.id, nonce: String(Date.now()) });
      if (check.receipt) return check.receipt;
    }
    throw new Error("Bukti simpan belum diterima. Coba kirim lagi.");
  }

  async function submit(attempt, puzzles) {
    endpoint();
    const answers = attempt.answers.map((entry, index) => {
      const legacy = entry.status === "correct" ? puzzles[index].answer : "";
      return {
        answer: entry.status === "timeout" ? "" : TimedQuiz.normalize(entry.answer ?? legacy),
        durationMs: entry.durationMs,
      };
    });
    const result = await send({
      id: attempt.id,
      name: attempt.name,
      durationMs: TimedQuiz.duration(attempt),
      completedAt: new Date(attempt.submittedAt).toISOString(),
      answers,
    });
    const submittedAt = Date.parse(result?.submittedAt);
    if (result?.id !== attempt.id || !Number.isFinite(submittedAt) ||
        !Number.isInteger(result.score) || result.score < 0 || result.score > questionCount) {
      throw new Error("Bukti simpan belum diterima. Coba kirim lagi.");
    }
    return { submittedAt, score: result.score };
  }

  async function loadResults() {
    const results = [];
    for (let offset = 0; ; offset += 100) {
      const { page } = await read({ action: "board", offset: String(offset) });
      if (!Array.isArray(page?.rows) || !Number.isSafeInteger(page.total) || page.total < 0) {
        throw new Error("Format daftar hasil tidak sesuai.");
      }
      for (const entry of page.rows) {
        const submittedAt = Date.parse(entry.submittedAt);
        if (!Number.isFinite(submittedAt) || typeof entry.name !== "string" ||
            !Number.isInteger(entry.rank) || entry.rank < 1 ||
            !Number.isInteger(entry.score) || entry.score < 0 || entry.score > questionCount ||
            !Number.isSafeInteger(entry.durationMs) || entry.durationMs < 0) {
          throw new Error("Format hasil kuis tidak sesuai.");
        }
        results.push({ ...entry, submittedAt });
      }
      if (page.rows.length < 100 || results.length >= page.total) return results;
    }
  }

  function formatDuration(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(seconds / 3600);
    const pad = (number) => String(number).padStart(2, "0");
    return (hours ? pad(hours) + ":" : "") + pad(Math.floor(seconds / 60) % 60) + ":" + pad(seconds % 60) +
      "," + String(milliseconds % 1000).padStart(3, "0");
  }

  return { submit, loadResults, formatDuration, questionCount };
})();

