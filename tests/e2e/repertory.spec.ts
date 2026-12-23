import {test,expect,type Page} from '@playwright/test';

async function revisit(page:Page,title:string){
  await page.goto('/');
  await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','true');
  await page.getByRole('button',{name:'原著重游',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'原著重游'});
  await dialog.getByRole('button',{name:'目录',exact:true}).click();
  await dialog.getByPlaceholder('回数、场名、地点或人物').fill(title);
  await dialog.locator('.shelf-scroll button').filter({hasText:title}).first().click();
  await expect(dialog.locator('.bill-title h2')).toHaveText(title);
  await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
  await expect(dialog.locator('.playhouse')).toHaveAttribute('data-fallback','false');
  return dialog;
}

test('quickly returning to the same beat re-arms the camera and preserves the selected side',async({page})=>{
  const dialog=await revisit(page,'门里没听清');
  const range=dialog.locator('input[aria-label="回放进度"]');
  // Some input pairs commit in React DOM without the intervening canvas
  // being painted. The last seek still needs a live readiness callback.
  await range.evaluate(async input=>{
    const seek=(ms:number)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,String(ms));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    for(let i=0;i<20;i++){
      seek(13501);
      if(i%2)await Promise.resolve();else await frame();
      seek(1525);await frame();await frame();
    }
  });
  await expect(dialog.locator('.replay-main')).toHaveAttribute('data-current-beat','call-1');
  await expect(dialog.locator('.stage-notice')).toHaveCount(0);
  await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
  for(const side of ['inner','outer']){
    await dialog.getByLabel('拍摄视角').selectOption(side);
    await expect(dialog.locator('.replay-main')).toHaveAttribute('data-side',side);
    await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
    await expect(range).toHaveValue('1525');
  }
  await dialog.getByRole('button',{name:'播放',exact:true}).click();
  await expect.poll(async()=>Number(await range.inputValue())).toBeGreaterThan(1525);
  await dialog.getByRole('button',{name:'暂停',exact:true}).click();
  await dialog.getByLabel('退出回放').click();
  await expect(dialog).toHaveCount(0);
});

test('the moonlit offering links to its precise source and unwinds without seeking or asking for a story',async({page})=>{
  const calls:string[]=[];
  page.on('request',req=>{if(req.method()==='POST'&&new URL(req.url()).pathname.includes('simulation'))calls.push(req.url())});
  const dialog=await revisit(page,'月下祭晴雯');
  await dialog.getByRole('button',{name:'减弱动态'}).click();
  await expect(dialog.getByRole('button',{name:'减弱动态'})).toHaveAttribute('aria-pressed','true');
  await dialog.getByRole('button',{name:'原文',exact:true}).click();
  await expect(dialog.locator('mark')).toBeVisible();
  const paused=await dialog.locator('input[aria-label="回放进度"]').inputValue();
  await dialog.getByRole('button',{name:'专注阅读'}).click();
  await expect(dialog.locator('.playhouse')).toHaveCount(0);
  await dialog.getByRole('button',{name:'返回三维演出'}).click();
  await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
  await expect(dialog.locator('input[aria-label="回放进度"]')).toHaveValue(paused);
  expect(calls).toHaveLength(0);
});

test('the light reader opens the exact paused shot and slider keys seek by 500 or 5000 ms',async({page})=>{
  // Playwright's Vite-only .test-dist omits the post-build HTML. Serve the
  // production renderer's in-memory output, then follow its real app link.
  const {html}=await import(new URL('../../scripts/build_reading.mjs',import.meta.url).href);
  await page.route('**/reading.html',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:html}));
  await page.goto('/reading.html');
  await page.locator('#c26 > summary').click();
  await page.locator('#c26 a[href="/#revisit=original80.026.closed-door&beat=call-2"]').click();
  const dialog=page.getByRole('dialog',{name:'原著重游'});
  const main=dialog.locator('.replay-main'),range=dialog.getByRole('slider',{name:'回放进度'});
  await expect(main).toHaveAttribute('data-scene','original80.026.closed-door');
  await expect(main).toHaveAttribute('data-current-beat','call-2');
  await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
  await expect(page).toHaveURL(url=>url.pathname==='/'&&!url.hash&&!url.search);
  // Opening directly from the reader must not start a second 3D renderer.
  await expect(page.locator('.canvas-wrap')).toHaveCount(0);
  expect(await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name)
    .filter(url=>/\/models\/(?:overview|places|sunwen)/.test(url)))).toEqual([]);
  await expect(dialog.getByRole('button',{name:'播放',exact:true})).toBeVisible();
  await expect(range).toHaveValue('5000');
  for(const [key,value,beat] of [
    ['ArrowRight','5500','call-2'],['Shift+ArrowRight','10500','call-2'],
    ['ArrowRight','11000','reply-2'],['Shift+ArrowLeft','6000','call-2'],
    ['ArrowLeft','5500','call-2'],['Shift+ArrowLeft','500','call-1'],
    ['Shift+ArrowLeft','0','call-1'],
  ]){
    await range.press(key);
    await expect(range).toHaveValue(value);
    await expect(main).toHaveAttribute('data-current-beat',beat);
  }
  await expect(range).toBeFocused();
  await dialog.getByLabel('退出回放').click();
  await page.reload();
  await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','true');
  await expect(dialog).toHaveCount(0);
  // A stale link cannot silently open the newly saved bookmark.
  await page.goto('/#revisit=original80.026.closed-door&beat=missing');
  await expect(dialog.getByRole('alert')).toContainText('链接已经失效');
  await expect(dialog.locator('.replay-main')).toHaveCount(0);
});

test.describe('deliberate shot selection',()=>{
  test.use({reducedMotion:'reduce'});

  test('one paragraph links two scenes, then full text jumps to another beat and returns to its garden',async({page})=>{
    await page.goto('/#revisit=original80.027.butterflies&beat=believe');
    const dialog=page.getByRole('dialog',{name:'原著重游'});
    const main=dialog.locator('.replay-main'),text=dialog.locator('.replay-text');
    const sourceLink=(scene:string,beat:string)=>text.locator('a[href="#revisit=original80.027.'+scene+'&beat='+beat+'"]');
    await expect(main).toHaveAttribute('data-current-beat','believe');
    await dialog.getByRole('button',{name:'专注阅读'}).click();
    await expect(dialog.locator('.playhouse')).toHaveCount(0);
    await expect(sourceLink('butterflies','believe').locator('mark')).toBeVisible();
    await expect(sourceLink('visitors','moment')).toBeVisible();
    await sourceLink('visitors','moment').press('Enter');
    await expect(main).toHaveAttribute('data-scene','original80.027.visitors');
    await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
    await expect(sourceLink('visitors','moment')).toHaveAttribute('aria-current','step');
    await expect(text.locator('mark')).toHaveCount(1);
    await dialog.getByRole('button',{name:'展开全回'}).click();
    await sourceLink('butterflies','open').click();
    await expect(main).toHaveAttribute('data-scene','original80.027.butterflies');
    await expect(main).toHaveAttribute('data-current-beat','open');
    await expect(dialog.getByRole('slider',{name:'回放进度'})).toHaveValue('10000');
    await expect(sourceLink('butterflies','open').locator('mark')).toBeVisible();
    await expect(page).toHaveURL(url=>!url.hash);
    await dialog.getByRole('button',{name:'去园中看滴翠亭（原著明记）'}).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.scene-heading h1')).toHaveText('滴翠亭');
    await expect(page.locator('#garden-main')).toBeFocused();
  });

  test('both staged alternatives stay local and return to the first unmodified shot after the fork',async({page})=>{
    const posts:string[]=[];
    page.on('request',req=>{
      const path=new URL(req.url()).pathname;
      if(req.method()==='POST'&&path.startsWith('/api/'))posts.push(path);
    });
    await page.goto('/#revisit=original80.026.closed-door&beat=call-2');
    const dialog=page.getByRole('dialog',{name:'原著重游'});
    const main=dialog.locator('.replay-main'),range=dialog.getByRole('slider',{name:'回放进度'});
    const bookmark=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('daguanyuan.repertory.position.v1')??'null'));
    // Keep the album identity and any world data out of assertion output.
    const archive=()=>page.evaluate(async()=>{
      const values=Object.keys(localStorage).sort().filter(key=>/^daguanyuan\.(simulation|edition|dream)/.test(key))
        .map(key=>[key,localStorage.getItem(key)]);
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(values)))));
    });
    await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
    const origin={scene:'original80.026.closed-door',index:1};
    await expect.poll(bookmark).toEqual(origin);
    const before=await archive();
    await dialog.getByRole('button',{name:'如果',exact:true}).click();
    for(const [title,id,beat] of [['隔门问清','ask','if-voice'],['替她开门','open','if-listen']]){
      await dialog.locator('.variation-options button').filter({hasText:title}).click();
      await expect(main).toHaveAttribute('data-variation',id);
      await expect(main).toHaveAttribute('data-current-beat',beat);
      await expect(dialog.locator('.playhouse')).toHaveAttribute('data-ready','true');
      await expect(dialog.locator('.fiction-label')).toContainText('虚构试演');
      await expect(dialog.locator('.garden-link')).toHaveCount(0);
      await dialog.getByRole('button',{name:'台本',exact:true}).click();
      await expect(dialog.locator('.replay-text mark')).toBeVisible();
      await expect(dialog.locator('.passage-link')).toHaveCount(0);
      await range.press('End');
      await expect(dialog.getByRole('button',{name:'重播',exact:true})).toBeVisible();
      expect(await bookmark()).toEqual(origin);
      expect(await archive()).toEqual(before);
      if(id==='ask')await dialog.getByRole('button',{name:'换个如果'}).click();
    }
    await dialog.getByRole('button',{name:'回到原著'}).click();
    await expect(main).not.toHaveAttribute('data-variation',/.+/);
    await expect(main).toHaveAttribute('data-current-beat','reply-2');
    await expect(range).toHaveValue('11000');
    await dialog.getByRole('button',{name:'原文',exact:true}).click();
    await expect(dialog.locator('.passage-link[aria-current="step"]')).toHaveAttribute('href','#revisit=original80.026.closed-door&beat=reply-2');
    await expect.poll(bookmark).toEqual({...origin,index:2});
    expect(await archive()).toEqual(before);
    expect(posts).toEqual([]);
  });
});
