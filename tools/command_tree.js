// Every command of the server scripts, built from the scripts themselves with a false KubeJS: { f: script, c: 'dune_war order', op, x }
// Used by tools/test_counsel.js and tools/test_no_commands_in_texts.js.
const fs=require('fs'),vm=require('vm'),path=require('path')
const root=path.join(__dirname,'../server/kubejs')
const deep=()=>{const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?function*(){}:k==='then'?undefined:k==='length'?0:k==='prototype'?t.prototype:deep(),apply:()=>deep(),construct:()=>deep(),has:()=>true,set:()=>true})}
const regs=[];let cur=''
class N{constructor(n,arg){this.n=n;this.arg=arg;this.k=[];this.op=false;this.x=false;this.f=cur}
 then(c){this.k.push(c);return this} requires(fn){let r=true;try{r=!!fn({hasPermission:()=>false,player:null,source:deep(),isPlayer:()=>true,server:deep()})}catch(e){r='?'+e.message};if(r!==true)this.op=r===false?true:r;return this} executes(){this.x=true;return this} suggests(){return this} redirect(){return this}
 getName(){return this.n}}
const cbs=[]
const base={console:{info(){},log(){},error(){},warn(){}},ServerEvents:new Proxy({},{get:(t,k)=>k=='commandRegistry'?cb=>cbs.push([cur,cb]):()=>{}}),global:{dewHooks:{}}}
const ctx=vm.createContext(new Proxy(base,{has:(t,k)=>true,get:(t,k)=>{if(k in t)return t[k];if(typeof k==='symbol')return undefined;if(k in globalThis)return globalThis[k];return t[k]=deep()},}))
const dir=root+'/server_scripts/'
let files=fs.readdirSync(dir).filter(f=>f.endsWith('.js')).map(f=>{const t=fs.readFileSync(dir+f,'utf8');const m=t.match(/^\/\/\s*priority:\s*(-?\d+)/m);return{f,t,p:m?+m[1]:0}}).sort((a,b)=>b.p-a.p||(a.f<b.f?-1:1))
const bad=[]
for(const x of files){cur=x.f;try{vm.runInContext(x.t.replace(/^const |^let /gm,'var ').replace(/^class /gm,'var _c=class '),ctx,{filename:x.f})}catch(e){bad.push(x.f+' '+e.message)}}
const C={literal:n=>new N(n),argument:(n)=>new N('<'+n+'>',1)}
for(const [f,cb] of cbs){cur=f;try{cb({commands:C,arguments:deep(),registry:deep(),context:deep(),register:n=>{regs.push(n);return n}})}catch(e){bad.push('CB '+f+' '+e.message)}}
const out=[]
const walk=(n,p,op)=>{const o=op||n.op,q=p+' '+n.n;if(n.x)out.push({f:n.f,c:q.trim(),op:o});n.k.forEach(c=>c&&c.n&&walk(c,q,o))}
regs.forEach(r=>r&&r.n&&walk(r,'',false))
module.exports={commands:out,errors:bad}
