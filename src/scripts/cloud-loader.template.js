// KinderSurprise Cloud Loader (no eval / no Function)
(()=>{
'use strict';
const K='__KS_SCRIPT_KEY__',DN='__KS_DISPLAY_NAME__',CV='__KS_CARD_VERSION__',TK='__KS_VERIFY_TOKEN__';
const OP=K==='opening',B='bundles',R='registry',WB='worldbooks',MT='meta',M='manifest',MF='manifestFull',SS=[B,R,WB,MT],AK='ks_cloud_auto_update_disabled',MP='__KS_CLOUD_MANIFEST_PROMISE__';
const CF='https://ks.ghuaoi.cc.cd/v1',GH='/gh/Minecraft-ZB/kinder-surprise@cloud-dist/v1',U='updated',C='cache',I='initial',P='opening',FB='fallback';
const J=[...['fastly','gcore','cdn'].map(x=>`https://${x}.jsdelivr.net${GH}`),`https://jsdelivr.b-cdn.net${GH}`];
const MB=[CF,...J],AB=[J[0],J[1],CF,J[2],J[3]],G=globalThis,W=typeof window!=='undefined'?window:G.window,D=Date.now,PA=a=>Promise.all(a),OK=Object.keys,IA=Array.isArray,E=s=>new Error(s),isS=x=>typeof x==='string',isF=x=>typeof x==='function',isO=x=>x&&typeof x==='object';
const ok=(f,d)=>{try{return f();}catch{return d;}};
const H=ok(()=>W?.parent&&W.parent!==W?W.parent:null)||W||G,CW=()=>H.__KS_CLOUD_WB__;
const ft=(u,o)=>isF(H.fetch)?H.fetch.call(H,u,o):fetch(u,o),sT=(f,ms)=>isF(H.setTimeout)?H.setTimeout.call(H,f,ms):setTimeout(f,ms),cT=t=>isF(H.clearTimeout)?H.clearTimeout.call(H,t):clearTimeout(t),AC=()=>H.AbortController||G.AbortController;
const loc=()=>!W||ok(()=>/^(127\.0\.0\.1|localhost)$/.test((typeof location!=='undefined'&&location?.hostname)||W.location?.hostname||H.location?.hostname||''),!1);
const hs=u=>ok(()=>new URL(u).hostname,`${u||''}`),ls=()=>ok(()=>H.localStorage||G.localStorage);
const aO=()=>ok(()=>ls()?.getItem(AK)!=='1',!0),sAu=v=>(ok(()=>ls()?.setItem(AK,v?'0':'1')),!!v);
const ts=(t,m)=>ok(()=>(G.toastr||H.toastr)?.[t]?.(m,'KinderSurprise 云端同步')),wn=(...a)=>console.warn(`[KS Cloud:${K}]`,...a);
const cV=(a,b)=>{const q=x=>`${x||''}`.replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0),A=q(a),Q=q(b);for(let i=0;i<Math.max(A.length,Q.length);i++){const d=(A[i]||0)-(Q[i]||0);if(d)return d;}return 0;};
const bs=m=>{const ov=loc()&&H.__KS_CLOUD_BASE_OVERRIDE__,v=isO(ov)&&!IA(ov)?(m?ov.manifestBases:ov.assetBases):ov,a=(isS(v)?[v]:IA(v)?v:[]).map(x=>`${x||''}`.trim().replace(/\/+$/,'')).filter(Boolean);return a.length?a:(m?MB:AB);};
const idb=(st,rw,op,fb)=>new Promise(res=>{
const r=ok(()=>(H.indexedDB||G.indexedDB)?.open('ksCloudCacheV1',2));
if(!r)return res(fb);
r.onupgradeneeded=()=>{const d=r.result;SS.forEach(s=>d.objectStoreNames.contains(s)||d.createObjectStore(s));};
r.onerror=r.onblocked=()=>res(fb);
r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>ok(()=>d.close());let v=fb,end=x=>(ok(()=>d.close()),res(x));ok(()=>{const t=d.transaction(st,rw?'readwrite':'readonly');op(IA(st)?t:t.objectStore(st),x=>(v=x));t.oncomplete=()=>end(v);t.onerror=t.onabort=()=>end(fb);return 1;})||end(fb);};
});
const gI=(s,k)=>idb(s,0,(o,q)=>{o.get(k).onsuccess=e=>q(e.target.result??null);},null);
const pI=(s,k,v)=>idb(s,1,(o,q)=>{o.put(v,k);q(!0);},!1);
const cI=()=>idb(SS,1,(t,q)=>{SS.forEach(s=>t.objectStore(s).clear());q(!0);},!1);
const vrf=async(txt,e,fb)=>{
if(!isS(txt)||!txt)return !1;
const h=`${e?.sha256||e?.hash||''}`.trim().toLowerCase(),by=e?.bytes||0,tk=e?.verifyToken||fb||'';
const raw=G.TextEncoder&&new G.TextEncoder().encode(txt),sub=h&&raw&&ok(()=>G.crypto?.subtle||H.crypto?.subtle);
if(sub?.digest){try{return[...new Uint8Array(await sub.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('')===h;}catch{}}
return(!by||(raw?raw.length:unescape(encodeURIComponent(txt)).length)===by)&&(!tk||txt.includes(tk))&&(by>0||!!tk);
};
const fM=async(list,rel,ms,fn)=>{
const er=[],Ctl=AC();
for(const b of list){
const c=Ctl&&new Ctl(),t=c&&sT(()=>c.abort(),ms);
try{const r=await ft(`${b}/${rel}`,{cache:'no-store',signal:c?.signal});if(!r.ok)throw E(`HTTP ${r.status}`);return{data:await fn(await r.text()),source:hs(b)};}
catch(e){er.push(`${hs(b)}:${e?.message||e}`);}finally{t&&cT(t);}
}
throw E(`${rel}失败(${er.join('|')})`);
};
const gM=f=>{
const n=D(),cur=H[MP];
if(!f&&cur?.promise&&n-cur.ts<5000)return cur.promise;
const p=fM(bs(1),`${M}.json`,4000,t=>{const m=JSON.parse(t);if(!m?.scripts||!m?.registry?.core||!m?.registry?.worlds)throw E(`${M}无效`);return m;})
.then(r=>({m:r.data,s:r.source})).catch(e=>{if(H[MP]?.promise===p)delete H[MP];throw e;});
return(H[MP]={ts:n,promise:p}).promise;
};
const ex=async(code,k)=>{
const src=`${code}\n//# sourceURL=ks-cloud-${k}.js`;
if(loc()&&isF(H.__KS_CLOUD_TEST_EXECUTOR__))return H.__KS_CLOUD_TEST_EXECUTOR__(src,k);
const u=URL.createObjectURL(new Blob([src],{type:'text/javascript;charset=utf-8'}));
try{await import(/* @vite-ignore */u);}finally{ok(()=>URL.revokeObjectURL(u));}
};
const S=H.__KS_CLOUD_STATE__||={cv:CV,v:CV,s:'',at:0,sc:{},rg:{core:null,worlds:{}},rn:{},bg:[],cp:null,nv:'',no:0};
if(S.cv!==CV||S.rn[K]){S.cv=CV;S.no=0;S.cp=null;}
const mt=(m,l)=>({version:m.version||S.v||CV,sha256:m.sha256||'',shortHash:m.shortHash||(m.sha256||'').slice(0,8),bytes:m.bytes||0,source:m.source||'',mode:l,loadMode:l,updatedAt:m.savedAt||D()});
const sS=(m,l)=>(S.sc[K]={key:K,displayName:DN,...mt(m,l)}),go=async(r,l)=>{sS(r,l);await ex(r.code,K);};
const sh=o=>{const r={};for(const k in o)r[k]=o[k]?.sha256||'';return r;};
const lo=v=>cV(v,S.v)<0||cV(v,CV)<0,hS=()=>S.sc[P]?.shortHash||S.rg.core?.shortHash||'';
const pM=async(f,sv)=>{const{m,s}=await gM(f),v=m.version||CV,st=lo(v);if(!st){S.s=s;S.at=D();if(sv)S.v=v;await pI(MT,MF,m);}return{m,s,v,st};};
const svM=(v,s)=>pI(MT,M,{version:v,source:s,savedAt:D()}),uF=o=>{if(o?.loadMode===FB||o?.mode===FB)o.mode=o.loadMode=C;},ofl=v=>{if(!S.no){S.no=1;ts('warning',`离线缓存模式（本地 v${v||CV}）`);}};
const aR=(rg,l)=>{
const ws={};for(const w in rg.w)ws[w]=rg.w[w].data;
const p={core:rg.c.data,worlds:ws};ok(()=>(H.__KS_CLOUD_REGISTRY_PARTS__=p));ok(()=>(G.__KS_CLOUD_REGISTRY_PARTS__=p));
if(l){S.rg.core=mt(rg.c,l);for(const w in rg.w)S.rg.worlds[w]=mt(rg.w[w],l);}
};
const rR=async()=>{
const c=await gI(R,'core'),ord=c?.data?.worldOrder;if(!ord?.length)return null;
const a=await PA(ord.map(w=>gI(R,`world:${w}`))),w={};
for(let i=0;i<ord.length;i++){if(!a[i]?.data)return null;w[ord[i]]=a[i];}
return{c,w};
};
const sO=async(st,k,e,h,v,j,tk)=>{
const f=e?.file;if(!isS(f)||!f||f.includes('..')||/^https?:/i.test(f))throw E('路径无效');
const c=await gI(st,k),has=c&&(j?c.data:c.code);
if(h&&h===e.sha256&&(!j||has))return{rec:c,upd:!1};
if(has&&c.sha256===e.sha256)return{rec:c,upd:h!==e.sha256};
const{data:t,source}=await fM(bs(0),f,10000,async x=>{if(!(await vrf(x,e,tk)))throw E('SHA256不匹配');return x;});
const rec={...e,key:k,version:v,source,savedAt:D(),[j?'data':'code']:j?JSON.parse(t):t};
await pI(st,k,rec);return{rec,upd:!0};
};
const sA=async(m,sk,ss,rc)=>{
const v=m.version||CV,ws=rc?(m.registry.worlds||{}):null;
const[s,r]=await PA([
PA(sk.map(k=>sO(B,k,m.scripts[k],ss[k]||'',v,0,k===K?TK:'').then(x=>({k,e:m.scripts[k],...x})))),
ws?PA([sO(R,'core',m.registry.core,rc.c||'',v,1,'schemaVersion'),...OK(ws).map(w=>sO(R,`world:${w}`,ws[w],rc.w?.[w]||'',v,1,w).then(x=>({w,...x})))]):[],
]);
if(!ws)return{s,reg:null};
const[cR,...wR]=r,w={},keys=cR.upd?['registry:core']:[];
for(const x of wR){w[x.w]=x.rec;if(x.upd)keys.push(`registry:${x.w}`);}
return{s,reg:{c:cR.rec,w,changed:keys.length>0,keys}};
};
const cN=o=>{
if(S.cp)return S.cp;
const p=(async()=>{
const{m,s:src,v,st}=await pM(1,1);
if(st)return{ok:!0,updated:!1,version:S.v||CV,shortHash:hS(),source:src,updatedModules:[],reloaded:[],details:[]};
const sk=OK(m.scripts||{});await svM(v,src);
const{s,reg}=await sA(m,sk,sh(S.sc),{c:S.rg.core?.sha256||'',w:sh(S.rg.worlds)});
S.no=0;uF(S.rg.core);for(const w in S.rg.worlds)uF(S.rg.worlds[w]);for(const k in S.sc)uF(S.sc[k]);
const um=[...reg.keys],rel={},rl=[];if(reg.changed)aR(reg,U);
const dt=s.map(x=>{const hit=!!(x.upd&&x.rec),r=hit?x.rec:(S.sc[x.k]||x.e);if(hit){um.push(x.k);rel[x.k]=x.rec;}return{key:x.k,updated:hit,version:r.version||v,shortHash:r.shortHash||'',source:r.source||src};});
if(!o||o.forceReload!==!1){
for(const k of[P,...sk.filter(x=>x!==P)]){
if(!(rel[k]||reg.changed)||!S.rn[k])continue;
const rec=rel[k]||(await gI(B,k));if(rec?.code){await S.rn[k](rec,U);rl.push(k);}
}
}
const cwb=CW();
if(isF(cwb?.checkAndSyncMountedWorldbooks)){
try{
const w=await cwb.checkAndSyncMountedWorldbooks({manifest:m,source:src,version:v,interactive:o?.interactive!==!1});
if(IA(w?.updatedModules))w.updatedModules.forEach(x=>isS(x)&&!um.includes(x)&&um.push(x));
if(IA(w?.details))w.details.forEach(x=>isO(x)&&dt.push(x));
}catch(e){wn('wbSync:',e?.message||e);}
}
return{ok:!0,updated:um.length>0,version:v,shortHash:m.scripts[P]?.shortHash||reg.c?.shortHash||'',source:src,updatedModules:um,reloaded:rl,details:dt};
})();
return(S.cp=p).finally(()=>{if(S.cp===p)S.cp=null;});
};
S.rn[K]=(r,l)=>go(r,l||U);
H.__KS_CLOUD_SYNC__={
getStatus:()=>({mode:S.sc[P]?.loadMode||S.sc[K]?.loadMode||'cloud',cardVersion:S.cv||CV,version:S.v,shortHash:hS(),source:S.s,autoUpdate:aO(),lastCheckedAt:S.at,scripts:{...S.sc},registry:{core:S.rg.core,worlds:{...S.rg.worlds}},worldbooks:ok(()=>CW()?.getStatus?.(),null)}),
getManifest:f=>pM(!!f,0).then(r=>({manifest:r.m,source:r.s,version:r.v})),
readCachedManifest:()=>gI(MT,MF),
fetchWorldbookShard:(k,e,v)=>sO(WB,k,e,'',v||S.v||CV,1,e?.verifyToken||''),
readCachedWorldbookShard:k=>gI(WB,k),
checkNow:cN,clearCache:async()=>(ok(()=>delete H[MP]),cI()),setAutoUpdate:sAu,isAutoUpdateEnabled:aO,whenIdle:()=>Promise.allSettled(S.bg.slice()),
};
(async()=>{
const cb=await gI(B,K),cr=OP?await rR():null,hasC=cb?.code&&(!OP||cr);
if(hasC&&cV(cb.version,CV)>=0&&(!OP||cV(cr.c?.version||cr.c?.data?.meta?.version,CV)>=0)){
if(OP)aR(cr,C);S.v=cb.version||S.v;await go(cb,C);
if(aO()){
const p=(async()=>{
try{
const{m,s:src,v,st}=await pM(0,0);if(st)return;
const{s,reg}=await sA(m,m.scripts?.[K]?[K]:[],{[K]:cb.sha256},OP?{c:cr.c.sha256,w:sh(cr.w)}:null);
if(s[0]?.upd||reg?.changed){await svM(v,src);if(S.nv!==v){S.nv=v;ts('info',`已后台缓存新版 v${v}，刷新或点击「检查云端更新」生效`);}}
}catch{sS(cb,FB);ofl(cb.version);}
})();
S.bg.push(p);p.finally(()=>{const bi=S.bg.indexOf(p);if(bi>=0)S.bg.splice(bi,1);});
}
return;
}
try{
const{m,s:src,v,st}=await pM(0,1);if(st&&hasC)throw E(`旧清单 v${v}`);if(!m.scripts?.[K]?.file)throw E(`${M}缺少${K}`);
const{s,reg}=await sA(m,[K],{},OP?{c:cr?.c.sha256||'',w:sh(cr?.w)}:null);
if(reg){if(!st)await svM(v,src);aR(reg,I);}
await go(s[0].rec,I);
}catch(e){
if(hasC){if(OP)aR(cr,FB);S.v=cb.version||S.v;await go(cb,FB);ofl(cb.version);return;}
const msg=e?.message||`${e}`;sS({version:CV,source:'error'},'error');wn(msg);
ts('error',`${DN}云端加载失败：${msg}。请检查网络后刷新重试，或改用离线备份卡。`);
}
})().catch(wn);
})();