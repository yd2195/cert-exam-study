// Run against the local Vite server with Playwright available via PLAYWRIGHT_MODULE.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
let activeBrowser;
let testServer;

(async () => {
  if (!process.env.TEST_URL) {
    testServer=require('node:child_process').spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4181','--strictPort'],{windowsHide:true,stdio:'ignore'});
    for(let i=0;i<30;i++) {
      try { if((await fetch('http://127.0.0.1:4181')).ok) break; } catch {}
      await new Promise(resolve=>setTimeout(resolve,200));
    }
  }
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {}) });
  activeBrowser = browser;
  const page = await browser.newPage({ viewport: {width:390,height:844} });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', response => { if (response.status()>=400 && response.url().includes('/exams/')) errors.push(`${response.status()} ${response.url()}`); });
  page.on('dialog', d => d.accept());
  const base = process.env.TEST_URL || 'http://127.0.0.1:4181';
  const shots = path.resolve('../output/history-qa');
  fs.mkdirSync(shots,{recursive:true});
  await page.goto(base);
  await page.getByRole('link',{name:/한국사능력검정시험 심화/}).waitFor();
  assert.equal(await page.getByRole('link',{name:/한국사능력검정시험/}).count(),2);
  await page.screenshot({path:path.join(shots,'exam-select.png'),fullPage:true});
  for (const level of ['advanced','basic']) {
    const id=`korean-history-${level}`;
    const data=JSON.parse(fs.readFileSync(`public/exams/${id}/questions.json`,'utf8')).questions;
    const def=JSON.parse(fs.readFileSync(`public/exams/${id}/exam.json`,'utf8'));
    const round=def.resources[0].round;
    await page.goto(`${base}/#/e/${id}`);
    await page.getByRole('heading',{name:def.title,exact:true}).waitFor();
    assert.ok((await page.locator('.big').innerText()).includes(String(data.length)));
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    assert.equal(overflow,false);
    // Original PDFs and hidden answer table for the latest round.
    assert.equal(await page.getByRole('link',{name:'문제지 PDF',exact:true}).getAttribute('href'),def.resources[0].questionUrl);
    await page.getByText('정답·배점표 펼치기',{exact:false}).click();
    assert.equal(await page.locator('details .tbl tbody tr').count(),50);
    await page.getByText('정답·배점표 펼치기',{exact:false}).click();
    await page.screenshot({path:path.join(shots,`${level}-home.png`),fullPage:true});
    // One real quiz answer, rating, and persisted progress.
    await page.locator('section').filter({has:page.getByRole('heading',{name:'문제 풀기',exact:true})}).locator('select').first().selectOption(`round-${round}`);
    await page.getByRole('button',{name:/순서대로/}).click();
    const first=data.find(q=>q.category===`round-${round}`);
    await page.locator('.choice').nth(first.answer[0]-1).click();
    await page.getByRole('button',{name:'제출',exact:true}).click();
    await page.getByRole('radio',{name:/별 4개/}).click();
    await page.screenshot({path:path.join(shots,`${level}-question.png`),fullPage:true});
    await page.goto(`${base}/#/e/${id}`);
    await page.getByRole('heading',{name:def.title,exact:true}).waitFor();
    assert.match(await page.locator('.big').innerText(),/^1\s*\//);
    // A complete real 50-question exam, official weights and highest grade.
    await page.getByRole('link',{name:'선택한 회차 풀기',exact:true}).click();
    await page.getByRole('button',{name:'시작하기',exact:true}).click();
    const qs=data.filter(q=>q.category===`round-${round}`).sort((a,b)=>a.no-b.no);
    for (let i=0;i<50;i++) {
      await page.locator('.choice').nth(qs[i].answer[0]-1).click();
      await page.getByRole('button',{name:i===49?'제출':'다음',exact:true}).click();
    }
    await page.getByText('100점',{exact:true}).waitFor();
    assert.equal(await page.locator('.verdict-lg').innerText(),level==='advanced'?'1급':'4급');
    await page.screenshot({path:path.join(shots,`${level}-result.png`),fullPage:true});
  }
  // Corrected question: no option is a factual answer; everyone earns its points.
  await page.goto(`${base}/#/e/korean-history-advanced/mock/round-63`);
  await page.getByRole('button',{name:'시작하기',exact:true}).click();
  await page.getByText('문항 이동 · 제출',{exact:true}).click();
  await page.getByRole('button',{name:'지금 제출',exact:true}).click();
  await page.getByText('2점',{exact:true}).waitFor();
  await page.locator('.nav-grid .cell').nth(41).click();
  await page.getByText('정답 없음 · 전원 정답 처리',{exact:true}).waitFor();
  // The existing driver-license exam still loads its full bank.
  await page.goto(`${base}/#/e/driver-license`);
  await page.getByRole('heading',{name:'운전면허 학과시험',exact:true}).waitFor();
  const driverDef=JSON.parse(fs.readFileSync('public/exams/driver-license/exam.json','utf8'));
  const driverQs=JSON.parse(fs.readFileSync('public/exams/driver-license/questions.json','utf8')).questions;
  const optional=new Set(driverDef.categories.filter(c=>c.optional).map(c=>c.id));
  assert.ok((await page.locator('.big').innerText()).includes(String(driverQs.filter(q=>!optional.has(q.category)).length)));
  assert.deepEqual(errors,[]);
  await browser.close();
  if(testServer) testServer.kill();
  console.log('PASS: mobile layout, both levels, quiz persistence, 100 graded questions, original links, corrected all-credit question, driver regression; no browser/data errors');
})().catch(async e=>{console.error(e);if(activeBrowser) await activeBrowser.close();if(testServer) testServer.kill();process.exitCode=1});
