// KinderSurprise Cloud Loader (no eval / no Function)
(()=>{
'use strict';
const K='__KS_SCRIPT_KEY__',DN='__KS_DISPLAY_NAME__',CV='__KS_CARD_VERSION__',TK='__KS_VERIFY_TOKEN__';
const OP=K==='opening',B='bundles',R='registry',M='manifest',SS=[B,R,'meta'],AK='ks_cloud_auto_update_disabled',MP='__KS_CLOUD_MANIFEST_PROMISE__';
const CF='https://ks.ghuaoi.cc.cd/v1',GH='/gh/Minecraft-ZB/kinder-surprise@cloud-dist/v1',U='updated',C='cache',I='initial',P='opening',FB='fallback';
const J=[...['fastly','gcore','cdn'].map(x=>`https://${x}.jsdelivr.net${GH}`),`https://jsdelivr.b-cdn.net${GH}`];
const MB=[CF,...J],AB=[J[0],J[1],CF,J[2],J[3]],G=globalThis,W=typeof window!=='undefined'?window:G.window,D=Date.now,PA=a=>Promise.all(a),OK=Object.keys,IA=Array.isArray,E=s=>new Error(s),isS=x=>typeof x==='string',isF=x=>typeof x==='function';
const ok=(f,d)=>{try{return f();}catch{return d;}};
const H=ok(()=>W?.parent&&W.parent!==W?W.parent:null)||W||G;
const ft=(u,o)=>isF(H.fetch)?H.fetch.call(H,u,o):fetch(u,o),sT=(f,ms)=>isF(H.setTimeout)?H.setTimeout.call(H,f,ms):setTimeout(f,ms),cT=t=>isF(H.clearTimeout)?H.clearTimeout.call(H,t):clearTimeout(t),AC=()=>H.AbortController||G.AbortController;
const loc=()=>!W||ok(()=>/^(127\.0\.0\.1|localhost)$/.test((typeof location!=='undefined'&&location?.hostname)||W.location?.hostname||H.location?.hostname||''),!1);
const host=u=>ok(()=>new URL(u).hostname,`${u||''}`),ls=()=>ok(()=>H.localStorage||G.localStorage);
const autoOn=()=>ok(()=>ls()?.getItem(AK)!=='1',!0),setAuto=v=>(ok(()=>ls()?.setItem(AK,v?'0':'1')),!!v);
const toast=(t,m)=>ok(()=>(G.toastr||H.toastr)?.[t]?.(m,'KinderSurprise 云端同步')),warn=(...a)=>console.warn(`[KS Cloud:${K}]`,...a);
const bases=m=>{const ov=loc()&&H.__KS_CLOUD_BASE_OVERRIDE__,v=ov&&typeof ov==='object'&&!IA(ov)?(m?ov.manifestBases:ov.assetBases):ov,a=(isS(v)?[v]:IA(v)?v:[]).map(x=>`${x||''}`.trim().replace(/\/+$/,'')).filter(Boolean);return a.length?a:(m?MB:AB);};
const idb=(st,rw,op,fb)=>new Promise(res=>{
const r=ok(()=>(H.indexedDB||G.indexedDB)?.open('ksCloudCacheV1',1));
if(!r)return res(fb);
r.onupgradeneeded=()=>{const d=r.result;SS.forEach(s=>d.objectStoreNames.contains(s)||d.createObjectStore(s));};
r.onerror=()=>res(fb);
r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>ok(()=>d.close());let v=fb,end=x=>(ok(()=>d.close()),res(x));ok(()=>{const t=d.transaction(st,rw?'readwrite':'readonly');op(IA(st)?t:t.objectStore(st),x=>(v=x));t.oncomplete=()=>end(v);t.onerror=t.onabort=()=>end(fb);return 1;})||end(fb);};
});
const iGet=(s,k)=>idb(s,0,(o,q)=>{o.get(k).onsuccess=e=>q(e.target.result??null);},null);
const iPut=(s,k,v)=>idb(s,1,(o,q)=>{o.put(v,k);q(!0);},!1);
const iClr=()=>idb(SS,1,(t,q)=>{SS.forEach(s=>t.objectStore(s).clear());q(!0);},!1);
const verify=async(txt,e,fb)=>{
if(!isS(txt)||!txt)return !1;
const sha=`${e?.sha256||e?.hash||''}`.trim().toLowerCase(),by=e?.bytes||0,tk=e?.verifyToken||fb||'';
const raw=G.TextEncoder&&new G.TextEncoder().encode(txt),sub=sha&&raw&&ok(()=>G.crypto?.subtle||H.crypto?.subtle);
if(sub?.digest){try{return[...new Uint8Array(await sub.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('')===sha;}catch{}}
return(!by||(raw?raw.length:unescape(encodeURIComponent(txt)).length)===by)&&(!tk||txt.includes(tk))&&(by>0||!!tk);
};
const fMulti=async(list,rel,ms,fn)=>{
const er=[],Ctl=AC();
for(const b of list){
const c=Ctl&&new Ctl(),t=c&&sT(()=>c.abort(),ms);
try{const r=await ft(`${b}/${rel}`,{cache:'no-store',signal:c?.signal});if(!r.ok)throw E(`HTTP ${r.status}`);return{data:await fn(await r.text()),source:host(b)};}
catch(e){er.push(`${host(b)}:${e?.message||e}`);}finally{t&&cT(t);}
}
throw E(`${rel}失败(${er.join('|')})`);
};
const getM=f=>{
const now=D(),cur=H[MP];
if(!f&&cur?.promise&&now-cur.ts<5000)return cur.promise;
const p=fMulti(bases(1),`${M}.json`,4000,t=>{const m=JSON.parse(t);if(!m?.scripts||!m?.registry?.core||!m?.registry?.worlds)throw E(`${M}无效`);return m;})
.then(r=>({m:r.data,s:r.source})).catch(e=>{if(H[MP]?.promise===p)delete H[MP];throw e;});
return(H[MP]={ts:now,promise:p}).promise;
};
const exec=async(code,k)=>{
const src=`${code}\n//# sourceURL=ks-cloud-${k}.js`;
if(loc()&&isF(H.__KS_CLOUD_TEST_EXECUTOR__))return H.__KS_CLOUD_TEST_EXECUTOR__(src,k);
const u=URL.createObjectURL(new Blob([src],{type:'text/javascript;charset=utf-8'}));
try{await import(/* @vite-ignore */u);}finally{ok(()=>URL.revokeObjectURL(u));}
};
const S=H.__KS_CLOUD_STATE__||(H.__KS_CLOUD_STATE__={cv:CV,v:CV,s:'',at:0,sc:{},rg:{core:null,worlds:{}},rn:{},bg:[],cp:null,nv:'',no:0});
if(S.cv!==CV||S.rn[K]){S.cv=CV;S.no=0;S.cp=null;}
const meta=(m,loadMode)=>({version:m.version||S.v||CV,sha256:m.sha256||'',shortHash:m.shortHash||(m.sha256||'').slice(0,8),bytes:m.bytes||0,source:m.source||'',mode:loadMode,loadMode,updatedAt:m.savedAt||D()});
const setS=(m,md)=>(S.sc[K]={key:K,displayName:DN,...meta(m,md)}),go=async(rec,md)=>{setS(rec,md);await exec(rec.code,K);};
const shas=o=>{const r={};for(const k in o)r[k]=o[k]?.sha256||'';return r;};
const pullM=async(f,sv)=>{const{m,s}=await getM(f),v=m.version||CV;S.s=s;S.at=D();if(sv)S.v=v;return{m,s,v};};
const saveM=(v,s)=>iPut('meta',M,{version:v,source:s,savedAt:D()});
const unFb=o=>{if(o?.loadMode===FB||o?.mode===FB)o.mode=o.loadMode=C;};
const applyReg=(reg,md)=>{
const worlds={};for(const w in reg.w)worlds[w]=reg.w[w].data;
const p={core:reg.c.data,worlds};ok(()=>(H.__KS_CLOUD_REGISTRY_PARTS__=p));ok(()=>(G.__KS_CLOUD_REGISTRY_PARTS__=p));
if(md){S.rg.core=meta(reg.c,md);for(const w in reg.w)S.rg.worlds[w]=meta(reg.w[w],md);}
};
const readReg=async()=>{
const c=await iGet(R,'core'),ord=c?.data?.worldOrder;if(!ord?.length)return null;
const a=await PA(ord.map(w=>iGet(R,`world:${w}`))),w={};
for(let i=0;i<ord.length;i++){if(!a[i]?.data)return null;w[ord[i]]=a[i];}
return{c,w};
};
const syncOne=async(st,k,e,sha,ver,j,tk)=>{
const f=e?.file;if(!isS(f)||!f||f.includes('..')||/^https?:/i.test(f))throw E('路径无效');
const c=await iGet(st,k),has=c&&(j?c.data:c.code);
if(sha&&sha===e.sha256&&(!j||has))return{rec:c,upd:!1};
if(has&&c.sha256===e.sha256)return{rec:c,upd:sha!==e.sha256};
const{data:txt,source}=await fMulti(bases(0),f,10000,async t=>{if(!(await verify(t,e,tk)))throw E('SHA256不匹配');return t;});
const rec={...e,key:k,version:ver,source,savedAt:D(),[j?'data':'code']:j?JSON.parse(txt):txt};
await iPut(st,k,rec);return{rec,upd:!0};
};
const syncAll=async(m,sk,ss,rc)=>{
const v=m.version||CV,ws=rc?(m.registry.worlds||{}):null;
const[s,r]=await PA([
PA(sk.map(k=>syncOne(B,k,m.scripts[k],ss[k]||'',v,0,k===K?TK:'').then(x=>({k,e:m.scripts[k],...x})))),
ws?PA([syncOne(R,'core',m.registry.core,rc.c||'',v,1,'schemaVersion'),...OK(ws).map(w=>syncOne(R,`world:${w}`,ws[w],rc.w?.[w]||'',v,1,w).then(x=>({w,...x})))]):[],
]);
if(!ws)return{s,reg:null};
const[cR,...wR]=r,w={},keys=cR.upd?['registry:core']:[];
for(const x of wR){w[x.w]=x.rec;if(x.upd)keys.push(`registry:${x.w}`);}
return{s,reg:{c:cR.rec,w,changed:keys.length>0,keys}};
};
const checkNow=opts=>{
if(S.cp)return S.cp;
const p=(async()=>{
const{m,s:src,v}=await pullM(1,1),sk=OK(m.scripts||{});await saveM(v,src);
const{s,reg}=await syncAll(m,sk,shas(S.sc),{c:S.rg.core?.sha256||'',w:shas(S.rg.worlds)});
S.no=0;unFb(S.rg.core);for(const w in S.rg.worlds)unFb(S.rg.worlds[w]);for(const k in S.sc)unFb(S.sc[k]);
const um=[...reg.keys],rel={},rl=[];if(reg.changed)applyReg(reg,U);
const dt=s.map(x=>{const hit=!!(x.upd&&x.rec),r=hit?x.rec:(S.sc[x.k]||x.e);if(hit){um.push(x.k);rel[x.k]=x.rec;}return{key:x.k,updated:hit,version:r.version||v,shortHash:r.shortHash||'',source:r.source||src};});
if(!opts||opts.forceReload!==!1){
for(const k of[P,...sk.filter(x=>x!==P)]){
if(!(rel[k]||reg.changed)||!S.rn[k])continue;
const rec=rel[k]||(await iGet(B,k));if(rec?.code){await S.rn[k](rec,U);rl.push(k);}
}
}
return{ok:!0,updated:um.length>0,version:v,shortHash:m.scripts[P]?.shortHash||reg.c?.shortHash||'',source:src,updatedModules:um,reloaded:rl,details:dt};
})();
return(S.cp=p).finally(()=>{if(S.cp===p)S.cp=null;});
};
S.rn[K]=(rec,md)=>go(rec,md||U);
H.__KS_CLOUD_SYNC__={
getStatus:()=>({mode:S.sc[P]?.loadMode||S.sc[K]?.loadMode||'cloud',cardVersion:S.cv||CV,version:S.v,shortHash:S.sc[P]?.shortHash||S.rg.core?.shortHash||'',source:S.s,autoUpdate:autoOn(),lastCheckedAt:S.at,scripts:{...S.sc},registry:{core:S.rg.core,worlds:{...S.rg.worlds}}}),
checkNow,clearCache:async()=>(ok(()=>delete H[MP]),iClr()),setAutoUpdate:setAuto,isAutoUpdateEnabled:autoOn,whenIdle:()=>Promise.allSettled(S.bg.slice()),
};
(async()=>{
const cb=await iGet(B,K),cr=OP?await readReg():null;
if(cb?.code&&(!OP||cr)){
if(OP)applyReg(cr,C);S.v=cb.version||S.v;await go(cb,C);
if(autoOn()){
const p=(async()=>{
try{
const{m,s:src,v}=await pullM(0,0),{s,reg}=await syncAll(m,m.scripts?.[K]?[K]:[],{[K]:cb.sha256},OP?{c:cr.c.sha256,w:shas(cr.w)}:null);
if(s[0]?.upd||reg?.changed){await saveM(v,src);if(S.nv!==v){S.nv=v;toast('info',`已后台缓存新版 v${v}，刷新或点击「检查云端更新」生效`);}}
}catch{setS(cb,FB);if(!S.no){S.no=1;toast('warning',`离线缓存模式（本地 v${cb.version||CV}）`);}}
})();
S.bg.push(p);p.finally(()=>{const bi=S.bg.indexOf(p);if(bi>=0)S.bg.splice(bi,1);});
}
return;
}
try{
const{m,s:src,v}=await pullM(0,1);if(!m.scripts?.[K]?.file)throw E(`${M}缺少${K}`);
const{s,reg}=await syncAll(m,[K],{},OP?{c:cr?.c.sha256||'',w:shas(cr?.w)}:null);
if(reg){await saveM(v,src);applyReg(reg,I);}
await go(s[0].rec,I);
}catch(e){
const msg=e?.message||`${e}`;setS({version:CV,source:'error'},'error');warn(msg);
toast('error',`${DN}云端加载失败：${msg}。请检查网络后刷新重试，或改用离线备份卡。`);
}
})().catch(warn);
})();
