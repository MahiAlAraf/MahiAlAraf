// Placeholder numbers used ONLY when no real data was fetched. Cards then show a "Sample data" label.
import { rng, hash32 } from "./util.mjs";

export function sampleData(config) {
  const rand = rng(hash32(config.username) + 5);
  const days = [];
  const end = new Date(Date.UTC(2026, 11, 15));
  for (let i = 364; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const r = rand();
    const count = r < 0.55 ? 0 : r < 0.8 ? 1 + Math.floor(rand() * 2) : r < 0.95 ? 3 + Math.floor(rand() * 4) : 8 + Math.floor(rand() * 8);
    days.push({ date: d.toISOString().slice(0, 10), count });
  }
  // guarantee a visible streak
  for (let i = 200; i < 209; i++) days[i].count = Math.max(days[i].count, 2);
  const total = days.reduce((a, d) => a + d.count, 0);
  return {
    sample: true,
    login: config.username,
    calendar: { total, days },
    stats: { commits: 212, prs: 9, issues: 4, stars: 2, repos: 4, followers: 0 },
    languages: [{ name: "C", size: 58 }, { name: "Kotlin", size: 39 }, { name: "Python", size: 2 }, { name: "HTML", size: 1 }],
    repos: [],
  };
}
