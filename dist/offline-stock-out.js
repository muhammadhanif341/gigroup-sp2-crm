// Only the signed-in storekeeper's stock-out catalogue and unsent issues are kept locally.
const offlineIssues=(()=>{
  const ownerKey='gigroup.stockout.owner';
  let connection, syncing=false, offlineDesk=false;
  const result=request=>new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  function database(){
    if(!connection){
      const request=indexedDB.open('gigroup-stock-out',1);
      request.onupgradeneeded=()=>{
        request.result.createObjectStore('catalogues',{keyPath:'owner'});
        const records=request.result.createObjectStore('outbox',{keyPath:'id'});
        records.createIndex('owner','owner');
      };
      connection=result(request).catch(error=>{connection=null;throw error});
    }
    return connection;
  }
  async function transaction(mode,work){
    const db=await database();
    const tx=db.transaction(['catalogues','outbox'],mode);
    const finished=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Device save interrupted.'));
    });
    try{
      const value=await work(tx.objectStore('catalogues'),tx.objectStore('outbox'));
      await finished;return value;
    }catch(error){try{tx.abort()}catch{}await finished.catch(()=>{});throw error}
  }
  function active(){try{return localStorage.getItem(ownerKey)}catch{return null}}
  function clear(){try{localStorage.removeItem(ownerKey)}catch{}offlineDesk=false}
  function activate(user){if(user?.role==='storekeeper'){try{localStorage.setItem(ownerKey,user.id)}catch{}}else clear()}
  async function remember(user,state,revision){
    if(user?.role!=='storekeeper'||active()!==user.id)return;
    const items=state.items.map(({id,name,qty,uom,location})=>({id,name,qty,uom,location}));
    const posted=new Set(state.tx.filter(t=>t.offlineOwner===user.id).map(t=>t.id));
    await transaction('readwrite',async(catalogues,outbox)=>{
      const old=await result(catalogues.get(user.id));
      if(old && old.revision>revision)return;
      if(old){
        const newer=new Map(old.items.filter(i=>i.syncRevision>revision).map(i=>[i.id,i]));
        for(const item of items){
          const recent=newer.get(item.id);
          if(recent){item.qty=recent.qty;item.syncRevision=recent.syncRevision}
        }
      }
      const entries=await result(outbox.index('owner').getAll(user.id));
      for(const row of entries)if(posted.has(row.id))outbox.delete(row.id);
      catalogues.put({owner:user.id,name:user.name,revision,items,departments:state.departments,at:Date.now()});
    });
  }
  async function snapshot(){
    const owner=active();if(!owner)return null;
    return transaction('readonly',async(c,q)=>{
      const saved=await result(c.get(owner));
      if(!saved || Date.now()-saved.at>7*86400000)return null;
      const entries=await result(q.index('owner').getAll(owner));
      const items=new Map(saved.items.map(item=>[item.id,item]));
      for(const row of entries){const item=items.get(row.issue.item);if(item)item.qty=Math.max(0,item.qty-row.issue.qty)}
      return {saved,entries};
    });
  }
  async function queue(user,issue){
    if(user?.role!=='storekeeper'||active()!==user.id)throw Error('Sign in online as a storekeeper first.');
    await transaction('readwrite',async(c,q)=>{
      const saved=await result(c.get(user.id));
      if(!saved || Date.now()-saved.at>7*86400000)throw Error('Reconnect to refresh this device before saving offline.');
      if(await result(q.get(issue.id)))return;
      const item=saved.items.find(i=>i.id===issue.item);
      const entries=await result(q.index('owner').getAll(user.id));
      const reserved=entries.filter(r=>r.issue.item===issue.item).reduce((n,r)=>n+r.issue.qty,0);
      if(!item || issue.qty>item.qty-reserved+1e-8)throw Error('Insufficient available stock on this device.');
      q.add({id:issue.id,owner:user.id,issue,at:Date.now(),status:'pending'});
    });
  }
  async function showDesk(){
    const view=await snapshot();
    if(!view)return false;
    const {saved,entries}=view;
    if(!offlineDesk)window.mobileBack?.start();
    offlineDesk=true;crmReady=false;crmUser={id:saved.owner,name:saved.name,role:'storekeeper'};
    db={items:saved.items,tx:[],departments:saved.departments};
    syncCompanyDepartments();page='Stock Out';
    document.body.dataset.role='storekeeper';
    document.documentElement.classList.remove('crmblocked');
    document.body.classList.add('offline-stock-out');
    $('offline-queue').replaceChildren(...entries.sort((a,b)=>a.at-b.at).map(row=>{
      const p=document.createElement('p');
      p.textContent=row.issue.item+' · '+row.issue.qty+' '+row.issue.uom+' · '+(row.status==='review'?'Needs review · '+row.reason:'Sync pending');
      if(row.status==='review'){
        const retry=document.createElement('button');retry.textContent='Retry sync';
        retry.onclick=async()=>{
          await transaction('readwrite',async(c,q)=>{const entry=await result(q.get(row.id));if(entry){entry.status='pending';q.put(entry)}});
          await showDesk();await sync();
        };
        p.append(' ',retry);
      }
      return p;
    }));
    $('offline-count').textContent=String(entries.length);
    return true;
  }
  async function sync(){
    if(syncing || !navigator.onLine || !active())return;
    syncing=true;
    try{
      const owner=active();
      const entries=await transaction('readonly',(c,q)=>result(q.index('owner').getAll(owner)));
      let changed=false,synced=0;
      for(const row of entries.sort((a,b)=>a.at-b.at)){
        if(active()!==owner || row.status==='review')continue;
        try{
          const response=await crmRequest('stock-out',{method:'POST',body:JSON.stringify({offlineOwner:owner,issue:row.issue})});
          await transaction('readwrite',async(c,q)=>{
            const saved=await result(c.get(owner));
            if(saved && saved.revision<response.revision){
              const item=saved.items.find(i=>i.id===row.issue.item);
              if(item && (item.syncRevision||0)<=response.revision){item.qty=response.item.qty;item.syncRevision=response.revision;c.put(saved)}
            }
            q.delete(row.id);
          });changed=true;synced++;
        }catch(error){
          if(![409,422,400].includes(error.status))throw error;
          await transaction('readwrite',async(c,q)=>{if(await result(q.get(row.id)))q.put({...row,status:'review',reason:error.message})});
          changed=true;
        }
      }
      if(changed && offlineDesk && !$('modal').open)await showDesk();
      if(synced && offlineDesk)$('offline-message').textContent='Synced · '+synced;
      if(changed && !offlineDesk)await badge();
    }catch(error){
      if(offlineDesk && [401,403].includes(error.status)){clear();location.reload()}
    }finally{syncing=false}
  }
  async function badge(){
    const button=$('offline-entries');if(!button)return;
    if(!active()||crmUser?.role!=='storekeeper'){button.hidden=true;return}
    const count=await transaction('readonly',(c,q)=>result(q.index('owner').count(active())));
    button.hidden=count===0 && navigator.onLine;
    button.textContent='Device entries ('+count+')';
  }
  return {activate,clear,remember,snapshot,queue,showDesk,sync,badge,get desk(){return offlineDesk}};
})();
window.addEventListener('online',()=>offlineIssues.sync());
window.addEventListener('offline',()=>{if(typeof crmUser!=='undefined'&&crmUser?.role==='storekeeper')offlineIssues.badge().catch(()=>{})});
window.addEventListener('storage',e=>{if(e.key==='gigroup.stockout.owner' && offlineIssues.desk && e.newValue!==crmUser?.id)location.reload()});
setInterval(()=>{if(!document.hidden)offlineIssues.sync()},20000);
