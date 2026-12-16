"use strict";

const TimedQuiz = (() => {
  const questionMs = 120_000;
  const normalize = (text) => text.normalize("NFKC").toUpperCase().replace(/[^A-Z]/g, "");

  function start(id, name, now) {
    return { id, name, startedAt: now, openedAt: now, answers: [], submittedAt: null };
  }

  function remaining(attempt, now) {
    return attempt.openedAt === null ? 0 : Math.min(questionMs, Math.max(0, attempt.openedAt + questionMs - now));
  }

  function record(attempt, questions, guess, now) {
    const index = attempt.answers.length;
    if (attempt.openedAt === null || attempt.submittedAt !== null || index >= questions.length) return null;
    const elapsed = questionMs - remaining(attempt, now);
    const expired = elapsed >= questionMs;
    const submittedAnswer = normalize(guess);
    if (!expired && !submittedAnswer) return null;
    const status = expired ? "timeout" : submittedAnswer === normalize(questions[index].answer) ? "correct" : "wrong";
    const answers = [...attempt.answers, { status, durationMs: elapsed, answer: expired ? "" : submittedAnswer }];
    return { ...attempt, answers, openedAt: answers.length === questions.length ? null : Math.max(attempt.openedAt, now) };
  }

  function submit(attempt, questionCount, now) {
    if (attempt.submittedAt !== null || attempt.answers.length !== questionCount) return null;
    return { ...attempt, submittedAt: Math.max(attempt.startedAt, now) };
  }

  function score(attempt) {
    return attempt.answers.filter(({ status }) => status === "correct").length;
  }

  function duration(attempt) {
    return (attempt.submittedAt ?? attempt.startedAt) - attempt.startedAt;
  }

  const labels = { correct: "Benar", wrong: "Salah", timeout: "Waktu habis" };
  const timestampWib = new Intl.DateTimeFormat("id-ID", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  const formatTimestamp = (value) => timestampWib.format(value) + " WIB";

  function csv(attempts, questionCount) {
    const columns = ["id_sesi", "nama", "skor", "jumlah_soal", "durasi_total_detik", "mulai_utc", "submit_utc", "submit_wib"];
    for (let i = 1; i <= questionCount; i++) {
      const number = String(i).padStart(2, "0");
      columns.push("soal_" + number + "_detik", "soal_" + number + "_status");
    }
    columns.push("tersimpan_database_utc");
    const encode = (values) => values.map((value) => {
      let text = String(value ?? "");
      if (typeof value === "string" && /^\s*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    }).join(",");
    const records = attempts.filter(({ submittedAt }) => submittedAt !== null).map((attempt) => {
      const iso = (value) => new Date(value).toISOString();
      const data = [
        attempt.id, attempt.name, attempt.databaseScore ?? score(attempt), questionCount, (duration(attempt) / 1000).toFixed(3),
        iso(attempt.startedAt), iso(attempt.submittedAt), formatTimestamp(attempt.submittedAt),
      ];
      for (let i = 0; i < questionCount; i++) {
        const answer = attempt.answers[i];
        data.push(answer ? (answer.durationMs / 1000).toFixed(3) : "", labels[answer?.status] || "");
      }
      data.push(attempt.databaseSubmittedAt == null ? "" : iso(attempt.databaseSubmittedAt));
      return encode(data);
    });
    return [encode(columns), ...records].join("\r\n") + "\r\n";
  }

  return { questionMs, normalize, start, remaining, record, submit, score, duration, labels, formatTimestamp, csv };
})();
