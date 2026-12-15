import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const owner = 'InferMatrixLab';
const repository = 'InferRSI';
const scope = 'repo:' + owner + '/' + repository;
const botLogins = ['Dong1017', 'zengchuang-hw', 'amy-why-3459', 'Bounty-hunter', 'david6666666', 'JingjingWu6', 'jiangkuaixue123'];
const dayMs = 24 * 60 * 60 * 1000;
const shanghaiOffset = 8 * 60 * 60 * 1000;
const actorFields = 'author { login __typename }';
const reviewFields = 'nodes { submittedAt state ' + actorFields + ' } pageInfo { hasNextPage endCursor }';
const transitionFields = 'nodes { __typename ... on ReadyForReviewEvent { createdAt } ... on ConvertToDraftEvent { createdAt } }';
const dataTag = /(<script id="community-data" type="application\/json">)[\s\S]*?(<\/script>)/;

function ghGraphQL(query, variables) {
  return new Promise((resolve, reject) => {
    const cli = spawn('gh', ['api', 'graphql', '--input', '-'], {
      signal: AbortSignal.timeout(45_000), windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    cli.stdout.setEncoding('utf8');
    cli.stderr.setEncoding('utf8');
    cli.stdout.on('data', chunk => { stdout += chunk; });
    cli.stderr.on('data', chunk => { stderr += chunk; });
    cli.on('error', reject);
    cli.stdin.on('error', reject);
    cli.on('close', code => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || 'GitHub API command failed'));
        return;
      }
      try {
        const result = JSON.parse(stdout);
        if (result.errors?.length) throw new Error(result.errors.map(error => error.message).join('\n'));
        if (!result.data) throw new Error('GitHub did not return GraphQL data');
        resolve(result.data);
      } catch (error) {
        reject(error);
      }
    });
    cli.stdin.end(JSON.stringify({query, variables}));
  });
}

async function queryGitHub(query, variables = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await ghGraphQL(query, variables);
    } catch (error) {
      const transient = error.name === 'AbortError' ||
        /HTTP (429|5\d\d)|secondary rate limit|timeout|connection reset|TLS handshake|unexpected EOF/i.test(error.message);
      if (attempt === 2 || !transient) throw error;
      await delay(2500 * (attempt + 1));
    }
  }
}

function localDate(instant) {
  return new Date(instant + shanghaiOffset).toISOString().slice(0, 10);
}

function reportWindow(now) {
  const end = Date.parse(localDate(now) + 'T00:00:00+08:00');
  const start = end - 14 * dayMs;
  const labels = Array.from({length: 14}, (_, index) => localDate(start + index * dayMs));
  const first = labels[0].replaceAll('-', '/');
  const last = labels.at(-1).replaceAll('-', '/');
  return {start, end, labels, shortPeriod: first.slice(5) + '–' + last.slice(5),
    period: first + '–' + (first.slice(0, 4) === last.slice(0, 4) ? last.slice(5) : last)};
}

function dateQualifier(start, end) {
  return new Date(start).toISOString().slice(0, 19) + 'Z..' +
    new Date(end - 1000).toISOString().slice(0, 19) + 'Z';
}

async function searchCounts(window) {
  const qualifiers = {
    issuesCreated: 'is:issue created:' + dateQualifier(window.start, window.end),
    prsOpened: 'is:pr created:' + dateQualifier(window.start, window.end),
    prsMerged: 'is:pr is:merged merged:' + dateQualifier(window.start, window.end),
    pending: 'is:pr is:open draft:false review:none'
  };
  for (let index = 0; index < window.labels.length; index++) {
    const from = window.start + index * dayMs;
    qualifiers['completed' + index] = 'is:issue is:closed reason:completed closed:' + dateQualifier(from, from + dayMs);
  }
  const fields = Object.entries(qualifiers).map(([name, terms]) =>
    name + ': search(type: ISSUE, first: 1, query: ' + JSON.stringify(scope + ' ' + terms) + ') { issueCount }'
  );
  const result = await queryGitHub('{ ' + fields.join(' ') + ' }');
  return Object.fromEntries(Object.entries(result).map(([key, entry]) => [key, entry.issueCount]));
}

async function recentItems(connection, order, timeField, fields, start) {
  const query = 'query($owner: String!, $repository: String!, $cursor: String) {' +
    ' repository(owner: $owner, name: $repository) { ' + connection +
    '(first: 100, orderBy: {field: ' + order + ', direction: DESC}, after: $cursor) {' +
    ' pageInfo { hasNextPage endCursor } nodes { id ' + fields + ' } } } }';
  const recent = new Map();
  let cursor = null;
  do {
    const page = (await queryGitHub(query, {owner, repository, cursor})).repository?.[connection];
    if (!page) throw new Error('Cannot read public ' + connection + ' for ' + scope);
    for (const item of page.nodes) {
      if (Date.parse(item[timeField]) >= start) recent.set(item.id, item);
    }
    if (page.nodes.some(item => Date.parse(item[timeField]) < start)) break;
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);
  return [...recent.values()];
}

async function allReviews(pullRequest) {
  const reviews = [...pullRequest.reviews.nodes];
  let page = pullRequest.reviews.pageInfo;
  while (page.hasNextPage) {
    const result = await queryGitHub(
      'query($id: ID!, $cursor: String!) { node(id: $id) { ... on PullRequest {' +
      ' reviews(first: 100, after: $cursor) { ' + reviewFields + ' } } } }',
      {id: pullRequest.id, cursor: page.endCursor}
    );
    reviews.push(...result.node.reviews.nodes);
    page = result.node.reviews.pageInfo;
  }
  return reviews.filter(review => review.submittedAt && review.state !== 'PENDING' &&
    (!review.author || review.author.login.toLowerCase() !== pullRequest.author?.login.toLowerCase()));
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = values.sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

function readyAt(pullRequest, mergedAt) {
  const lastTransition = pullRequest.timelineItems.nodes.filter(event => Date.parse(event.createdAt) <= mergedAt).at(-1);
  if (lastTransition?.__typename === 'ConvertToDraftEvent') return NaN;
  return Date.parse(lastTransition?.createdAt ?? pullRequest.createdAt);
}

async function collectReport(now) {
  const window = reportWindow(now);
  const pullFields = 'createdAt updatedAt mergedAt ' + actorFields +
    ' reviews(first: 100) { ' + reviewFields + ' }' +
    ' timelineItems(last: 10, itemTypes: [READY_FOR_REVIEW_EVENT, CONVERT_TO_DRAFT_EVENT]) { ' + transitionFields + ' }';
  const [counts, issues, prs] = await Promise.all([
    searchCounts(window),
    recentItems('issues', 'CREATED_AT', 'createdAt', 'createdAt ' + actorFields, window.start),
    recentItems('pullRequests', 'UPDATED_AT', 'updatedAt', pullFields, window.start)
  ]);
  const daily = window.labels.map((date, index) => ({
    label: date.slice(5).replace('-', '/'),
    counts: [0, counts['completed' + index], 0, 0, 0]
  }));
  const byDate = new Map(window.labels.map((date, index) => [date, daily[index]]));
  const accounts = new Map();
  const botReviewStats = new Map(botLogins.map(login => [login.toLowerCase(), {approvedReviews: 0, byPR: new Map()}]));
  const unattributed = [0, 0, 0, 0];
  const mergeHours = [];
  const firstReviewHours = [];

  function record(actor, timestamp, dailyIndex, accountIndex) {
    const day = byDate.get(localDate(Date.parse(timestamp)));
    if (!day) return;
    day.counts[dailyIndex]++;
    if (!actor?.login) {
      unattributed[accountIndex]++;
      return;
    }
    const id = actor.login.toLowerCase();
    if (!accounts.has(id)) accounts.set(id, {id: actor.login, type: actor.__typename, counts: [0, 0, 0, 0]});
    accounts.get(id).counts[accountIndex]++;
    return id;
  }

  for (const issue of issues) record(issue.author, issue.createdAt, 0, 0);
  for (const pr of prs) {
    record(pr.author, pr.createdAt, 2, 1);
    if (pr.mergedAt) record(pr.author, pr.mergedAt, 3, 2);
    const reviews = await allReviews(pr);
    for (const review of reviews) {
      const login = record(review.author, review.submittedAt, 4, 3);
      const stats = botReviewStats.get(login);
      if (!stats) continue;

      if (review.state === 'APPROVED') stats.approvedReviews++;
      const {byPR} = stats;
      if (!byPR.has(pr.id)) byPR.set(pr.id, null);
      if (review.state !== 'APPROVED' && review.state !== 'CHANGES_REQUESTED') continue;

      const submittedAt = Date.parse(review.submittedAt);
      const latestDecision = byPR.get(pr.id);
      if (!latestDecision || submittedAt >= latestDecision.submittedAt) {
        byPR.set(pr.id, {state: review.state, submittedAt});
      }
    }

    const mergedAt = Date.parse(pr.mergedAt);
    if (mergedAt >= window.start && mergedAt < window.end) {
      const ready = readyAt(pr, mergedAt);
      if (ready <= mergedAt) {
        mergeHours.push((mergedAt - ready) / 3_600_000);
        const submitted = reviews.map(review => Date.parse(review.submittedAt)).filter(time => time >= ready && time <= mergedAt);
        if (submitted.length > 0) firstReviewHours.push((Math.min(...submitted) - ready) / 3_600_000);
      }
    }
  }
  const totals = daily.reduce((sum, day) => day.counts.map((count, index) => sum[index] + count), [0, 0, 0, 0, 0]);
  const expected = [counts.issuesCreated, counts.prsOpened, counts.prsMerged];
  if (expected.some((count, index) => count !== totals[[0, 2, 3][index]])) {
    throw new Error('GitHub counts changed during collection or disagree with item totals. Expected ' +
      expected.join('/') + ', collected ' + [totals[0], totals[2], totals[3]].join('/'));
  }
  if (daily.some(day => day.counts.some(count => !Number.isSafeInteger(count) || count < 0)) ||
      !Number.isSafeInteger(counts.pending)) {
    throw new Error('Incomplete counts from GitHub');
  }

  const bots = botLogins.map(id => {
    const login = id.toLowerCase();
    const [issues, prs, merged, reviews] = accounts.get(login)?.counts ?? [0, 0, 0, 0];
    accounts.delete(login);
    const {approvedReviews, byPR} = botReviewStats.get(login);
    const decisions = [...byPR.values()];
    return {
      id, issues, prs, merged, reviews, approvedReviews,
      reviewedPRs: decisions.length,
      approvedPRs: decisions.filter(decision => decision?.state === 'APPROVED').length,
      changesRequestedPRs: decisions.filter(decision => decision?.state === 'CHANGES_REQUESTED').length
    };
  });
  const other = [...accounts.values()];
  const otherTotals = other.reduce((sum, account) => account.counts.map((count, index) => sum[index] + count), [0, 0, 0, 0]);
  return {
    period: window.period,
    shortPeriod: window.shortPeriod,
    refreshedAt: new Date().toISOString(),
    daily, totals, bots,
    timing: {
      firstReview: median(firstReviewHours),
      merge: median(mergeHours),
      firstReviewCount: firstReviewHours.length,
      mergeCount: mergeHours.length,
      pending: counts.pending
    },
    other: {accounts: other, totals: otherTotals, unattributed, period: window.shortPeriod}
  };
}

async function main() {
  const [output] = process.argv.slice(2);
  if (!output) throw new Error('Usage: node scripts/refresh-community.mjs <output.html>');
  const template = await readFile(new URL('../community.html', import.meta.url), 'utf8');
  if (!dataTag.test(template)) throw new Error('Cannot find the community dashboard data');
  let report;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      report = await collectReport(Date.now());
      break;
    } catch (error) {
      if (attempt > 0 || !error.message.startsWith('GitHub counts changed')) throw error;
      console.log(error.message + '; retrying one full collection.');
      await delay(5000);
    }
  }
  const data = JSON.stringify(report).replace(/</g, '\\u003c');
  await writeFile(output, template.replace(dataTag, (_, open, close) => open + data + close), 'utf8');
  console.log(report.period + ': ' + report.totals.join('/') + ' totals, ' + report.other.accounts.length + ' other accounts.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
