/* Firebase Realtime Database で「部屋」をつくる（Claudeの外で遊ぶとき用） */
(function(){
 const CFG = window.FB_CONFIG;
 let dbp = null;
 function getDb(){
  if(!dbp) dbp = new Promise((res, rej)=>{
   if(!CFG || !CFG.databaseURL){ rej(new Error('no config')); return; }
   const load = src => new Promise((ok, ng)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ng;document.head.appendChild(s)});
   const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
   load(V+'firebase-app-compat.js').then(()=>load(V+'firebase-database-compat.js')).then(()=>{
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CFG);
    res(app.database());
   }).catch(rej);
  });
  return dbp;
 }
 const myId = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
 async function join(name){
  const db = await getDb();
  if(!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) throw new Error('invalid_argument');
  const base = db.ref('rooms/' + name + '/peers');
  const me = base.child(myId);
  let mine = {}, left = false;
  const subs = [];
  await me.onDisconnect().remove();
  await me.set({ j: JSON.stringify(mine), t: firebase.database.ServerValue.TIMESTAMP });
  return {
   name,
   presence(patch){
    if(left) return Promise.reject(new Error('invalid_argument'));
    for(const k in patch){ if(patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
    return me.set({ j: JSON.stringify(mine), t: firebase.database.ServerValue.TIMESTAMP });
   },
   onPeers(fn, onErr){
    const h = snap => {
     const v = snap.val() || {};
     const peers = Object.keys(v).map(id => {
      let p = {}; try { p = JSON.parse(v[id].j) || {}; } catch(e) {}
      return Object.freeze({ peer: id, by: null, isMe: id === myId, sameTab: id === myId, kind: 'viewer', guest: false, presence: p, updatedAt: Date.now() });
     });
     fn({ peers, joined: [], left: [], updated: [] });
    };
    const e = err => { onErr && onErr({ code: 'upstream_error', message: String(err) }); };
    base.on('value', h, e);
    const un = () => base.off('value', h);
    subs.push(un);
    return un;
   },
   async leave(){
    if(left) return; left = true;
    subs.forEach(u => u()); subs.length = 0;
    try { await me.onDisconnect().cancel(); await me.remove(); } catch(e) {}
   }
  };
 }
 window.FB_ROOM = { available: () => !!(CFG && CFG.databaseURL), join };
})();
