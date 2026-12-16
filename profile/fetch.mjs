// Reads your public numbers from the GitHub GraphQL API and saves them to profile/data/github.json.
// Needs GITHUB_TOKEN (the Action provides it). With no token it prints a message and exits quietly,
// and render.mjs falls back to clearly-labelled sample data.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "profile/config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!token) {
  console.log("No GITHUB_TOKEN set: skipping fetch. Cards will show sample data.");
  process.exit(0);
}

const QUERY = `
query($login: String!) {
  user(login: $login) {
    name
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
      nodes {
        name description url stargazerCount pushedAt
        primaryLanguage { name }
        repositoryTopics(first: 6) { nodes { topic { name } } }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name } } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
  body: JSON.stringify({ query: QUERY, variables: { login: config.username } }),
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) {
  console.error("GitHub API error:", res.status, JSON.stringify(json.errors ?? json).slice(0, 400));
  process.exit(1);
}

const u = json.data.user;
const cc = u.contributionsCollection;
const repos = u.repositories.nodes.filter((r) => r.name.toLowerCase() !== config.username.toLowerCase());
const langBytes = new Map();
for (const r of repos) for (const e of r.languages.edges) langBytes.set(e.node.name, (langBytes.get(e.node.name) ?? 0) + e.size);

const data = {
  sample: false,
  login: config.username,
  name: u.name,
  fetchedAt: new Date().toISOString(),
  calendar: {
    total: cc.contributionCalendar.totalContributions,
    days: cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))),
  },
  stats: {
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    stars: repos.reduce((a, r) => a + r.stargazerCount, 0),
    repos: repos.length,
    followers: u.followers.totalCount,
  },
  languages: [...langBytes].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
  repos: repos.map((r) => ({
    name: r.name, description: r.description, url: r.url, stars: r.stargazerCount, pushedAt: r.pushedAt,
    language: r.primaryLanguage?.name ?? null, topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
  })),
};
fs.mkdirSync(path.join(root, "profile/data"), { recursive: true });
fs.writeFileSync(path.join(root, "profile/data/github.json"), JSON.stringify(data));
console.log(`Fetched ${repos.length} repos, ${data.calendar.total} contributions.`);
