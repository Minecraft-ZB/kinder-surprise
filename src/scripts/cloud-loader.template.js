// KinderSurprise Cloud Loader (no eval / no Function)
(()=>{
'use strict';
const K='__KS_SCRIPT_KEY__',DN='__KS_DISPLAY_NAME__',CV='__KS_CARD_VERSION__',TK='__KS_VERIFY_TOKEN__';
const P='opening',OP=K===P,B='bundles',R='registry',WB='worldbooks',MT='meta',M='manifest',MF='manifestFull',SS=[B,R,WB,MT],AK='ks_cloud_auto_update_disabled',MP='__KS_CLOUD_MANIFEST_PROMISE__',RP='__KS_CLOUD_REGISTRY_PARTS__',WF='checkAndSyncMountedWorldbooks';
const CF='https://ks.ghuaoi.cc.cd/v1',GH='/gh/Minecraft-ZB/kinder-surprise@cloud-dist/v1',U='updated',C='cache',I='initial',FB='fallback';
const J=['fastly.','gcore.','cdn.',''].map(x=>`https://${x}jsdelivr.${x?'net':'b-cdn.net'}${GH}`);
const MB=[CF,...J],AB=[J[0],J[1],CF,J[2],J[3]],G=globalThis,W=typeof window!=='undefined'?window:G.window,D=Date.now,PA=a=>Promise.all(a),OK=Object.keys,IA=Array.isArray,E=s=>new Error(s),iS=x=>typeof x==='string',iF=x=>typeof x==='function',iO=x=>x&&typeof x==='object';
const ok=(f,d)=>{try{return f();}catch{return d;}};
const H=ok(()=>W?.parent&&W.parent!==W?W.parent:null)||W||G,CW=()=>H.__KS_CLOUD_WB__;
const bH=(n,f)=>(...a)=>iF(H[n])?H[n](...a):f(...a),ft=bH('fetch',fetch),sT=bH('setTimeout',setTimeout),cT=bH('clearTimeout',clearTimeout),AC=()=>H.AbortController||G.AbortController;
const loc=()=>!W||ok(()=>/^(127\.0\.0\.1|localhost)$/.test((typeof location!=='undefined'&&location?.hostname)||W.location?.hostname||H.location?.hostname||''),!1);
const hs=u=>ok(()=>new URL(u).hostname,`${u||''}`),ls=()=>ok(()=>H.localStorage||G.localStorage);
const aO=()=>ok(()=>ls()?.getItem(AK)!=='1',!0),ts=(t,m)=>ok(()=>(G.toastr||H.toastr)?.[t]?.(m,'KinderSurprise 云端同步')),wn=(...a)=>console.warn(`[KS Cloud:${K}]`,...a);
const cV=(a,b)=>{const q=x=>`${x||''}`.replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0),A=q(a),Q=q(b);for(let i=0;i<Math.max(A.length,Q.length);i++){const d=(A[i]||0)-(Q[i]||0);if(d)return d;}return 0;};
const bs=m=>{const o=loc()&&H.__KS_CLOUD_BASE_OVERRIDE__,v=iO(o)&&!IA(o)?(m?o.manifestBases:o.assetBases):o,a=(iS(v)?[v]:IA(v)?v:[]).map(x=>`${x||''}`.trim().replace(/\/+$/,'')).filter(Boolean);return a.length?a:(m?MB:AB);};
const idb=(s,w,f,z)=>new Promise(q=>{
const r=ok(()=>(H.indexedDB||G.indexedDB)?.open('ksCloudCacheV1',2));if(!r)return q(z);
r.onupgradeneeded=()=>{const d=r.result;SS.forEach(x=>d.objectStoreNames.contains(x)||d.createObjectStore(x));};
r.onerror=r.onblocked=()=>q(z);
r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>ok(()=>d.close());let v=z,e=x=>(ok(()=>d.close()),q(x));ok(()=>{const t=d.transaction(s,w?'readwrite':'readonly');f(IA(s)?t:t.objectStore(s),x=>(v=x));t.oncomplete=()=>e(v);t.onerror=t.onabort=()=>e(z);return 1;})||e(z);};
});
const gI=(s,k)=>idb(s,0,(o,q)=>{o.get(k).onsuccess=e=>q(e.target.result??null);},null);
const pI=(s,k,v)=>idb(s,1,(o,q)=>{o.put(v,k);q(!0);},!1);
const cI=()=>idb(SS,1,(t,q)=>{SS.forEach(s=>t.objectStore(s).clear());q(!0);},!1);
const vrf=async(t,e,f)=>{
if(!iS(t)||!t)return !1;
const h=`${e?.sha256||e?.hash||''}`.trim().toLowerCase(),b=e?.bytes||0,k=e?.verifyToken||f||'',r=G.TextEncoder&&new G.TextEncoder().encode(t),s=h&&r&&ok(()=>G.crypto?.subtle||H.crypto?.subtle);
if(s?.digest){try{return[...new Uint8Array(await s.digest('SHA-256',r))].map(x=>x.toString(16).padStart(2,'0')).join('')===h;}catch{}}
return(!b||(r?r.length:unescape(encodeURIComponent(t)).length)===b)&&(!k||t.includes(k))&&(b>0||!!k);
};
const fM=async(l,p,m,f)=>{
const er=[],Z=AC();
for(const b of l){
const c=Z&&new Z(),t=c&&sT(()=>c.abort(),m);
try{const r=await ft(`${b}/${p}`,{cache:'no-store',signal:c?.signal});if(!r.ok)throw E(`HTTP ${r.status}`);return{data:await f(await r.text()),source:hs(b)};}
catch(e){er.push(`${hs(b)}:${e?.message||e}`);}finally{t&&cT(t);}
}
throw E(`${p}失败(${er.join('|')})`);
};
const gM=f=>{
const n=D(),c=H[MP];if(!f&&c?.promise&&n-c.ts<5000)return c.promise;
const p=fM(bs(1),`${M}.json`,4000,t=>{const m=JSON.parse(t);if(!iS(m?.version)||!m.version.trim())throw E(`${M}缺version`);if(!m?.scripts||!m?.registry?.core||!m?.registry?.worlds)throw E(`${M}无效`);return m;})
.then(r=>({m:r.data,s:r.source})).catch(e=>{if(H[MP]?.promise===p)delete H[MP];throw e;});
return(H[MP]={ts:n,promise:p}).promise;
};
const ex=async(c,k)=>{
const s=`${c}\n//# sourceURL=ks-cloud-${k}.js`;
if(loc()&&iF(H.__KS_CLOUD_TEST_EXECUTOR__))return H.__KS_CLOUD_TEST_EXECUTOR__(s,k);
const u=URL.createObjectURL(new Blob([s],{type:'text/javascript;charset=utf-8'}));
try{await import(/* @vite-ignore */u);}finally{ok(()=>URL.revokeObjectURL(u));}
};
const S=H.__KS_CLOUD_STATE__||={cv:CV,v:CV,s:'',at:0,sc:{},rg:{core:null,worlds:{}},rn:{},bg:[],cp:null,nv:'',no:0,ws:''};
if(S.cv!==CV||S.rn[K]){S.cv=CV;S.no=0;S.cp=null;S.ws='';}
const mt=(m,l)=>{const h=m.sha256||'';return{version:m.version||S.v||CV,sha256:h,shortHash:m.shortHash||h.slice(0,8),bytes:m.bytes||0,source:m.source||'',mode:l,loadMode:l,updatedAt:m.savedAt||D()};};
const sS=(m,l)=>(S.sc[K]={key:K,displayName:DN,...mt(m,l)}),go=async(r,l)=>{sS(r,l);await ex(r.code,K);};
const sh=o=>{const r={};for(const k in o)r[k]=o[k]?.sha256||'';return r;};
const lo=v=>cV(v,S.v)<0||cV(v,CV)<0,hS=()=>S.sc[P]?.shortHash||S.rg.core?.shortHash||'';
const pM=async(f,sv)=>{const{m,s}=await gM(f),v=m.version.trim(),st=lo(v);if(!st){S.s=s;S.at=D();if(sv)S.v=v;await pI(MT,MF,m);}return{m,s,v,st};};
const gMF=async f=>{let r,e;try{r=await pM(!!f,0);}catch(x){e=x;}if(r&&!r.st)return{manifest:r.m,source:r.s,version:r.v};const c=await gI(MT,MF),v=iS(c?.version)?c.version.trim():'';if(v&&!lo(v))return{manifest:c,source:C,version:v};throw e||E(`清单版本过旧 v${r?.v}`);};
const bg=p=>(S.bg.push(p),p.finally(()=>{const i=S.bg.indexOf(p);i>=0&&S.bg.splice(i,1);}),p);
const sW=(m,s,v,r)=>{const c=CW(),t=`${v}:${m.generatedAt||''}`;if(aO()&&S.ws!==t&&iF(c?.[WF])){S.ws=t;return c[WF]({manifest:m,source:s,version:v,interactive:!1,reason:r}).catch(wn);}};
const svM=(v,s)=>pI(MT,M,{version:v,source:s,savedAt:D()}),uF=o=>{if(o?.loadMode===FB||o?.mode===FB)o.mode=o.loadMode=C;},ofl=v=>{if(!S.no){S.no=1;ts('warning',`离线缓存模式（本地 v${v||CV}）`);}};
const aR=(g,l)=>{
const w={};for(const k in g.w)w[k]=g.w[k].data;
const p={core:g.c.data,worlds:w};ok(()=>(H[RP]=p));ok(()=>(G[RP]=p));
if(l){S.rg.core=mt(g.c,l);for(const k in g.w)S.rg.worlds[k]=mt(g.w[k],l);}
};
const rR=async()=>{
const c=await gI(R,'core'),o=c?.data?.worldOrder;if(!o?.length)return null;
const a=await PA(o.map(w=>gI(R,`world:${w}`))),w={};
for(let i=0;i<o.length;i++){if(!a[i]?.data)return null;w[o[i]]=a[i];}
return{c,w};
};
const sO=async(s,k,e,h,v,j,z)=>{
const f=e?.file;if(!iS(f)||!f||f.includes('..')||/^https?:/i.test(f))throw E('路径无效');
const c=await gI(s,k),a=c&&(j?c.data:c.code);
if(h&&h===e.sha256&&(!j||a))return{rec:c,upd:!1};
if(a&&c.sha256===e.sha256)return{rec:c,upd:h!==e.sha256};
const{data:t,source:u}=await fM(bs(0),f,10000,async x=>{if(!(await vrf(x,e,z)))throw E('SHA256不匹配');return x;});
const r={...e,key:k,version:v,source:u,savedAt:D(),[j?'data':'code']:j?JSON.parse(t):t};
await pI(s,k,r);return{rec:r,upd:!0};
};
const sA=async(m,sk,ss,rc)=>{
const v=m.version.trim(),ws=rc?(m.registry.worlds||{}):null;
const[s,r]=await PA([
PA(sk.map(k=>sO(B,k,m.scripts[k],ss[k]||'',v,0,k===K?TK:'').then(x=>({k,e:m.scripts[k],...x})))),
ws?PA([sO(R,'core',m.registry.core,rc.c||'',v,1,'schemaVersion'),...OK(ws).map(w=>sO(R,`world:${w}`,ws[w],rc.w?.[w]||'',v,1,w).then(x=>({w,...x})))]):[],
]);
if(!ws)return{s,reg:null};
const[a,...b]=r,w={},q=a.upd?['registry:core']:[];
for(const x of b){w[x.w]=x.rec;if(x.upd)q.push(`registry:${x.w}`);}
return{s,reg:{c:a.rec,w,changed:q.length>0,keys:q}};
};
const cN=o=>{
if(S.cp)return S.cp;
const p=(async()=>{
const{m,s:u,v,st}=await pM(1,1);
if(st)return{ok:!0,updated:!1,version:S.v||CV,shortHash:hS(),source:u,updatedModules:[],reloaded:[],details:[]};
const sk=OK(m.scripts||{});await svM(v,u);
const{s,reg:g}=await sA(m,sk,sh(S.sc),{c:S.rg.core?.sha256||'',w:sh(S.rg.worlds)});
S.no=0;[S.rg.core,...Object.values(S.rg.worlds),...Object.values(S.sc)].forEach(uF);
const q=[...g.keys],z={},l=[];if(g.changed)aR(g,U);
const d=s.map(x=>{const a=!!(x.upd&&x.rec),r=a?x.rec:(S.sc[x.k]||x.e);if(a){q.push(x.k);z[x.k]=x.rec;}return{key:x.k,updated:a,version:r.version||v,shortHash:r.shortHash||'',source:r.source||u};});
if(!o||o.forceReload!==!1){
for(const k of[P,...sk.filter(x=>x!==P)]){
if(!(z[k]||g.changed)||!S.rn[k])continue;
const b=z[k]||(await gI(B,k));if(b?.code){await S.rn[k](b,U);l.push(k);}
}
}
const c=CW();
if(iF(c?.[WF])){
try{
const w=await c[WF]({manifest:m,source:u,version:v,interactive:o?.interactive!==!1});
if(IA(w?.updatedModules))w.updatedModules.forEach(x=>iS(x)&&!q.includes(x)&&q.push(x));
if(IA(w?.details))w.details.forEach(x=>iO(x)&&d.push(x));
}catch(e){wn('wbSync:',e?.message||e);}
}
return{ok:!0,updated:q.length>0,version:v,shortHash:m.scripts[P]?.shortHash||g.c?.shortHash||'',source:u,updatedModules:q,reloaded:l,details:d};
})();
return(S.cp=p).finally(()=>{if(S.cp===p)S.cp=null;});
};
S.rn[K]=(r,l)=>go(r,l||U);
H.__KS_CLOUD_SYNC__={
getStatus:()=>({mode:S.sc[P]?.loadMode||S.sc[K]?.loadMode||'cloud',cardVersion:S.cv||CV,version:S.v,shortHash:hS(),source:S.s,autoUpdate:aO(),lastCheckedAt:S.at,scripts:{...S.sc},registry:{core:S.rg.core,worlds:{...S.rg.worlds}},worldbooks:ok(()=>CW()?.getStatus?.(),null)}),
getManifest:gMF,readCachedManifest:()=>gI(MT,MF),fetchWorldbookShard:(k,e,v)=>sO(WB,k,e,'',v||S.v||CV,1,e?.verifyToken||''),readCachedWorldbookShard:k=>gI(WB,k),
checkNow:cN,clearCache:async()=>(ok(()=>delete H[MP]),cI()),setAutoUpdate:v=>(ok(()=>ls()?.setItem(AK,v?'0':'1')),!!v),isAutoUpdateEnabled:aO,whenIdle:()=>Promise.allSettled(S.bg.slice()),
};
(async()=>{
const cb=await gI(B,K),cr=OP?await rR():null,hc=cb?.code&&(!OP||cr);
if(hc&&cV(cb.version,CV)>=0&&(!OP||cV(cr.c?.version||cr.c?.data?.meta?.version,CV)>=0)){
if(OP)aR(cr,C);if(cb.version&&cV(cb.version,S.v)>0)S.v=cb.version;await go(cb,C);
if(aO()){
bg((async()=>{
try{
const{m,s:u,v,st}=await pM(0,0);if(st)return;
const{s,reg:g}=await sA(m,m.scripts?.[K]?[K]:[],{[K]:cb.sha256},OP?{c:cr.c.sha256,w:sh(cr.w)}:null);
if(s[0]?.upd||g?.changed){await svM(v,u);if(S.nv!==v){S.nv=v;ts('info',`已后台缓存新版 v${v}，刷新或点击「检查云端更新」生效`);}}
await sW(m,u,v,'loader-swr');
}catch{sS(cb,FB);ofl(cb.version);}
})());
}
return;
}
try{
const{m,s:u,v,st}=await pM(0,1);if(st&&hc)throw E(`旧清单 v${v}`);if(!m.scripts?.[K]?.file)throw E(`${M}缺少${K}`);
const{s,reg:g}=await sA(m,[K],{},OP?{c:cr?.c.sha256||'',w:sh(cr?.w)}:null);
if(g){if(!st)await svM(v,u);aR(g,I);}
await go(s[0].rec,I);
if(!st){const w=sW(m,u,v,'loader-init');if(w)bg(w);}
}catch(e){
if(hc){if(OP)aR(cr,FB);S.v=cb.version||S.v;await go(cb,FB);ofl(cb.version);return;}
const z=e?.message||`${e}`;sS({version:CV,source:'error'},'error');wn(z);
ts('error',`${DN}云端加载失败：${z}。请检查网络后刷新重试，或改用离线备份卡。`);
}
})().catch(wn);
})();
