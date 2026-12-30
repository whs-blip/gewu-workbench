import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function portalTest(page,url) {
  const $=selector=>page.locator(selector);
  const nav=section=>$('nav a[href="#'+section+'"]').click();
  const stats={};
  async function download(selector,name) {
    const [file]=await Promise.all([page.waitForEvent('download'),$(selector).click()]);
    assert.equal(file.suggestedFilename(),name);
    const chunks=[];
    for await(const data of await file.createReadStream()) chunks.push(data);
    return Buffer.concat(chunks).toString('utf8');
  }

  await page.goto(new URL('portal/index.html',url.endsWith('/')?url:url+'/').href);
  await $('#cases summary').first().waitFor();
  stats.registered=await $('#cases summary').count();
  stats.mounted=await $('#cases [data-state="已挂载"]').count();
  assert.equal(stats.registered,17);
  await $('#filters').getByText('游戏',{exact:true}).click();
  assert.equal(await $('#cases summary').count(),4);
  await $('#query').fill('G-04');
  assert.equal(await $('#cases summary').count(),1);
  await $('#cases summary').click();
  assert.match(await $('#cases .details').innerText(),/Pack-00/);

  // Exercise the browser's directory picker with real nested files and a separate byte manifest.
  const evidence=join(root,'evidence');
  await mkdir(evidence,{recursive:true});
  const temp=await mkdtemp(join(evidence,'portal-'));
  try {
    const folder=join(temp,'release');
    await mkdir(join(folder,'src'),{recursive:true});
    const sample={'live.html':'<title>听瓷</title>','src/calibration.js':'export const a=1;','src/data.json':'{}','empty.txt':''};
    const files=[];
    for (const [path,text] of Object.entries(sample)) {
      const data=Buffer.from(text);
      await writeFile(join(folder,path),data);
      files.push({path,size:data.length,sha256:digest(data)});
    }
    await nav('gate');
    async function scan() {
      await $('#folder').setInputFiles(folder);
      await $('#report').waitFor({state:'visible'});
      return JSON.parse(await download('#reportDownload','gate-report.json'));
    }
    await $('#reference').selectOption('none');
    const draft=await scan();
    assert(!draft.hasBaseline&&!draft.integrity&&!draft.complete);
    await $('#reference').selectOption('local');
    await $('#baseline').setInputFiles({name:'reference.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({version:1,algorithm:'SHA-256',files}))});
    await $('#refStatus').filter({hasText:'已读取'}).waitFor();
    const clean=await scan();
    assert(clean.integrity && clean.vectors && !clean.complete);
    assert.equal(clean.reviewPending.length,17);
    assert(clean.missingCredits.includes('CREDITS.md'));
    for(const entry of files)assert.deepEqual(clean.files.find(f=>f.path===entry.path),entry);
    stats.scan={files:clean.files.length,bytes:clean.total,sha256:clean.files.map(f=>f.sha256)};
    await writeFile(join(folder,'src/calibration.js'),'export const a=2;');
    const changed=await scan();
    assert(!changed.integrity && !changed.complete);
    assert.deepEqual(changed.issues.map(i=>i.path),['src/calibration.js']);
    stats.edited=changed.issues.map(i=>i.path);

    await nav('composer');
    await $('#choices input').nth(2).waitFor();
    assert.equal(await $('#skillError').textContent(),'');
    const checks=$('#choices input');
    for(let i=0;i<3;i++)await checks.nth(i).check();
    stats.skills=await $('#choices input:checked').count();
    assert.equal(stats.skills,3);
    const bootstrap=await download('#composeDownload','PROJECT_BOOTSTRAP.md');
    const definitions=JSON.parse(bootstrap.split('~~~json\n')[1].split('\n~~~')[0]);
    assert.deepEqual(definitions,JSON.parse(await readFile(join(root,'KNOBS.json'),'utf8')));
    stats.mergedFields=Object.keys(definitions).length;
    for (const dir of ['','portal/skills/impact-study','portal/skills/section-study']) {
      const md=await readFile(join(root,dir,'SKILL.md'),'utf8');
      assert(bootstrap.includes(md.trimEnd()));
    }
    const imported=join(temp,'local-check');
    await mkdir(imported);
    const doc=await readFile(join(root,'portal/skills/section-study/SKILL.md'),'utf8');
    await writeFile(join(imported,'SKILL.md'),doc.replace('section-study','local-check'));
    await writeFile(join(imported,'KNOBS.json'),JSON.stringify({radius:{...definitions.radius,unit:'cm'}}));
    await $('#skillFolder').setInputFiles(imported);
    await $('#conflicts input').waitFor();
    assert(await $('#composeDownload').isDisabled());
    assert.match(await $('#conflicts').innerText(),/local-check::radius/);
    await $('#conflicts input').fill('radiusCm');
    await $('#conflicts button').click();
    assert(await $('#composeDownload').isEnabled());
    assert.match(await $('#bootstrap').innerText(),/radiusCm ← local-check::radius/);
    stats.resolvedFields=Object.keys(JSON.parse((await $('#bootstrap').innerText()).split('~~~json\n')[1].split('\n~~~')[0])).length;
    assert.equal(stats.resolvedFields,stats.mergedFields+1);

    await nav('contract');
    const template=await download('#blank','contract-template.md');
    assert(template.includes('原始读数及单位'));
    for(const field of ['task','inputs','criteria'])await $('[name="'+field+'"]').fill('门户表单校验');
    await $('[name=result]').selectOption('通过');
    await $('button[type=submit]').click();
    assert.match(await $('#formStatus').innerText(),/补齐/);
    await $('[name=result]').selectOption('');
    const draftText=await download('button[type=submit]','contract.md');
    assert(draftText.includes('草稿 · 无结论'));
    stats.downloads=['gate-report.json','PROJECT_BOOTSTRAP.md','contract-template.md','contract.md'];
    return stats;
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
}
