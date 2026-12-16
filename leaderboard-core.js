"use strict";

const QuizLeaderboard = (() => {
  const repo = "godalwaysgood009/tebak-gambar-kantor";
  const api = "https://api.github.com/repos/" + repo + "/issues";
  const titlePrefix = "[Tebak Gambar] Hasil kuis ";
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const questionCount = 12;

  function resultUrl(attempt) {
    const summary = {
      version: 1,
      id: attempt.id,
      name: attempt.name,
      score: TimedQuiz.score(attempt),
      questions: attempt.answers.length,
      durationMs: TimedQuiz.duration(attempt),
      completedAt: new Date(attempt.submittedAt).toISOString(),
    };
    const url = new URL("https://github.com/" + repo + "/issues/new");
    url.searchParams.set("title", titlePrefix + attempt.id.slice(0, 8));
    url.searchParams.set("body", [
      "Rekap Tebak Gambar Edisi Kantor. Hasil ini tampil di leaderboard publik.",
      "",
      "**Skor** " + summary.score + " / " + summary.questions,
      "**Durasi** " + formatDuration(summary.durationMs),
      "**Selesai** " + TimedQuiz.formatTimestamp(attempt.submittedAt),
      "",
      "\u0060\u0060\u0060tebak-gambar-result",
      JSON.stringify(summary),
      "\u0060\u0060\u0060",
    ].join("\n"));
    return url.href;
  }

  function readIssue(issue) {
    if (!issue || issue.pull_request || typeof issue.title !== "string" ||
        !issue.title.startsWith(titlePrefix) || !Number.isSafeInteger(issue.user?.id) || typeof issue.body !== "string") {
      return null;
    }
    const encoded = issue.body.match(/^\x60{3}tebak-gambar-result\r?\n([^\r\n]{1,1400})\r?\n\x60{3}\s*$/m);
    if (!encoded) return null;
    try {
      const result = JSON.parse(encoded[1]);
      const postedAt = Date.parse(issue.created_at);
      if (result.version !== 1 || typeof result.id !== "string" || !uuid.test(result.id) ||
          issue.title !== titlePrefix + result.id.slice(0, 8) || result.questions !== questionCount ||
          !Number.isInteger(result.score) || result.score < 0 || result.score > questionCount ||
          !Number.isSafeInteger(result.durationMs) || result.durationMs < 0 ||
          typeof result.name !== "string" || !result.name.trim() || result.name.length > 40 ||
          typeof result.completedAt !== "string" || !Number.isFinite(Date.parse(result.completedAt)) ||
          !Number.isFinite(postedAt)) {
        return null;
      }
      return {
        attempt: result.id.toLowerCase(),
        name: result.name.trim().replace(/[\s\u202a-\u202e\u2066-\u2069]+/gu, " ").trim() || "Peserta",
        userId: issue.user.id,
        score: result.score,
        durationMs: result.durationMs,
        postedAt,
      };
    } catch {
      return null;
    }
  }

  function rank(issues) {
    const attempts = new Map();
    for (const issue of issues) {
      const row = readIssue(issue);
      if (!row) continue;
      const original = attempts.get(row.attempt);
      if (!original || row.postedAt < original.postedAt) attempts.set(row.attempt, row);
    }

    const sorted = [...attempts.values()].sort((a, b) =>
      b.score - a.score || a.durationMs - b.durationMs || a.postedAt - b.postedAt || a.userId - b.userId);
    const best = new Map();
    for (const row of sorted) {
      if (!best.has(row.userId)) best.set(row.userId, row);
    }

    const rows = [...best.values()];
    let place = 1;
    return rows.map((row, index) => {
      const previous = rows[index - 1];
      if (previous && (row.score !== previous.score || row.durationMs !== previous.durationMs)) place = index + 1;
      return { ...row, rank: place };
    });
  }

  function formatDuration(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(seconds / 3600);
    const pad = (number) => String(number).padStart(2, "0");
    return (hours ? pad(hours) + ":" : "") + pad(Math.floor(seconds / 60) % 60) + ":" + pad(seconds % 60) +
      "," + String(milliseconds % 1000).padStart(3, "0");
  }

  async function loadIssues() {
    const url = new URL(api);
    url.search = new URLSearchParams({ state: "all", sort: "created", direction: "desc", per_page: 100 });
    const issues = [];
    for (let page = 1; ; page++) {
      url.searchParams.set("page", page);
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Leaderboard belum bisa dimuat dari GitHub.");
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error("Format daftar hasil tidak sesuai.");
      issues.push(...batch);
      if (batch.length < 100) break;
      const link = response.headers.get("link");
      if (link && !link.includes('rel="next"')) break;
    }
    return issues;
  }

  return { resultUrl, rank, formatDuration, loadIssues, questionCount };
})();
