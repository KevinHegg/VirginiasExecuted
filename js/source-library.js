(function(){
  'use strict';
  const $=id=>document.getElementById(id), q=$('source-query'), type=$('source-type');
  const summary=$('source-summary'), results=$('source-results'), prev=$('prev-source'), next=$('next-source');
  const limit=20; let all=[], page=0;
  function node(tag, text, cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  function link(text, href, cls){const n=node('a',text,cls);n.href=href;return n;}
  function split(s){return (s||'').split(' | ').filter(Boolean);}
  function knownURL(path){return /^(clips|img)\/[A-Za-z0-9_.%/ -]+\.(jpg|jpeg|png|pdf)$/i.test(path)&&!path.includes('..');}
  const MONTHS='January February March April May June July August September October November December'.split(' ');
  const plainDates=s=>s.replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g,(all,y,m,d)=>MONTHS[m-1]?MONTHS[m-1]+' '+Number(d)+', '+y:all);
  const fileName=r=>r.File.split('/').pop();
  /* One plain name for each kind of file. A newspaper image that no entry uses is kept apart. */
  function kind(r){
    if(r.Type==='Newspaper file')return r['Access status']==='Linked to newspaper entry'?'Newspaper clippings':'Other newspaper images, not used in the counts';
    return {'Death record':'Death records','Court record':'Court papers','Case illustration':'Pictures and other documents','Research image':'Pictures and other documents','Exhibit image / document':'Pictures and other documents','Government document':'Pictures and other documents'}[r.Type]||r.Type;
  }
  function titleOf(r){
    if(r.Citation)return plainDates(r.Citation);
    const names=split(r['Name(s)']).join(', ');
    if(names)return names+(r.Date?', '+plainDates(r.Date):'');
    const words=fileName(r).replace(/\.[a-z]+$/i,'').replace(/(\d{4})-(\d\d)-(\d\d)/g,'$1_$2_$3').replace(/-/g,' ').replace(/(\d{4})_(\d\d)_(\d\d)/g,'$1-$2-$3');
    return plainDates(words.charAt(0).toUpperCase()+words.slice(1));
  }
  function one(r){
    const el=node('article',null,'library-result');const info=node('div');
    info.append(node('h3',titleOf(r)));
    const usual=/^Linked /.test(r['Access status']);
    const size=r.Bytes>1048576?(r.Bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(r.Bytes/1024))+' KB';
    info.append(node('p',[usual||!r['Access status']?'':r['Access status'],fileName(r),size].filter(Boolean).join(' · '),'library-file'));
    el.append(info);
    const actions=node('div',null,'library-actions');
    if(knownURL(r.File)){
      const view=window.chronicleView?.(r.File);
      const l=link('View',view||r.File,'open-file');
      l.setAttribute('aria-label','View '+titleOf(r));
      l.target='_blank';l.rel='noopener';el.append(l);
      if(view){
        const source=link('Uncropped image',r.File);
        source.target='_blank';source.rel='noopener';actions.append(source);
      }
    }
    split(r['Execution IDs']).filter(id=>/^anat-[\w-]+$/.test(id)).forEach((id,i)=>actions.append(link((split(r['Name(s)'])[i]||'Execution record')+', case file','index.html#r-'+id)));
    split(r['Article IDs']).filter(id=>/^[AH]\d+$/.test(id)).forEach((id,i,ids)=>actions.append(link(ids.length>1?'Transcript '+id:'Transcript','index.html#news-'+id)));
    split(r['Archive source(s)']).filter(url=>/^https:\/\/(www\.loc\.gov|www\.virginiachronicle\.com)\//.test(url)).forEach(url=>{const l=link(url.includes('loc.gov')?'Full page, Library of Congress':'Full page, Virginia Chronicle',url);l.target='_blank';l.rel='noopener noreferrer';actions.append(l);});
    if(actions.childElementCount)el.append(actions);return el;
  }
  function render(reset){
    if(reset)page=0;
    const terms=q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const filtered=all.filter(r=>(!type.value||kind(r)===type.value)&&terms.every(t=>r.search.includes(t)));
    const pages=Math.max(1,Math.ceil(filtered.length/limit));page=Math.min(page,pages-1);
    summary.textContent=filtered.length.toLocaleString()+' of '+all.length.toLocaleString()+' files'+(filtered.length?' · showing '+(page*limit+1)+'–'+Math.min((page+1)*limit,filtered.length):'');
    results.textContent='';results.append(...filtered.slice(page*limit,(page+1)*limit).map(one));if(!filtered.length)results.append(node('p','No matches. Try a different name, file, or date.'));
    $('source-page').textContent='Page '+(page+1)+' of '+pages;prev.disabled=page===0;next.disabled=page>=pages-1;
  }
  function options(select, values){const c={};values.forEach(v=>c[v]=(c[v]||0)+1);Object.keys(c).sort((a,b)=>c[b]-c[a]).forEach(v=>{const n=node('option',v+' ('+c[v].toLocaleString()+')');n.value=v;select.append(n);});}
  fetch('data/source-assets.json?v=2030a').then(r=>{if(!r.ok)throw Error('Inventory not available');return r.json();}).then(rows=>{
    all=rows.map(r=>({...r,search:(Object.values(r).join(' ')+' '+plainDates(r.Date||'')).toLowerCase()}));
    options(type,all.map(kind));
    [q,type].forEach(el=>el.addEventListener(el===q?'input':'change',()=>render(true)));
    $('source-clear').addEventListener('click',()=>{q.value=type.value='';render(true);q.focus();});
    prev.addEventListener('click',()=>{page--;render(false);summary.scrollIntoView({block:'start'});});
    next.addEventListener('click',()=>{page++;render(false);summary.scrollIntoView({block:'start'});});render(true);
  }).catch(()=>{summary.textContent='';summary.append(node('span','The searchable inventory is unavailable. '),link('Download the CSV instead.','data/source-assets.csv'));prev.disabled=next.disabled=true;});
})();
