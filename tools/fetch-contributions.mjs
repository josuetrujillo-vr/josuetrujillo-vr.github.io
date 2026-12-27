// Writes the contribution calendar of the last year. Usage: GITHUB_TOKEN=... node tools/fetch-contributions.mjs file.json [login]
import { writeFile } from 'node:fs/promises';
import { parseContributions } from '../docs/assets/contributions.mjs';

const [file, login = 'josuetrujillo-vr'] = process.argv.slice(2);
if (!file || !process.env.GITHUB_TOKEN) throw new Error('A file name and GITHUB_TOKEN are required.');
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'portfolio-contributions' },
  body: JSON.stringify({ variables: { login }, query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
    totalContributions weeks { contributionDays { date contributionCount contributionLevel } } } } } }` }),
});
const body = await response.json(), calendar = body.data?.user?.contributionsCollection?.contributionCalendar;
if (!calendar) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(body.errors || body.message)}`);
const days = calendar.weeks.flatMap(week => week.contributionDays).map(day => [day.date, day.contributionCount, levels.indexOf(day.contributionLevel)]);
const data = { updated: days.at(-1)[0], total: calendar.totalContributions, days };
if (!parseContributions(data)) throw new Error('The calendar does not have the expected format.');
await writeFile(file, `${JSON.stringify(data)}\n`);
console.log(`${data.total} contributions in ${days.length} days, up to ${data.updated}`);
