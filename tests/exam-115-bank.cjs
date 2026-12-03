'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');

const SUBJECTS = [
  { prefix: 'a', name: '獸醫病理學' },
  { prefix: 'b', name: '獸醫藥理學' },
  { prefix: 'c', name: '獸醫實驗診斷學' },
  { prefix: 'd', name: '獸醫普通疾病學' },
  { prefix: 'e', name: '獸醫傳染病學' },
  { prefix: 'f', name: '獸醫公共衛生學' },
];

// 1. Check index.html has 115 listed as default year and updated range
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert(indexHtml.includes('<option selected>115</option><option>114</option>'), 'index.html yearSel must include 115 as default selected');
assert(indexHtml.includes('100–115 年獸醫師國考題庫'), 'index.html entry card subtitle must include 100–115 年');
assert(indexHtml.includes('<span id="bYear">115</span>'), 'index.html topbar badge must default to 115');

// 2. Extract real helper functions from app.js to test image resolution & scope logic
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

function extractBlock(src, startMarker, endMarker) {
  const s = src.indexOf(startMarker);
  assert(s !== -1, `Missing start marker: ${startMarker}`);
  const e = src.indexOf(endMarker, s);
  assert(e !== -1, `Missing end marker: ${endMarker}`);
  return src.slice(s, e);
}

const configAndResolveSrc = [
  'const CONFIG = { basePath: "./data", dirs: { questions: "題目", answers: "答案", images: "圖片" } };',
  'function pathJoin(...parts){ return parts.filter(Boolean).map((s,i)=> i===0 ? String(s).replace(/\\/+$/,"") : String(s).replace(/^\\/+/,"")).join("/"); }',
  extractBlock(appSrc, 'function resolveImage(src){', '// 根據目前題目資料'),
  extractBlock(appSrc, 'function canUseSearchScope(subj, year, roundLabel) {', 'function buildAllSearchScopes()'),
  extractBlock(appSrc, 'function isRandomQuizScopeAvailable(year, roundLabel) {', '// 所有梯次文字'),
].join('\n');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(configAndResolveSrc, ctx);

// Test resolveImage for both ./圖片/ and ./新的圖片/ and bare filename
assert.strictEqual(ctx.resolveImage('./圖片/a115_1_img1.jpg'), './data/圖片/a115_1_img1.jpg');
assert.strictEqual(ctx.resolveImage('./新的圖片/a115_1_img1.jpg'), './data/圖片/a115_1_img1.jpg');
assert.strictEqual(ctx.resolveImage('新的圖片/f115_1_img1.jpg'), './data/圖片/f115_1_img1.jpg');
assert.strictEqual(ctx.resolveImage('b115_1_img1.jpg'), './data/圖片/b115_1_img1.jpg');

// Test 115 scope availability (115 第一次 available, 第二次 disabled since >= 110)
assert.strictEqual(ctx.canUseSearchScope('獸醫病理學', '115', '第一次'), true);
assert.strictEqual(ctx.canUseSearchScope('獸醫病理學', '115', '第二次'), false);
assert.strictEqual(ctx.isRandomQuizScopeAvailable('115', '第一次'), true);
assert.strictEqual(ctx.isRandomQuizScopeAvailable('115', '第二次'), false);

// 3. Validate all 6 subjects' 115 question files, answer files, and image files
let totalQuestions = 0;
let totalImageRefs = 0;
for (const { prefix, name } of SUBJECTS) {
  const qPath = path.join(DATA_DIR, '題目', `${prefix}115_1.json`);
  const aPath = path.join(DATA_DIR, '答案', `${prefix}w115_1.json`);
  assert(fs.existsSync(qPath), `Missing question file: ${qPath}`);
  assert(fs.existsSync(aPath), `Missing answer file: ${aPath}`);

  const questions = JSON.parse(fs.readFileSync(qPath, 'utf8'));
  const answers = JSON.parse(fs.readFileSync(aPath, 'utf8'));

  assert(Array.isArray(questions) && questions.length === 80, `${name} (${prefix}115_1) should have 80 questions, got ${questions.length}`);
  assert(answers && typeof answers === 'object' && Object.keys(answers).length === 80, `${name} (${prefix}w115_1) should have 80 answers`);

  for (const q of questions) {
    assert(q.id != null && q.text && q.options, `${prefix}115_1 Q${q.id} missing fields`);
    const ans = answers[String(q.id)];
    assert(typeof ans === 'string' && ans.trim().length > 0, `${prefix}w115_1 missing answer for Q${q.id}`);
    totalQuestions++;

    const imgs = [];
    if (q.image) imgs.push(q.image);
    if (Array.isArray(q.images)) imgs.push(...q.images);
    for (const rawImg of imgs) {
      totalImageRefs++;
      const resolved = ctx.resolveImage(rawImg);
      const diskPath = path.join(ROOT, resolved.replace(/^\.\//, ''));
      assert(fs.existsSync(diskPath), `Missing image file for ${prefix}115_1 Q${q.id}: raw=${rawImg} resolved=${resolved}`);
    }
  }
}

assert.strictEqual(totalQuestions, 480, 'All 6 subjects of 115 should total 480 questions');
assert.strictEqual(totalImageRefs, 32, `Expected 32 complete stitched image references in 115, got ${totalImageRefs}`);

// 3b. Verify every 115 stitched JPEG has full height (>= 140px, NOT a tiny 36-96px slice) and exact question mapping
function readJpegDims(buf) {
  let i = 2;
  while (i < buf.length) {
    while (buf[i] === 0xff) i++;
    const marker = buf[i++];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    }
    i += buf.readUInt16BE(i);
  }
  return { width: 0, height: 0 };
}
const EXPECTED_IMG_QIDS = {
  a: [16, 19, 36, 38, 40, 46, 47, 48, 59, 62, 63, 66, 74, 75],
  b: [5],
  c: [49, 50, 55, 75],
  d: [1, 18, 27, 32, 37, 61, 78],
  e: [34, 35, 65, 67, 77],
  f: [2],
};
for (const { prefix } of SUBJECTS) {
  const qs = JSON.parse(fs.readFileSync(path.join(DATA_DIR, '題目', `${prefix}115_1.json`), 'utf8'));
  const actualQids = qs.filter(q => q.image).map(q => q.id);
  assert.deepStrictEqual(actualQids, EXPECTED_IMG_QIDS[prefix], `${prefix}115_1 image question mapping mismatch`);
  for (const q of qs.filter(x => x.image)) {
    const resolved = ctx.resolveImage(q.image);
    const diskPath = path.join(ROOT, resolved.replace(/^\.\//, ''));
    const dims = readJpegDims(fs.readFileSync(diskPath));
    assert(dims.width >= 180 && dims.height >= 140, `115 stitched photo ${q.image} looks sliced/too small: ${dims.width}x${dims.height}`);
  }
}

// 4. Test Random Quiz candidate collection with 115 included
// Test candidate loading for all 6 subjects in year 115 via real buildRandomQuizCandidateFromQuestion & collectRandomQuizCandidates
const candStart = appSrc.indexOf('function buildRandomQuizCandidateFromQuestion(');
const candEnd = appSrc.indexOf('function getRandomQuizYears(opts)', candStart);
assert(candStart !== -1 && candEnd !== -1, 'Could not locate collectRandomQuizCandidates');

const candSrc = appSrc.slice(candStart, candEnd);
const prefixMap = Object.fromEntries(SUBJECTS.map(s => [s.name, s.prefix]));

const rqCtx = {
  console,
  normalizeAnswerSet(raw) {
    const s = new Set();
    String(raw || '').toUpperCase().replace(/[^A-D]/g, '').split('').forEach(c => s.add(c));
    return s;
  },
  getCurrentRoundEntries() {
    return [{ roundLabel: '第一次' }, { roundLabel: '第二次' }];
  },
  async getCachedQuestionsForScope(subj, year, roundLabel) {
    if (roundLabel === '第二次' && Number(year) >= 110) return [];
    const p = prefixMap[subj];
    const r = roundLabel === '第一次' ? '1' : '2';
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, '題目', `${p}${year}_${r}.json`), 'utf8'));
  },
  async getCachedAnswersForScope(subj, year, roundLabel) {
    if (roundLabel === '第二次' && Number(year) >= 110) return {};
    const p = prefixMap[subj];
    const r = roundLabel === '第一次' ? '1' : '2';
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, '答案', `${p}w${year}_${r}.json`), 'utf8'));
  },
};
vm.createContext(rqCtx);
vm.runInContext(candSrc, rqCtx);

(async () => {
  const candidates = await rqCtx.collectRandomQuizCandidates(SUBJECTS.map(s => s.name), ['115']);
  assert.strictEqual(candidates.length, 480, `Random quiz for 115 across 6 subjects must collect 480 candidates, got ${candidates.length}`);
  const imgCands = candidates.filter(c => c.image);
  assert.strictEqual(imgCands.length, 32, `Expected 32 candidates with image in 115, got ${imgCands.length}`);
  for (const c of imgCands) {
    const resolved = ctx.resolveImage(c.image);
    const diskPath = path.join(ROOT, resolved.replace(/^\.\//, ''));
    assert(fs.existsSync(diskPath), `Random quiz candidate image missing: ${diskPath}`);
    assert(Array.isArray(c.answerSet) && c.answerSet.length > 0, `Random quiz candidate missing answerSet for ${c.scope.subj} Q${c.id}`);
  }
  console.log('PASS: exam-115-bank (480 questions, 6 subjects, 32 complete stitched photos, normal & random quiz verified)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
