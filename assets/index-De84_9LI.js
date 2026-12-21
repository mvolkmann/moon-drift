var ci=Object.defineProperty;var er=s=>{throw TypeError(s)};var hi=(s,n,e)=>n in s?ci(s,n,{enumerable:!0,configurable:!0,writable:!0,value:e}):s[n]=e;var k=(s,n,e)=>hi(s,typeof n!="symbol"?n+"":n,e),pt=(s,n,e)=>n.has(s)||er("Cannot "+e);var m=(s,n,e)=>(pt(s,n,"read from private field"),e?e.call(s):n.get(s)),C=(s,n,e)=>n.has(s)?er("Cannot add the same private member more than once"):n instanceof WeakSet?n.add(s):n.set(s,e),D=(s,n,e,r)=>(pt(s,n,"write to private field"),r?r.call(s,e):n.set(s,e),e),d=(s,n,e)=>(pt(s,n,"access private method"),e);(function(){const n=document.createElement("link").relList;if(n&&n.supports&&n.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))r(i);new MutationObserver(i=>{for(const t of i)if(t.type==="childList")for(const o of t.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&r(o)}).observe(document,{childList:!0,subtree:!0});function e(i){const t={};return i.integrity&&(t.integrity=i.integrity),i.referrerPolicy&&(t.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?t.credentials="include":i.crossOrigin==="anonymous"?t.credentials="omit":t.credentials="same-origin",t}function r(i){if(i.ep)return;i.ep=!0;const t=e(i);fetch(i.href,t)}})();const B=5,de=5,Ae=6,di=["north","south","east","west"],Se=Object.freeze({x:B>>1,y:de>>1}),Me=["beginner","intermediate","advanced","expert"],fi={north:{x:0,y:-1},south:{x:0,y:1},east:{x:1,y:0},west:{x:-1,y:0}};function Sr(s){for(const n of s.rovers)Object.freeze(n);return Object.freeze(s.rovers),Object.freeze(s)}function at(s){const n=s.rovers.slice().sort((e,r)=>e.id-r.id).map(e=>({id:e.id,x:e.x,y:e.y,flagship:e.flagship??!1}));return Sr({width:s.grid.width,height:s.grid.height,rovers:n})}function $e(s){const n=s.rovers.find(e=>e.flagship);return n!==void 0&&n.x===Se.x&&n.y===Se.y}function pi(s,n){return n.x>=0&&n.x<s.width&&n.y>=0&&n.y<s.height}function gi(s,n){return s.rovers.find(e=>e.x===n.x&&e.y===n.y)}function lt(s,n,e){const r=s.rovers.find(h=>h.id===n);if(r===void 0)return null;const i=fi[e];let t=r.x,o=r.y;const a=[];for(;;){const h={x:t+i.x,y:o+i.y};if(!pi(s,h))return null;if(gi(s,h)!==void 0)break;a.push(h),t=h.x,o=h.y}return a.length===0?null:a}function ut(s,n){return s.rovers.some(r=>r.id===n)?di.filter(r=>lt(s,n,r)!==null):[]}function Er(s){const n=[];for(const e of s.rovers)for(const r of ut(s,e.id))n.push({roverId:e.id,direction:r});return n}function Xt(s,n){if($e(s))return{ok:!1,reason:"game-won"};if(s.rovers.find(a=>a.id===n.roverId)===void 0)return{ok:!1,reason:"unknown-rover"};const r=lt(s,n.roverId,n.direction);if(r===null)return{ok:!1,reason:"blocked"};const i=r[r.length-1],t=s.rovers.map(a=>a.id===n.roverId?{...a,x:i.x,y:i.y}:a),o=Sr({...s,rovers:t});return{ok:!0,board:o,won:$e(o),path:r}}class mi{constructor(n){k(this,"puzzle");k(this,"current");k(this,"past",[]);k(this,"future",[]);k(this,"selectedId",null);k(this,"listeners",new Set);this.puzzle=n,this.current=at(n)}get board(){return this.current}get moveCount(){return this.past.length}get isWon(){return $e(this.current)}get canUndo(){return this.past.length>0}get canRedo(){return this.future.length>0}get selectedRoverId(){return this.selectedId}moveHistory(){return this.past.map(n=>n.move)}select(n){return n!==null&&!this.current.rovers.some(e=>e.id===n)?!1:(this.selectedId=n,this.notify(),!0)}legalMovesFor(n){return ut(this.current,n)}legalMovesForSelected(){return this.selectedId===null?[]:ut(this.current,this.selectedId)}move(n){if(this.isWon)return{ok:!1,reason:"game-won"};if(this.selectedId===null)return{ok:!1,reason:"no-selection"};const e={roverId:this.selectedId,direction:n},r=Xt(this.current,e);return r.ok&&(this.past.push({board:this.current,move:e}),this.future=[],this.current=r.board,this.notify()),r}undo(){const n=this.past.pop();return n===void 0?!1:(this.future.push({board:this.current,move:n.move}),this.current=n.board,this.notify(),!0)}redo(){const n=this.future.pop();return n===void 0?!1:(this.past.push({board:this.current,move:n.move}),this.current=n.board,this.notify(),!0)}restart(){this.current=at(this.puzzle),this.past=[],this.future=[],this.selectedId=null,this.notify()}subscribe(n){return this.listeners.add(n),()=>{this.listeners.delete(n)}}notify(){for(const n of this.listeners)n()}}const vi="tycho-04",yi="Tycho Crossing",bi="intermediate",wi={width:5,height:5},xi=[{id:0,x:2,y:3,flagship:!0},{id:1,x:3,y:2},{id:2,x:0,y:1},{id:3,x:4,y:3},{id:4,x:3,y:0}],ki={id:vi,name:yi,tier:bi,grid:wi,rovers:xi},Ai="lunar-23",Si="Lunar Lockout 23",Ei="advanced",Ti={width:5,height:5},Ci=[{id:0,x:1,y:4,flagship:!0},{id:1,x:1,y:0},{id:2,x:0,y:1},{id:3,x:3,y:1},{id:4,x:4,y:3}],Pi={id:Ai,name:Si,tier:Ei,grid:Ti,rovers:Ci};function gt(s){return typeof s=="object"&&s!==null&&!Array.isArray(s)}function tr(s,n,e){return typeof s=="number"&&Number.isInteger(s)&&s>=n&&s<=e}function Kt(s){const n=[];if(!gt(s))return{ok:!1,errors:["puzzle must be an object"]};const{id:e,name:r,tier:i,grid:t,rovers:o}=s;(typeof e!="string"||e.length===0)&&n.push("id must be a non-empty string"),(typeof r!="string"||r.length===0)&&n.push("name must be a non-empty string"),(typeof i!="string"||!Me.includes(i))&&n.push(`tier must be one of: ${Me.join(", ")}`);const a=gt(t)?t:void 0;if(a===void 0?n.push("grid must be an object"):(a.width!==B||a.height!==de)&&n.push(`grid must be ${B}x${de}`),"exit"in s&&n.push("exit is not part of the puzzle schema — the entry port is fixed at the grid center"),!Array.isArray(o)||o.length<1||o.length>Ae)n.push(`rovers must be an array of 1..${Ae} rovers`);else{const h=new Set,f=new Set;let p=0;for(const[c,g]of o.entries()){if(!gt(g)){n.push(`rovers[${c}] must be an object`);continue}const{id:u,x:y,y:v,flagship:b}=g;if(typeof u!="number"||!Number.isInteger(u)||u<0?n.push(`rovers[${c}].id must be a non-negative integer`):h.has(u)?n.push(`duplicate rover id ${u}`):h.add(u),!tr(y,0,B-1)||!tr(v,0,de-1)){n.push(`rovers[${c}] position must be an integer cell inside the grid`);continue}b!==void 0&&typeof b!="boolean"&&n.push(`rovers[${c}].flagship must be a boolean`),b===!0&&(p+=1);const P=v*B+y;f.has(P)?n.push(`rovers[${c}] overlaps another rover`):f.add(P)}(p===0||p>1)&&n.push("puzzle must have exactly one flagship rover")}return n.length>0?{ok:!1,errors:n}:{ok:!0,value:s}}const Tr=Object.freeze([ki,Pi]);function Ii(){const s=[];for(const[n,e]of Tr.entries()){const r=Kt(e);if(!r.ok)throw new Error(`puzzle at index ${n} failed validation: ${r.errors.join("; ")}`);s.push(r.value)}return s}function rr(s){for(const n of Tr){const e=Kt(n);if(e.ok&&e.value.id===s)return e.value}}const Ri=Ii(),ze=5,Cr=(1<<ze)-1;function Li(s,n){if(n.x<0||n.x>=s.width||n.y<0||n.y>=s.height)throw new Error(`cell out of bounds: (${n.x}, ${n.y})`);return n.y*s.width+n.x}function Mi(s,n){if(n<0||n>=s.width*s.height)throw new Error(`index out of bounds: ${n}`);return{x:n%s.width,y:Math.floor(n/s.width)}}function ir(s){if(s.width*s.height>1<<ze)throw new Error("board too large for packed state encoding");let n=0;for(let e=0;e<Ae;e++){const r=s.rovers[e],i=r===void 0?Cr:Li(s,r);n|=i<<e*ze}return n}function $i(s){const n=(1<<ze)-1,e=[];for(let r=0;r<Ae;r++){const i=s>>>r*ze&n;e.push(i===Cr?null:i)}return e}function zi(s,n,e){if(e.maxNodes<1||e.maxDepth<1)throw new Error("breadthFirst limits must be >= 1");const r=[{code:s,parent:-1,item:void 0,depth:0}],i=new Set([s]);let t=0,o=0;for(;t<r.length;){if(o>=e.maxNodes)return{status:"node-limit",explored:o,items:[]};const a=r[t];if(t+=1,a.depth>=e.maxDepth)return{status:"depth-limit",explored:o,items:[]};o+=1;for(const h of n(a.code)){if(h.goal)return{status:"found",explored:o,items:Oi(r,t-1,h.item)};i.has(h.code)||(i.add(h.code),r.push({code:h.code,parent:t-1,item:h.item,depth:a.depth+1}))}}return{status:"exhausted",explored:o,items:[]}}function Oi(s,n,e){const r=[e];for(let i=n;i!==0;i=s[i].parent){const t=s[i].item;t!==void 0&&r.unshift(t)}return r}const Ni=5e5,ji=200;function Zt(s,n={}){return Pr(at(s),n)}function Pr(s,n={}){if($e(s))return{status:"already-won",solution:[],explored:0};const e=n.maxNodes??Ni,r=n.maxDepth??ji,i=o=>{const a=Di(s,o),h=[];for(const f of Er(a)){const p=Xt(a,f);p.ok&&h.push({code:ir(p.board),item:f,goal:p.won})}return h},t=zi(ir(s),i,{maxNodes:e,maxDepth:r});return{status:t.status,solution:t.items,explored:t.explored}}function Di(s,n){const e=$i(n),r=s.rovers.map((i,t)=>{const o=e[t];if(o===null)throw new Error(`packed state lost slot ${t} of rover ${i.id}`);const a=Mi(s,o);return{...i,x:a.x,y:a.y}});return{width:s.width,height:s.height,rovers:r}}const _i="/api/omlx/v1/chat/completions",Hi="mlx-qwen4-4bit",qi=8192,Wi={red:0,orange:1,green:2,purple:3,yellow:4,blue:5},Fi=["You transcribe photos of a 5x5 sliding-puzzle board into structured data.","","The board is a 5x5 grid. The center cell (x=2, y=2) is the airlock — the","win target; rovers may start anywhere, including on the airlock. Every","coloured token on the grid is a rover; its colour is one of red, orange,","green, purple, yellow, blue. The red token is the goal rover (flagship).","","Coordinates are 0-based: x = column from the left (0-4), y = row from the","top (0-4).","","Reply with ONLY a JSON object, no prose and no markdown fences:",'{"rovers":[{"color":"red","x":1,"y":4},{"color":"orange","x":1,"y":0}]}',"One entry per token visible on the board."].join(`
`);function sr(s){return typeof s=="object"&&s!==null&&!Array.isArray(s)}function Bi(s){const n=s.indexOf("{"),e=s.lastIndexOf("}");if(n===-1||e<=n)return null;try{return JSON.parse(s.slice(n,e+1))}catch{return null}}function Ui(s){if(!sr(s)||!Array.isArray(s.rovers))return{ok:!1,message:"transcription did not contain a rovers array"};const n=[];for(const[i,t]of s.rovers.entries()){if(!sr(t))return{ok:!1,message:`rovers[${i}] was not an object`};const{color:o,x:a,y:h}=t,f=String(o).toLowerCase(),p=Wi[f];if(p===void 0)return{ok:!1,message:`rovers[${i}]: unknown colour "${String(o)}"`};if(typeof a!="number"||typeof h!="number")return{ok:!1,message:`rovers[${i}]: missing x/y coordinates`};n.push(f==="red"?{id:p,x:a,y:h,flagship:!0}:{id:p,x:a,y:h})}const r=Kt({id:"photo-import",name:"Photo import",tier:"advanced",grid:{width:B,height:de},rovers:n});return r.ok?{ok:!0,puzzle:r.value}:{ok:!1,message:r.errors.join("; ")}}async function Vi(s,n={}){var f,p;const e=n.fetchImpl??globalThis.fetch;let r;try{const c=await e(_i,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:n.model??Hi,max_tokens:qi,messages:[{role:"system",content:Fi},{role:"user",content:[{type:"text",text:"Transcribe this puzzle board."},{type:"image_url",image_url:{url:s}}]}]})});if(!c.ok)return{ok:!1,message:`vision server responded with HTTP ${c.status}`};r=await c.json()}catch(c){return{ok:!1,message:`vision server unreachable — is the dev server running with the oMLX proxy? (${String(c)})`}}const i=(f=r.choices)==null?void 0:f[0],t=(p=i==null?void 0:i.message)==null?void 0:p.content;if(typeof t!="string")return{ok:!1,message:(i==null?void 0:i.finish_reason)==="length"?"the vision model ran out of tokens before finishing the transcription — try again":"vision server returned no transcription"};const o=Bi(t);if(o===null)return{ok:!1,message:"the vision model did not return JSON"};const a=Ui(o);if(!a.ok)return{ok:!1,message:a.message};const h=Zt(a.puzzle);return h.status!=="found"?{ok:!1,message:h.status==="already-won"?"the transcribed board is already solved — the flagship starts on the airlock":`transcribed layout is not solvable (${h.status})`}:{ok:!0,puzzle:a.puzzle,par:h.solution.length}}const Gi=2048;function Xi(s,n,e){const r=Math.max(n,e);if(r<=s)return{width:n,height:e};const i=s/r;return{width:Math.max(1,Math.round(n*i)),height:Math.max(1,Math.round(e*i))}}async function Ki(s,n={}){const e=n.loadImage??Zi,r=n.encode??Ji,i=await e(s),t=i.naturalWidth||i.width,o=i.naturalHeight||i.height;return r(i,Xi(Gi,t,o))}function Zi(s){return new Promise((n,e)=>{const r=URL.createObjectURL(s),i=new Image;i.onload=()=>{URL.revokeObjectURL(r),n(i)},i.onerror=()=>{URL.revokeObjectURL(r),e(new Error(`this browser cannot decode that photo (${s.type||"unknown type"}); try a PNG or JPEG`))},i.src=r})}function Ji(s,n){const e=document.createElement("canvas");e.width=n.width,e.height=n.height;const r=e.getContext("2d");if(r===null)throw new Error("this browser cannot re-encode images (no canvas 2d)");return r.fillStyle="#ffffff",r.fillRect(0,0,e.width,e.height),r.drawImage(s,0,0,n.width,n.height),e.toDataURL("image/jpeg",.92)}function Yi(s){let n=s>>>0;return()=>{n=n+1831565813>>>0;let e=n;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function Qi(s,n){return Math.floor(s()*n)}function es(s,n){for(let e=n.length-1;e>0;e--){const r=Qi(s,e+1),i=n[e];n[e]=n[r],n[r]=i}return n}function ts(s){let n=2166136261;for(let e=0;e<s.length;e++)n^=s.charCodeAt(e),n=Math.imul(n,16777619);return n>>>0}const Ir={beginnerMaxPar:2,intermediateMinPar:3,intermediateMaxPar:4,advancedMinPar:5,advancedMaxPar:6,beginnerMaxEngaged:3,intermediateMinEngaged:1,expertMinEngaged:4,expertMinRepeatMoves:2};function rs(s,n){let e=at(s);const r=new Set;let i=0,t=0;for(const o of n){t+=Er(e).length,r.has(o.roverId)&&(i+=1),r.add(o.roverId);const a=Xt(e,o);if(!a.ok)throw new Error(`solution step rejected by the engine: ${a.reason}`);e=a.board}return{optimalMoves:n.length,roversEngaged:r.size,repeatMoves:i,avgBranchingOnPath:n.length===0?0:t/n.length}}function is(s,n=Ir){const e=n,r=s.optimalMoves;return r<1?null:r>e.advancedMaxPar||s.roversEngaged>=e.expertMinEngaged&&s.repeatMoves>=e.expertMinRepeatMoves?"expert":r>=e.advancedMinPar&&r<=e.advancedMaxPar?"advanced":r>=e.intermediateMinPar&&r<=e.intermediateMaxPar&&s.roversEngaged>=e.intermediateMinEngaged?"intermediate":r<=e.beginnerMaxPar&&s.roversEngaged<=e.beginnerMaxEngaged?"beginner":null}const ss={beginner:3,intermediate:5,advanced:6,expert:6},ns=2e3,os=2;function as(s,n){const e=Se.y*B+Se.x,r=[];for(let t=0;t<de;t++)for(let o=0;o<B;o++){const a=t*B+o;a!==e&&r.push(a)}es(s,r);const i=r.slice(0,n).map((t,o)=>({id:o,x:t%B,y:Math.floor(t/B),...o===0?{flagship:!0}:{}}));return{grid:{width:B,height:de},rovers:i}}function ls(){return{unsolvable:0,truncated:0,alreadyWon:0,tooEasy:0,offTier:0}}function Rr(s){const{seed:n,tier:e}=s;if(!Number.isInteger(n))throw new RangeError("seed must be an integer");if(!Me.includes(e))throw new RangeError(`unknown tier: ${String(e)}`);const r=s.count??1,i=s.roverCount??ss[e],t=s.maxCandidates??ns;if(!Number.isInteger(r)||r<1)throw new RangeError("count must be a positive integer");if(!Number.isInteger(i)||i<1||i>Ae)throw new RangeError(`roverCount must be an integer in 1..${Ae}`);if(!Number.isInteger(t)||t<1)throw new RangeError("maxCandidates must be a positive integer");const o=Yi(n),a=[],h=ls();let f=0,p=!0;for(let c=0;c<r;c++){let g=null;for(let u=0;u<t&&g===null;u++){f+=1;const y=as(o,i),v={id:`gen-${e}-${n}-${String(c).padStart(2,"0")}`,name:`Generated ${e} #${n}.${c}`,tier:e,...y},b=Zt(v);if(b.status==="exhausted"){h.unsolvable+=1;continue}if(b.status==="already-won"){h.alreadyWon+=1;continue}if(b.status!=="found"){h.truncated+=1;continue}const P=rs(v,b.solution);if(is(P,Ir)!==e){h.offTier+=1;continue}if(b.solution.length<os){h.tooEasy+=1;continue}g={puzzle:v,par:b.solution.length,solution:b.solution,metrics:P,attempts:f}}if(g===null){p=!1;break}a.push(g)}return{puzzles:a,complete:p,attempts:f,rejections:h}}const Lr=5,Ke=Me.length*Lr;function us(s){if(!(s<0||s>=Ke))return Me[Math.floor(s/Lr)]}function cs(s){return ts("moon-drift-journey:"+s)}function nr(s){const n=us(s);if(n===void 0)return;const r=Rr({seed:cs(s),tier:n,count:1}).puzzles[0];if(r===void 0)return;const i=String(s+1).padStart(2,"0");return{...r,puzzle:{...r.puzzle,id:`journey-${i}`,name:`Journey ${i} — ${n}`}}}function hs(s){return s&&s.__esModule&&Object.prototype.hasOwnProperty.call(s,"default")?s.default:s}var Be={exports:{}},L={},Ue={exports:{}},ae={},or;function Mr(){if(or)return ae;or=1;function s(){var t={};return t["align-content"]=!1,t["align-items"]=!1,t["align-self"]=!1,t["alignment-adjust"]=!1,t["alignment-baseline"]=!1,t.all=!1,t["anchor-point"]=!1,t.animation=!1,t["animation-delay"]=!1,t["animation-direction"]=!1,t["animation-duration"]=!1,t["animation-fill-mode"]=!1,t["animation-iteration-count"]=!1,t["animation-name"]=!1,t["animation-play-state"]=!1,t["animation-timing-function"]=!1,t.azimuth=!1,t["backface-visibility"]=!1,t.background=!0,t["background-attachment"]=!0,t["background-clip"]=!0,t["background-color"]=!0,t["background-image"]=!0,t["background-origin"]=!0,t["background-position"]=!0,t["background-repeat"]=!0,t["background-size"]=!0,t["baseline-shift"]=!1,t.binding=!1,t.bleed=!1,t["bookmark-label"]=!1,t["bookmark-level"]=!1,t["bookmark-state"]=!1,t.border=!0,t["border-bottom"]=!0,t["border-bottom-color"]=!0,t["border-bottom-left-radius"]=!0,t["border-bottom-right-radius"]=!0,t["border-bottom-style"]=!0,t["border-bottom-width"]=!0,t["border-collapse"]=!0,t["border-color"]=!0,t["border-image"]=!0,t["border-image-outset"]=!0,t["border-image-repeat"]=!0,t["border-image-slice"]=!0,t["border-image-source"]=!0,t["border-image-width"]=!0,t["border-left"]=!0,t["border-left-color"]=!0,t["border-left-style"]=!0,t["border-left-width"]=!0,t["border-radius"]=!0,t["border-right"]=!0,t["border-right-color"]=!0,t["border-right-style"]=!0,t["border-right-width"]=!0,t["border-spacing"]=!0,t["border-style"]=!0,t["border-top"]=!0,t["border-top-color"]=!0,t["border-top-left-radius"]=!0,t["border-top-right-radius"]=!0,t["border-top-style"]=!0,t["border-top-width"]=!0,t["border-width"]=!0,t.bottom=!1,t["box-decoration-break"]=!0,t["box-shadow"]=!0,t["box-sizing"]=!0,t["box-snap"]=!0,t["box-suppress"]=!0,t["break-after"]=!0,t["break-before"]=!0,t["break-inside"]=!0,t["caption-side"]=!1,t.chains=!1,t.clear=!0,t.clip=!1,t["clip-path"]=!1,t["clip-rule"]=!1,t.color=!0,t["color-interpolation-filters"]=!0,t["column-count"]=!1,t["column-fill"]=!1,t["column-gap"]=!1,t["column-rule"]=!1,t["column-rule-color"]=!1,t["column-rule-style"]=!1,t["column-rule-width"]=!1,t["column-span"]=!1,t["column-width"]=!1,t.columns=!1,t.contain=!1,t.content=!1,t["counter-increment"]=!1,t["counter-reset"]=!1,t["counter-set"]=!1,t.crop=!1,t.cue=!1,t["cue-after"]=!1,t["cue-before"]=!1,t.cursor=!1,t.direction=!1,t.display=!0,t["display-inside"]=!0,t["display-list"]=!0,t["display-outside"]=!0,t["dominant-baseline"]=!1,t.elevation=!1,t["empty-cells"]=!1,t.filter=!1,t.flex=!1,t["flex-basis"]=!1,t["flex-direction"]=!1,t["flex-flow"]=!1,t["flex-grow"]=!1,t["flex-shrink"]=!1,t["flex-wrap"]=!1,t.float=!1,t["float-offset"]=!1,t["flood-color"]=!1,t["flood-opacity"]=!1,t["flow-from"]=!1,t["flow-into"]=!1,t.font=!0,t["font-family"]=!0,t["font-feature-settings"]=!0,t["font-kerning"]=!0,t["font-language-override"]=!0,t["font-size"]=!0,t["font-size-adjust"]=!0,t["font-stretch"]=!0,t["font-style"]=!0,t["font-synthesis"]=!0,t["font-variant"]=!0,t["font-variant-alternates"]=!0,t["font-variant-caps"]=!0,t["font-variant-east-asian"]=!0,t["font-variant-ligatures"]=!0,t["font-variant-numeric"]=!0,t["font-variant-position"]=!0,t["font-weight"]=!0,t.grid=!1,t["grid-area"]=!1,t["grid-auto-columns"]=!1,t["grid-auto-flow"]=!1,t["grid-auto-rows"]=!1,t["grid-column"]=!1,t["grid-column-end"]=!1,t["grid-column-start"]=!1,t["grid-row"]=!1,t["grid-row-end"]=!1,t["grid-row-start"]=!1,t["grid-template"]=!1,t["grid-template-areas"]=!1,t["grid-template-columns"]=!1,t["grid-template-rows"]=!1,t["hanging-punctuation"]=!1,t.height=!0,t.hyphens=!1,t.icon=!1,t["image-orientation"]=!1,t["image-resolution"]=!1,t["ime-mode"]=!1,t["initial-letters"]=!1,t["inline-box-align"]=!1,t["justify-content"]=!1,t["justify-items"]=!1,t["justify-self"]=!1,t.left=!1,t["letter-spacing"]=!0,t["lighting-color"]=!0,t["line-box-contain"]=!1,t["line-break"]=!1,t["line-grid"]=!1,t["line-height"]=!1,t["line-snap"]=!1,t["line-stacking"]=!1,t["line-stacking-ruby"]=!1,t["line-stacking-shift"]=!1,t["line-stacking-strategy"]=!1,t["list-style"]=!0,t["list-style-image"]=!0,t["list-style-position"]=!0,t["list-style-type"]=!0,t.margin=!0,t["margin-bottom"]=!0,t["margin-left"]=!0,t["margin-right"]=!0,t["margin-top"]=!0,t["marker-offset"]=!1,t["marker-side"]=!1,t.marks=!1,t.mask=!1,t["mask-box"]=!1,t["mask-box-outset"]=!1,t["mask-box-repeat"]=!1,t["mask-box-slice"]=!1,t["mask-box-source"]=!1,t["mask-box-width"]=!1,t["mask-clip"]=!1,t["mask-image"]=!1,t["mask-origin"]=!1,t["mask-position"]=!1,t["mask-repeat"]=!1,t["mask-size"]=!1,t["mask-source-type"]=!1,t["mask-type"]=!1,t["max-height"]=!0,t["max-lines"]=!1,t["max-width"]=!0,t["min-height"]=!0,t["min-width"]=!0,t["move-to"]=!1,t["nav-down"]=!1,t["nav-index"]=!1,t["nav-left"]=!1,t["nav-right"]=!1,t["nav-up"]=!1,t["object-fit"]=!1,t["object-position"]=!1,t.opacity=!1,t.order=!1,t.orphans=!1,t.outline=!1,t["outline-color"]=!1,t["outline-offset"]=!1,t["outline-style"]=!1,t["outline-width"]=!1,t.overflow=!1,t["overflow-wrap"]=!1,t["overflow-x"]=!1,t["overflow-y"]=!1,t.padding=!0,t["padding-bottom"]=!0,t["padding-left"]=!0,t["padding-right"]=!0,t["padding-top"]=!0,t.page=!1,t["page-break-after"]=!1,t["page-break-before"]=!1,t["page-break-inside"]=!1,t["page-policy"]=!1,t.pause=!1,t["pause-after"]=!1,t["pause-before"]=!1,t.perspective=!1,t["perspective-origin"]=!1,t.pitch=!1,t["pitch-range"]=!1,t["play-during"]=!1,t.position=!1,t["presentation-level"]=!1,t.quotes=!1,t["region-fragment"]=!1,t.resize=!1,t.rest=!1,t["rest-after"]=!1,t["rest-before"]=!1,t.richness=!1,t.right=!1,t.rotation=!1,t["rotation-point"]=!1,t["ruby-align"]=!1,t["ruby-merge"]=!1,t["ruby-position"]=!1,t["shape-image-threshold"]=!1,t["shape-outside"]=!1,t["shape-margin"]=!1,t.size=!1,t.speak=!1,t["speak-as"]=!1,t["speak-header"]=!1,t["speak-numeral"]=!1,t["speak-punctuation"]=!1,t["speech-rate"]=!1,t.stress=!1,t["string-set"]=!1,t["tab-size"]=!1,t["table-layout"]=!1,t["text-align"]=!0,t["text-align-last"]=!0,t["text-combine-upright"]=!0,t["text-decoration"]=!0,t["text-decoration-color"]=!0,t["text-decoration-line"]=!0,t["text-decoration-skip"]=!0,t["text-decoration-style"]=!0,t["text-emphasis"]=!0,t["text-emphasis-color"]=!0,t["text-emphasis-position"]=!0,t["text-emphasis-style"]=!0,t["text-height"]=!0,t["text-indent"]=!0,t["text-justify"]=!0,t["text-orientation"]=!0,t["text-overflow"]=!0,t["text-shadow"]=!0,t["text-space-collapse"]=!0,t["text-transform"]=!0,t["text-underline-position"]=!0,t["text-wrap"]=!0,t.top=!1,t.transform=!1,t["transform-origin"]=!1,t["transform-style"]=!1,t.transition=!1,t["transition-delay"]=!1,t["transition-duration"]=!1,t["transition-property"]=!1,t["transition-timing-function"]=!1,t["unicode-bidi"]=!1,t["vertical-align"]=!1,t.visibility=!1,t["voice-balance"]=!1,t["voice-duration"]=!1,t["voice-family"]=!1,t["voice-pitch"]=!1,t["voice-range"]=!1,t["voice-rate"]=!1,t["voice-stress"]=!1,t["voice-volume"]=!1,t.volume=!1,t["white-space"]=!1,t.widows=!1,t.width=!0,t["will-change"]=!1,t["word-break"]=!0,t["word-spacing"]=!0,t["word-wrap"]=!0,t["wrap-flow"]=!1,t["wrap-through"]=!1,t["writing-mode"]=!1,t["z-index"]=!1,t}function n(t,o,a){}function e(t,o,a){}var r=/javascript\s*\:/img;function i(t,o){return r.test(o)?"":o}return ae.whiteList=s(),ae.getDefaultWhiteList=s,ae.onAttr=n,ae.onIgnoreAttr=e,ae.safeAttrValue=i,ae}var mt,ar;function $r(){return ar||(ar=1,mt={indexOf:function(s,n){var e,r;if(Array.prototype.indexOf)return s.indexOf(n);for(e=0,r=s.length;e<r;e++)if(s[e]===n)return e;return-1},forEach:function(s,n,e){var r,i;if(Array.prototype.forEach)return s.forEach(n,e);for(r=0,i=s.length;r<i;r++)n.call(e,s[r],r,s)},trim:function(s){return String.prototype.trim?s.trim():s.replace(/(^\s*)|(\s*$)/g,"")},trimRight:function(s){return String.prototype.trimRight?s.trimRight():s.replace(/(\s*$)/g,"")}}),mt}var vt,lr;function ds(){if(lr)return vt;lr=1;var s=$r();function n(e,r){e=s.trimRight(e),e[e.length-1]!==";"&&(e+=";");var i=e.length,t=!1,o=0,a=0,h="";function f(){if(!t){var g=s.trim(e.slice(o,a)),u=g.indexOf(":");if(u!==-1){var y=s.trim(g.slice(0,u)),v=s.trim(g.slice(u+1));if(y){var b=r(o,h.length,y,v,g);b&&(h+=b+"; ")}}}o=a+1}for(;a<i;a++){var p=e[a];if(p==="/"&&e[a+1]==="*"){var c=e.indexOf("*/",a+2);if(c===-1)break;a=c+1,o=a+1,t=!1}else p==="("?t=!0:p===")"?t=!1:p===";"?t||f():p===`
`&&f()}return s.trim(h)}return vt=n,vt}var yt,ur;function fs(){if(ur)return yt;ur=1;var s=Mr(),n=ds();$r();function e(t){return t==null}function r(t){var o={};for(var a in t)o[a]=t[a];return o}function i(t){t=r(t||{}),t.whiteList=t.whiteList||s.whiteList,t.onAttr=t.onAttr||s.onAttr,t.onIgnoreAttr=t.onIgnoreAttr||s.onIgnoreAttr,t.safeAttrValue=t.safeAttrValue||s.safeAttrValue,this.options=t}return i.prototype.process=function(t){if(t=t||"",t=t.toString(),!t)return"";var o=this,a=o.options,h=a.whiteList,f=a.onAttr,p=a.onIgnoreAttr,c=a.safeAttrValue,g=n(t,function(u,y,v,b,P){var A=h[v],S=!1;if(A===!0?S=A:typeof A=="function"?S=A(b):A instanceof RegExp&&(S=A.test(b)),S!==!0&&(S=!1),b=c(v,b),!!b){var H={position:y,sourcePosition:u,source:P,isWhite:S};if(S){var I=f(v,b,H);return e(I)?v+":"+b:I}else{var I=p(v,b,H);if(!e(I))return I}}});return g},yt=i,yt}var cr;function It(){return cr||(cr=1,(function(s,n){var e=Mr(),r=fs();function i(o,a){var h=new r(a);return h.process(o)}n=s.exports=i,n.FilterCSS=r;for(var t in e)n[t]=e[t];typeof window<"u"&&(window.filterCSS=s.exports)})(Ue,Ue.exports)),Ue.exports}var bt,hr;function Jt(){return hr||(hr=1,bt={indexOf:function(s,n){var e,r;if(Array.prototype.indexOf)return s.indexOf(n);for(e=0,r=s.length;e<r;e++)if(s[e]===n)return e;return-1},forEach:function(s,n,e){var r,i;if(Array.prototype.forEach)return s.forEach(n,e);for(r=0,i=s.length;r<i;r++)n.call(e,s[r],r,s)},trim:function(s){return String.prototype.trim?s.trim():s.replace(/(^\s*)|(\s*$)/g,"")},spaceIndex:function(s){var n=/\s|\n|\t/,e=n.exec(s);return e?e.index:-1}}),bt}var dr;function zr(){if(dr)return L;dr=1;var s=It().FilterCSS,n=It().getDefaultWhiteList,e=Jt();function r(){return{a:["target","href","title"],abbr:["title"],address:[],area:["shape","coords","href","alt"],article:[],aside:[],audio:["autoplay","controls","crossorigin","loop","muted","preload","src"],b:[],bdi:["dir"],bdo:["dir"],big:[],blockquote:["cite"],br:[],caption:[],center:[],cite:[],code:[],col:["align","valign","span","width"],colgroup:["align","valign","span","width"],dd:[],del:["datetime"],details:["open"],div:[],dl:[],dt:[],em:[],figcaption:[],figure:[],font:["color","size","face"],footer:[],h1:[],h2:[],h3:[],h4:[],h5:[],h6:[],header:[],hr:[],i:[],img:["src","alt","title","width","height","loading"],ins:["datetime"],kbd:[],li:[],mark:[],nav:[],ol:[],p:[],pre:[],s:[],section:[],small:[],span:[],sub:[],summary:[],sup:[],strong:[],strike:[],table:["width","border","align","valign"],tbody:["align","valign"],td:["width","rowspan","colspan","align","valign"],tfoot:["align","valign"],th:["width","rowspan","colspan","align","valign"],thead:["align","valign"],tr:["rowspan","align","valign"],tt:[],u:[],ul:[],video:["autoplay","controls","crossorigin","loop","muted","playsinline","poster","preload","src","height","width"]}}var i=new s;function t(x,E,w){}function o(x,E,w){}function a(x,E,w){}function h(x,E,w){}function f(x){return x.replace(c,"&lt;").replace(g,"&gt;")}function p(x,E,w,R){if(w=fe(w),E==="href"||E==="src"){if(w=e.trim(w),w==="#")return"#";if(!(w.substr(0,7)==="http://"||w.substr(0,8)==="https://"||w.substr(0,7)==="mailto:"||w.substr(0,4)==="tel:"||w.substr(0,11)==="data:image/"||w.substr(0,6)==="ftp://"||w.substr(0,2)==="./"||w.substr(0,3)==="../"||w[0]==="#"||w[0]==="/"))return""}else if(E==="action"||E==="formaction"){if(w=e.trim(w),!/^https?:\/\//i.test(w)&&/^[^/?#]*:/.test(w))return""}else if(E==="background"){if(A.lastIndex=0,A.test(w))return""}else if(E==="style"){if(S.lastIndex=0,S.test(w)||(H.lastIndex=0,H.test(w)&&(A.lastIndex=0,A.test(w))))return"";R!==!1&&(R=R||i,w=R.process(w))}return w=Fe(w),w}var c=/</g,g=/>/g,u=/"/g,y=/&quot;/g,v=/&#([a-zA-Z0-9]*);?/gim,b=/&colon;?/gim,P=/&newline;?/gim,A=/((j\s*a\s*v\s*a|v\s*b|l\s*i\s*v\s*e)\s*s\s*c\s*r\s*i\s*p\s*t\s*|m\s*o\s*c\s*h\s*a):/gi,S=/e\s*x\s*p\s*r\s*e\s*s\s*s\s*i\s*o\s*n\s*\(.*/gi,H=/u\s*r\s*l\s*\(.*/gi;function I(x){return x.replace(u,"&quot;")}function M(x){return x.replace(y,'"')}function N(x){return x.replace(v,function(w,R){return R[0]==="x"||R[0]==="X"?String.fromCharCode(parseInt(R.substr(1),16)):String.fromCharCode(parseInt(R,10))})}function U(x){return x.replace(b,":").replace(P," ")}function X(x){for(var E="",w=0,R=x.length;w<R;w++)E+=x.charCodeAt(w)<32?" ":x.charAt(w);return e.trim(E)}function fe(x){return x=M(x),x=N(x),x=U(x),x=X(x),x}function Fe(x){return x=I(x),x=f(x),x}function dt(){return""}function V(x,E){typeof E!="function"&&(E=function(){});var w=!Array.isArray(x);function R(q){return w?!0:e.indexOf(x,q)!==-1}var Q=[],W=!1;return{onIgnoreTag:function(q,Z,j){if(R(q))if(j.isClosing){var Ce="[/removed]",ui=j.position+Ce.length;return Q.push([W!==!1?W:j.position,ui]),W=!1,Ce}else return W||(W=j.position),"[removed]";else return E(q,Z,j)},remove:function(q){var Z="",j=0;return e.forEach(Q,function(Ce){Z+=q.slice(j,Ce[0]),j=Ce[1]}),Z+=q.slice(j),Z}}}function G(x){for(var E="",w=0;w<x.length;){var R=x.indexOf("<!--",w);if(R===-1){E+=x.slice(w);break}E+=x.slice(w,R);var Q=x.indexOf("-->",R);if(Q===-1)break;w=Q+3}return E}function ft(x){var E=x.split("");return E=E.filter(function(w){var R=w.charCodeAt(0);return R===127?!1:R<=31?R===10||R===13:!0}),E.join("")}return L.whiteList=r(),L.getDefaultWhiteList=r,L.onTag=t,L.onIgnoreTag=o,L.onTagAttr=a,L.onIgnoreTagAttr=h,L.safeAttrValue=p,L.escapeHtml=f,L.escapeQuote=I,L.unescapeQuote=M,L.escapeHtmlEntities=N,L.escapeDangerHtml5Entities=U,L.clearNonPrintableCharacter=X,L.friendlyAttrValue=fe,L.escapeAttrValue=Fe,L.onIgnoreTagStripAll=dt,L.StripTagBody=V,L.stripCommentTag=G,L.stripBlankChar=ft,L.attributeWrapSign='"',L.cssFilter=i,L.getDefaultCSSWhiteList=n,L}var Ve={},fr;function Or(){if(fr)return Ve;fr=1;var s=Jt();function n(c){var g=s.spaceIndex(c),u;return g===-1?u=c.slice(1,-1):u=c.slice(1,g+1),u=s.trim(u).toLowerCase(),u.slice(0,1)==="/"&&(u=u.slice(1)),u.slice(-1)==="/"&&(u=u.slice(0,-1)),u}function e(c){return c.slice(0,2)==="</"}function r(c,g,u){var y="",v=0,b=!1,P=!1,A=0,S=c.length,H="",I="";e:for(A=0;A<S;A++){var M=c.charAt(A);if(b===!1){if(M==="<"){b=A;continue}}else if(P===!1){if(M==="<"){y+=u(c.slice(v,A)),b=A,v=A;continue}if(M===">"||A===S-1){y+=u(c.slice(v,b)),I=c.slice(b,A+1),H=n(I),y+=g(b,y.length,H,I,e(I)),v=A+1,b=!1;continue}if(M==='"'||M==="'")for(var N=1,U=c.charAt(A-N);U.trim()===""||U==="=";){if(U==="="){P=M;continue e}U=c.charAt(A-++N)}}else if(M===P){P=!1;continue}}return v<S&&(y+=u(c.substr(v))),y}var i=/[^a-zA-Z0-9\\_:.-]/gim;function t(c,g){var u=0,y=0,v=[],b=!1,P=c.length;function A(N,U){if(N=s.trim(N),N=N.replace(i,"").toLowerCase(),!(N.length<1)){var X=g(N,U||"");X&&v.push(X)}}for(var S=0;S<P;S++){var H=c.charAt(S),I,M;if(b===!1&&H==="="){b=c.slice(u,S),u=S+1,y=c.charAt(u)==='"'||c.charAt(u)==="'"?u:a(c,S+1);continue}if(b!==!1&&S===y){if(M=c.indexOf(H,S+1),M===-1)break;I=s.trim(c.slice(y+1,M)),A(b,I),b=!1,S=M,u=S+1;continue}if(/\s|\n|\t/.test(H))if(c=c.replace(/\s|\n|\t/g," "),b===!1)if(M=o(c,S),M===-1){I=s.trim(c.slice(u,S)),A(I),b=!1,u=S+1;continue}else{S=M-1;continue}else if(M=h(c,S-1),M===-1){I=s.trim(c.slice(u,S)),I=p(I),A(b,I),b=!1,u=S+1;continue}else continue}return u<c.length&&(b===!1?A(c.slice(u)):A(b,p(s.trim(c.slice(u))))),s.trim(v.join(" "))}function o(c,g){for(;g<c.length;g++){var u=c[g];if(u!==" ")return u==="="?g:-1}}function a(c,g){for(;g<c.length;g++){var u=c[g];if(u!==" ")return u==="'"||u==='"'?g:-1}}function h(c,g){for(;g>0;g--){var u=c[g];if(u!==" ")return u==="="?g:-1}}function f(c){return c[0]==='"'&&c[c.length-1]==='"'||c[0]==="'"&&c[c.length-1]==="'"}function p(c){return f(c)?c.substr(1,c.length-2):c}return Ve.parseTag=r,Ve.parseAttr=t,Ve}var wt,pr;function ps(){if(pr)return wt;pr=1;var s=It().FilterCSS,n=zr(),e=Or(),r=e.parseTag,i=e.parseAttr,t=Jt();function o(u){return u==null}function a(u){var y=t.spaceIndex(u);if(y===-1)return{html:"",closing:u[u.length-2]==="/"};u=t.trim(u.slice(y+1,-1));var v=u[u.length-1]==="/";return v&&(u=t.trim(u.slice(0,-1))),{html:u,closing:v}}function h(u){var y={};for(var v in u)Object.prototype.hasOwnProperty.call(u,v)&&(y[v]=u[v]);return y}function f(u){var y={};for(var v in u)Object.prototype.hasOwnProperty.call(u,v)&&(Array.isArray(u[v])?y[v.toLowerCase()]=u[v].map(function(b){return b.toLowerCase()}):y[v.toLowerCase()]=u[v]);return y}function p(u,y,v){return Object.prototype.hasOwnProperty.call(u,y)&&typeof u[y]=="function"?u[y]:v}function c(u,y){if(Object.prototype.hasOwnProperty.call(u,y)&&!(u[y]===void 0||u[y]===null))return u[y]}function g(u){u=h(u||{}),Object.prototype.hasOwnProperty.call(u,"stripIgnoreTag")&&u.stripIgnoreTag&&(Object.prototype.hasOwnProperty.call(u,"onIgnoreTag")&&u.onIgnoreTag&&console.error('Notes: cannot use these two options "stripIgnoreTag" and "onIgnoreTag" at the same time'),u.onIgnoreTag=n.onIgnoreTagStripAll);var y=c(u,"whiteList");y===void 0&&(y=c(u,"allowList")),y===void 0?u.whiteList=n.whiteList:u.whiteList=f(y),this.attributeWrapSign=Object.prototype.hasOwnProperty.call(u,"singleQuotedAttributeValue")&&u.singleQuotedAttributeValue===!0?"'":n.attributeWrapSign,u.onTag=p(u,"onTag",n.onTag),u.onTagAttr=p(u,"onTagAttr",n.onTagAttr),u.onIgnoreTag=p(u,"onIgnoreTag",n.onIgnoreTag),u.onIgnoreTagAttr=p(u,"onIgnoreTagAttr",n.onIgnoreTagAttr),u.safeAttrValue=p(u,"safeAttrValue",n.safeAttrValue),u.escapeHtml=p(u,"escapeHtml",n.escapeHtml),this.options=u,Object.prototype.hasOwnProperty.call(u,"css")&&u.css===!1?this.cssFilter=!1:(u.css=Object.prototype.hasOwnProperty.call(u,"css")?u.css:{},this.cssFilter=new s(u.css))}return g.prototype.process=function(u){if(u=u||"",u=u.toString(),!u)return"";var y=this,v=y.options,b=v.whiteList,P=v.onTag,A=v.onIgnoreTag,S=v.onTagAttr,H=v.onIgnoreTagAttr,I=v.safeAttrValue,M=v.escapeHtml,N=y.attributeWrapSign,U=y.cssFilter;v.stripBlankChar&&(u=n.stripBlankChar(u)),v.allowCommentTag||(u=n.stripCommentTag(u));var X=!1;v.stripIgnoreTagBody&&(X=n.StripTagBody(v.stripIgnoreTagBody,A),A=X.onIgnoreTag);var fe=r(u,function(Fe,dt,V,G,ft){var x={sourcePosition:Fe,position:dt,isClosing:ft,isWhite:Object.prototype.hasOwnProperty.call(b,V)},E=P(V,G,x);if(!o(E))return E;if(x.isWhite){if(x.isClosing)return"</"+V+">";var w=a(G),R=b[V],Q=i(w.html,function(W,q){var Z=t.indexOf(R,W)!==-1,j=S(V,W,q,Z);return o(j)?Z?(q=I(V,W,q,U),q?W+"="+N+q+N:W):(j=H(V,W,q,Z),o(j)?void 0:j):j});return G="<"+V,Q&&(G+=" "+Q),w.closing&&(G+=" /"),G+=">",G}else return E=A(V,G,x),o(E)?M(G):E},M);return X&&(fe=X.remove(fe)),fe},wt=g,wt}var gr;function gs(){return gr||(gr=1,(function(s,n){var e=zr(),r=Or(),i=ps();function t(h,f){var p=new i(f);return p.process(h)}function o(h,f){var p=[],c={};if(f)for(var g in f)Object.prototype.hasOwnProperty.call(f,g)&&(c[g]=f[g]);var u=c.onIgnoreTag,y=c.onIgnoreTagAttr;c.onIgnoreTag=function(b,P,A){if(p.push({type:"tag",tag:b,html:P,isClosing:!!(A&&A.isClosing)}),u)return u(b,P,A)},c.onIgnoreTagAttr=function(b,P,A,S){if(p.push({type:"attr",tag:b,attr:P,value:A}),y)return y(b,P,A,S)};var v=t(h,c);return{html:v,removed:p}}n=s.exports=t,n.filterXSS=t,n.filterXSSWithResult=o,n.FilterXSS=i,(function(){for(var h in e)Object.prototype.hasOwnProperty.call(e,h)&&(n[h]=e[h]);for(var f in r)Object.prototype.hasOwnProperty.call(r,f)&&(n[f]=r[f])})(),typeof window<"u"&&(window.filterXSS=s.exports);function a(){return typeof self<"u"&&typeof DedicatedWorkerGlobalScope<"u"&&self instanceof DedicatedWorkerGlobalScope}a()&&(self.filterXSS=s.exports)})(Be,Be.exports)),Be.exports}var ms=gs();const xt=hs(ms);function Yt(s,n,e=""){let r=new WeakMap;return new Proxy(s,{get(i,t){let o=Reflect.get(i,t);if(typeof o!="object"||!o)return o;let a=r.get(o);if(a)return a;let h=Yt(o,n,e?`${e}.${t}`:t);return r.set(o,h),h},set(i,t,o){let a=Reflect.get(i,t);return a!==o&&(Reflect.set(i,t,o),n(e?`${e}.${t}`:t,a,o)),!0}})}function Nr(s){let n=Array.isArray(s)?[]:{};for(let[e,r]of Object.entries(s))n[e]=typeof r=="object"&&r?Nr(r):r;return n}var Rt=typeof window<"u"&&window.document!==void 0,kt=class extends Error{},Y,le,te,ht,Oe,Ne,re,Te,jr,Dr,vs=(Y=class{constructor(n,e,r){C(this,Te);C(this,te,[]);C(this,ht,Symbol("objectId"));C(this,Oe);C(this,Ne);C(this,re);let i=typeof e=="boolean"&&e;if(r=typeof e=="boolean"?r:e,!n)throw new kt("name cannot be empty");if(m(Y,le).has(n))throw new kt(`WrecState with name "${n}" already exists`);if(D(this,Oe,n),D(this,Ne,i),D(this,re,Yt({},d(this,Te,Dr).bind(this))),i&&Rt){let t=sessionStorage.getItem("wrec-state-"+n),o=t?JSON.parse(t):void 0;o&&(r=o)}if(r)for(let[t,o]of Object.entries(r))this.addProperty(t,o);m(Y,le).set(n,this)}static get(n){return m(this,le).get(n)}subscribe(n,e=[]){if(m(this,te).some(i=>i.callback===n))throw new kt("WrecState subscribe was passed a callback that was already added");let r={callback:n,statePaths:e};return m(this,te).push(r),()=>{D(this,te,m(this,te).filter(i=>i!==r))}}addProperty(n,e){Object.defineProperty(this,n,{enumerable:!0,get(){return m(this,re)[n]},set(r){m(this,re)[n]=r}}),m(this,re)[n]=e}get id(){return m(this,ht)}log(){console.log("WrecState:",m(this,Oe));for(let[n,e]of Object.entries(m(this,re)))console.log(`  ${n} = ${JSON.stringify(e)}`)}},le=new WeakMap,te=new WeakMap,ht=new WeakMap,Oe=new WeakMap,Ne=new WeakMap,re=new WeakMap,Te=new WeakSet,jr=function(n,e){return e.some(r=>n===r||n.startsWith(r+".")||r.startsWith(n+"."))},Dr=function(n,e,r){let i={state:this,statePath:n,oldValue:e,newValue:r};for(let{callback:t,statePaths:o}of m(this,te))(o.length===0||d(this,Te,jr).call(this,n,o))&&t(i)},C(Y,le,new Map),Rt&&window.addEventListener("beforeunload",()=>{for(let[n,e]of m(Y,le).entries())if(m(e,Ne)){let r=Nr(e);sessionStorage.setItem("wrec-state-"+n,JSON.stringify(r))}}),Y);Rt&&(window.WrecState=vs);function At(s,n){let e=_r(n),r=s;for(let i of e){if(!Lt(r))return;r=r[i]}return r}function Lt(s){return typeof s=="object"&&!!s}function _r(s){if(s=s.trim(),!s)throw Error("path cannot be empty");let n=s.split(".");if(n.some(e=>e.length===0))throw Error(`path "${s}" contains an empty segment`);return n}function mr(s,n,e){let r=_r(n),i=r.length-1,t=s;r.forEach((o,a)=>{if(!Lt(t)){let p=r.slice(0,a).join(".");throw Error(`cannot set path "${n}": "${p}" is not object-like`)}let h=t;if(a===i){h[o]=e;return}let f=h[o];if(f===void 0){let p=r.slice(0,a+1).join(".");throw Error(`cannot set path "${n}": missing "${p}"`)}if(!Lt(f)){let p=r.slice(0,a+1).join(".");throw Error(`cannot set path "${n}": "${p}" is not object-like`)}t=f})}var Ee="[a-zA-Z_$][a-zA-Z_$0-9]*",vr=RegExp(`this\\.(${Ee})\\s*\\(`,"g"),ys=/<!--\s*(.*?)\s*-->/,St=RegExp(`^this\\.${Ee}$`),Ge=RegExp(`this\\.${Ee}(\\.${Ee})*`,"g"),Hr=RegExp(`this\\.${Ee}(\\.${Ee})*`);function bs(s,n,e={}){return Function("context",`const {${Object.keys(e).join(",")}} = context; return ${s};`).call(n,e)}function pe(s){return s.substring(5).split(".")[0]}function ws(s){return s.replaceAll("this..","this.")}var xs="__WREC",ks="__",As="[A-Za-z_$][A-Za-z0-9_$]*",Ss=new Set(["checked","colspan","disabled","for","id","max","min","name","rowspan","scope","selected","type","value"]);function Es(s,n){return`${xs}${s}_${n}${ks}`}function Ts(s){return s.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;")}function Cs(s){let n=s.trim();return n?RegExp(`^${As}$`).test(n)?!0:n.startsWith("this."):!1}function Ps(s){let n={allowCommentTag:!0,onTagAttr(t,o,a){if(o==="class"||o==="id"||o==="tabindex"||o==="title"||o.startsWith("aria-")||o.startsWith("data-"))return`${o}="${xt.escapeAttrValue(a)}"`;if(o.startsWith("on"))return Cs(a)?`${o}="${Ts(a)}"`:"";if(t==="a"&&o==="href"&&a.startsWith("javascript"))return""},safeAttrValue(t,o,a){return o==="class"||Ss.has(o)||t==="a"&&o==="href"||t==="img"&&o==="src"?a:""},stripIgnoreTagBody:["script","style","iframe"],whiteList:{...xt.getDefaultWhiteList(),button:["type"],input:["checked","disabled","max","min","name","type","value"],label:["for"],option:["selected","value"],th:["colspan","rowspan","scope"]}},e=[],r=Date.now()+Math.floor(Math.random()*1e6);s=s.replace(/<!--[\s\S]*?-->/g,t=>{let o=Es(r,e.length);return e.push({comment:t,token:o}),o});let i=xt(s,n);return e.forEach(({comment:t,token:o})=>{i=i.replaceAll(o,t)}),i}var Et=()=>new Map,Is=new Set(["class","disabled","hidden","id","tabindex","title"]),yr=globalThis.HTMLElement??class{},Mt=globalThis.customElements??{get:s=>{},getName:s=>null,define:()=>{},initialize:s=>{},upgrade:s=>{},whenDefined:()=>Promise.reject(Error("customElements is not available in this environment"))},K=class extends Error{},Rs=/([a-zA-Z-]+)\s*:\s*([^;}]+)/g,Ls=/<(\w+)(?:\s[^>]*)?>((?:[^<]|<(?!\w))*?)<\/\1>/g;function Ms(s){return s instanceof HTMLButtonElement||s instanceof HTMLFieldSetElement||s instanceof HTMLInputElement||s instanceof HTMLSelectElement||s instanceof HTMLTextAreaElement||s instanceof oe}var br=s=>Array.isArray(s.values)&&s.values.length>0?s.values[0]:$s(s.type),$s=s=>s===String?"":s===Number?0:s===Boolean?!1:s===Array?[]:s===Object?{}:void 0;function ct(s){let n=[],e=s.firstElementChild;for(;e;)n.push(e),e.shadowRoot&&n.push(...ct(e.shadowRoot)),e.firstElementChild&&n.push(...ct(e)),e=e.nextElementSibling;return n}function zs(s,n){let e=s;for(;e;){let r=Object.getOwnPropertyDescriptor(e,n);if(r)return r;e=Object.getPrototypeOf(e)}}function Os(s){return s.substring(4).trim()}function qr(s,n){let e=s[0];return n.forEach((r,i)=>{e+=r+s[i+1]}),e}function wr(s){return s instanceof HTMLInputElement&&s.type==="checkbox"}function Ns(s){return s.startsWith("get ")}function Ze(s){let n=typeof s;return n==="string"||n==="number"||n==="boolean"}function Je(s){return s instanceof HTMLInputElement&&s.type==="radio"}function Pe(s){return s.localName==="textarea"}function Qt(s){let{localName:n}=s;return n==="input"||n==="select"}var xr=s=>`get ${s}`,js=s=>s.replace(/<!--[\s\S]*?-->/g,"");function Wr(s,n,e,r){return s.slice(0,n)+r+s.slice(n+e)}function Xe(s){let n=Number(s);if(isNaN(n))throw new K(`can't convert "${s}" to a number`);return n}function Fr(s,n,e){let[r]=n.split(":");if(r==="checked"&&Je(s)&&typeof e=="string"){let i=s.value===e;i?s.setAttribute(r,r):s.removeAttribute(r),s.checked=i;return}if(Ze(e))if(typeof e=="boolean"){e?s.setAttribute(r,r):s.removeAttribute(r);let i=oe.getPropName(r);s[i]=e}else{let i=s.getAttribute(n),t=String(e);i!==t&&(s.setAttribute(r,t),r==="value"&&Qt(s)&&(s.value=t))}else{let i=oe.getPropName(n);s[i]=e}}function Tt(s,n,e){let[r]=n.split(":");s instanceof CSSStyleRule?s.style.getPropertyValue(r)!==e&&s.style.setProperty(r,e):(Fr(s,r,e),r==="value"&&Qt(s)&&s.value!==e&&(s.value=e))}var Ct=s=>typeof s=="string"?[s]:s;async function Ds(s){let n=new Set;for(let r of ct(s.content)){let{localName:i}=r;i.includes("-")&&n.add(i)}function e(r){return new Promise((i,t)=>{setTimeout(()=>{let o=`custom element <${r}> not defined`;t(Error(o))},1e3)})}return Promise.all([...n].map(async r=>Promise.race([Mt.whenDefined(r),e(r)])))}var ie,ye,T,ue,be,F,we,je,se,ne,xe,ke,ce,De,_e,He,he,l,Br,Ur,Vr,$t,Gr,Ye,Ie,Xr,zt,ee,Kr,Ot,Zr,Nt,$,Jr,Yr,J,Re,Le,jt,Dt,_t,Qe,Qr,ei,et,_,me,ti,ri,z,ve,Ht,qt,ii,Wt,Ft,Bt,si,ni,oi,ai,tt,li,Ut,Vt,Gt,O,oe=(O=class extends yr{constructor(){super();C(this,l);C(this,ie,!1);C(this,ye,new Set);C(this,T,this.constructor);C(this,ue,!1);C(this,be,new Set);C(this,F,new Map);C(this,we,{});C(this,je,!1);C(this,se);C(this,ne,{});C(this,xe,null);C(this,ke,new Map);C(this,ce,new Map);C(this,De,!1);C(this,_e,new WeakMap);C(this,He,new WeakSet);C(this,he,new Map);this.attachShadow({mode:"open"});let e=m(this,T);d(this,l,J).call(this,"attrToPropMap")||(e.attrToPropMap=new Map),d(this,l,J).call(this,"computedGraph")||(e.computedGraph=null),d(this,l,J).call(this,"computedPropsRegistered")||(e.computedPropsRegistered=!1),d(this,l,J).call(this,"properties")||(e.properties={}),d(this,l,J).call(this,"propToAttrMap")||(e.propToAttrMap=new Map),d(this,l,J).call(this,"propToComputedMap")||(e.propToComputedMap=new Map),d(this,l,J).call(this,"propToExprsMap")||(e.propToExprsMap=new Map),d(this,l,J).call(this,"registeredComputedProps")||(e.registeredComputedProps=new Set)}static define(e){if(this.elementName=e,Mt.get(e))throw new K(`custom element ${e} is already defined`);Mt.define(e,this)}attributeChangedCallback(e,r,i){if(m(this,be).has(e))return;e==="disabled"&&d(this,l,Ye).call(this);let t=O.getPropName(e);if(!d(this,l,Le).call(this,t)&&d(this,l,Re).call(this,t)){let o=d(this,l,qt).call(this,t,i),a=d(this,l,$).call(this,t);if(d(this,l,_).call(this,t,o),o!==a&&d(this,l,$).call(this,t)===a){d(this,l,ti).call(this,e,r);return}let h=m(this,we)[t];h&&this.setFormValue(h,String(o))}}batchSet(e){let r=d(this,l,oi).call(this,e);if(r.entries.length===0)return;let[i,t]=r.entries[0];if(r.errors.length){d(this,l,Ie).call(this,i,t,r.errors);return}D(this,ie,!0);let o=m(this,T).propToExprsMap,a=new Set;try{for(let[f,p]of r.entries){d(this,l,_).call(this,f,p);let c=o.get(f)??[];for(let g of c)a.add(g)}let h=d(this,l,Nt).call(this,r.entries.map(([f])=>f));for(let[f,p]of h){d(this,l,et).call(this,f,d(this,l,ee).call(this,p));let c=o.get(f)??[];for(let g of c)a.add(g)}d(this,l,zt).call(this,[...a])}finally{D(this,ie,!1)}for(let[h,f]of r.entries)m(this,T).properties[h]&&d(this,l,Ie).call(this,h,f,[])}static buildHTML(){let e=`<style>
    :host([hidden]) { display: none; }`;this.css&&(e+=this.css),e+=`</style>
`;let r=this.html.trim();if(!r)throw new K("static property html must be set");return r.startsWith("<")||(r=`<span><!--${r}--></span>`),e+r}changed(e,r,i){d(this,l,_).call(this,r,i)}async connectedCallback(){d(this,l,ni).call(this),d(this,l,Vr).call(this),D(this,De,!0),m(this,je)&&d(this,l,Ot).call(this),await d(this,l,Br).call(this),this.hasAttribute("disabled")&&d(this,l,Ye).call(this),d(this,l,Gt).call(this,this.shadowRoot),d(this,l,Dt).call(this,this.shadowRoot),d(this,l,si).call(this),d(this,l,Ur).call(this),this.ready()}disconnectedCallback(){for(let{unsubscribe:e}of m(this,he).values())e();m(this,F).clear(),D(this,ne,{}),m(this,ke).clear(),m(this,ce).clear(),m(this,he).clear()}dispatch(e,r){this.dispatchEvent(new CustomEvent(e,{bubbles:!0,composed:!0,detail:r}))}displayIfSet(e,r="block"){return`display: ${e==null?"none":r}`}formAssociatedCallback(){D(this,je,!0),m(this,De)&&d(this,l,Ot).call(this)}formResetCallback(){let e=m(this,ne);for(let r of Object.keys(e)){let i=e[r];St.test(i)&&(i=d(this,l,ee).call(this,i)),d(this,l,_).call(this,r,i)}}static getAttrName(e){let r=this.propToAttrMap.get(e);return r||(r=e.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),this.propToAttrMap.set(e,r)),r}static getPropName(e){let r=this.attrToPropMap.get(e);return r||(r=e.replace(/-([a-z])/g,(i,t)=>t.toUpperCase()),this.attrToPropMap.set(e,r)),r}static get observedAttributes(){let e=Object.entries(this.properties||{}).filter(([r,i])=>!i.computed).map(([r])=>O.getAttrName(r));return e.includes("disabled")||e.push("disabled"),e}propertyChangedCallback(e,r,i){}ready(){}setAttributeSafe(e,r){this.hasAttribute(e)||this.setAttribute(e,r)}setFormValue(e,r){var i;m(this,se)&&Ze(r)&&(m(this,se).set(e,r),(i=m(this,xe))==null||i.setFormValue(m(this,se)))}static ssr(e={}){throw new K("SSR is not available in the browser build.")}useState(e,r){if(!r){r={};for(let a of Object.keys(e))r[a]=a}d(this,l,li).call(this,e,r);for(let[a,h]of Object.entries(r))if(d(this,l,Re).call(this,h)){let f=At(e,a);f!==void 0&&d(this,l,_).call(this,h,f),m(this,ce).set(h,{state:e,stateProp:a})}let i=m(this,he).get(e),t={...i==null?void 0:i.map,...r};i==null||i.unsubscribe();let o=e.subscribe(({statePath:a,newValue:h})=>{let f=t[a];if(f){d(this,l,_).call(this,f,h);return}let p=Object.keys(t).find(g=>a.startsWith(g+".")||g.startsWith(a+"."));if(!p)return;let c=t[p];d(this,l,_).call(this,c,At(e,p))},Object.keys(t));m(this,he).set(e,{map:t,unsubscribe:o})}validate(e){return[]}},ie=new WeakMap,ye=new WeakMap,T=new WeakMap,ue=new WeakMap,be=new WeakMap,F=new WeakMap,we=new WeakMap,je=new WeakMap,se=new WeakMap,ne=new WeakMap,xe=new WeakMap,ke=new WeakMap,ce=new WeakMap,De=new WeakMap,_e=new WeakMap,He=new WeakMap,he=new WeakMap,l=new WeakSet,Br=async function(){let e=m(this,T),{template:r}=e;r||(r=e.template=document.createElement("template"),r.innerHTML=e.buildHTML()),await Ds(r),this.shadowRoot.replaceChildren(r.content.cloneNode(!0))},Ur=function(){let{properties:e}=m(this,T);for(let[r,{computed:i}]of Object.entries(e))i&&d(this,l,et).call(this,r,d(this,l,ee).call(this,i))},Vr=function(){let{observedAttributes:e,properties:r}=m(this,T);for(let[i,t]of Object.entries(r))t.computed||d(this,l,$t).call(this,i,t,e);for(let[i,t]of Object.entries(r))t.computed&&d(this,l,$t).call(this,i,t,e);d(this,l,Qr).call(this)},$t=function(e,r,i){if(e==="class"||e==="style")throw new K(`"${e}" is a reserved property`);let t=O.getAttrName(e),o=this.hasAttribute(t);r.required&&!o&&d(this,l,z).call(this,this,t,"is a required attribute");let a=r.value;this.hasOwnProperty(e)&&(a=d(this,l,$).call(this,e),d(this,l,Gr).call(this,e));let{type:h}=r,f=h===Boolean?a||o:i.includes(t)&&o?d(this,l,Ht).call(this,e,t):a??br(r),p="#"+e;d(this,l,_).call(this,p,d(this,l,jt).call(this,e,h,f)),Object.defineProperty(this,e,{enumerable:!0,get(){return d(this,l,$).call(this,p)},set(c){r.computed&&!m(this,ye).has(e)&&d(this,l,z).call(this,null,e,"is a computed property and cannot be set directly"),h===Number&&typeof c=="string"&&(c=Xe(c));let g=d(this,l,$).call(this,p);if(c===g)return;d(this,l,Ut).call(this,e,h,c);let u=d(this,l,ai).call(this,r,e,c);if(!u.skipped&&u.errors.length){d(this,l,Ie).call(this,e,c,u.errors);return}c=d(this,l,jt).call(this,e,h,c),d(this,l,_).call(this,p,c);let y=m(this,ce).get(e);y&&mr(y.state,y.stateProp,c),d(this,l,ii).call(this,e,h,c,t,r.reflect),m(this,ie)||(d(this,l,Wt).call(this,e),d(this,l,Qe).call(this,e)),d(this,l,Bt).call(this,e,c);let v=m(this,we)[e];v&&this.setFormValue(v,String(c)),this.propertyChangedCallback(e,g,c),u.skipped||d(this,l,Ie).call(this,e,c,u.errors),r.dispatch&&this.dispatch("change",{tagName:this.localName,property:e,oldValue:g,value:c})}})},Gr=function(e){delete this[e]},Ye=function(){let e=this.hasAttribute("disabled"),r=ct(this.shadowRoot);for(let i of r)Ms(i)&&(i instanceof O?e?i.setAttribute("disabled",""):i.removeAttribute("disabled"):i.disabled=e)},Ie=function(e,r,i){D(this,ue,!0);try{this.dispatch("validation",{instance:this,property:e,value:r,errors:i})}finally{D(this,ue,!1)}},Xr=function(e){var i;let r=e instanceof O;for(let t of e.getAttributeNames()){let o=e.getAttribute(t);if(t==="ref"){d(this,l,ri).call(this,e,o);continue}let a=d(this,l,_t).call(this,e,o);if(a){let h=d(this,l,$).call(this,a);h===void 0&&d(this,l,ve).call(this,e,t,a);let[f,p]=t.split(":"),c=O.getPropName(f);if(f==="checked"){let{type:u}=m(this,T).properties[a];wr(e)&&u!==Boolean&&d(this,l,z).call(this,e,t,`refers to property "${a}" whose type is not Boolean`),Je(e)&&u!==String&&d(this,l,z).call(this,e,t,`refers to property "${a}" whose type is not String`)}let g=d(this,l,Le).call(this,a);r&&d(i=e,l,Le).call(i,c)||(f==="checked"&&Je(e)?e.checked=e.value===h:e[c]=h,r&&Object.hasOwn(m(e,ne),c)&&(m(e,ne)[c]=h)),f==="value"&&(p?(e["on"+p]===void 0&&d(this,l,z).call(this,e,t,"refers to an unsupported event name"),e.setAttribute(f,d(this,l,$).call(this,a))):p="change"),r&&!g&&m(e,ke).set(O.getPropName(f),a)}d(this,l,me).call(this,o,e,t)}},zt=function(e){for(let r of e){let i=d(this,l,ee).call(this,r),t=m(this,F).get(r)??[],o=new Set;for(let a of t){let h=a instanceof HTMLElement||a instanceof CSSStyleRule?a:a.element;if(h instanceof HTMLElement&&!h.isConnected){o.add(a);continue}if(a instanceof HTMLElement)d(this,l,Ft).call(this,a,i);else if(!(a instanceof CSSStyleRule)){let{element:f,attrName:p}=a;f instanceof CSSStyleRule?f.style.setProperty(p,i):Tt(f,p,i)}}if(o.size>0){let a=t.filter(h=>!o.has(h));a.length===0?m(this,F).delete(r):m(this,F).set(r,a)}}},ee=function(e){return bs(e,this,m(this,T).context)},Kr=function(e){var i,t,o;let{localName:r}=e;if(r==="style"){let{sheet:a}=e,h=(a==null?void 0:a.cssRules)??[],f=Array.from(h);for(let p of f)if(p.constructor===CSSStyleRule){let c=Array.from(p.style);for(let g of c)if(g.startsWith("--")){let u=p.style.getPropertyValue(g);d(this,l,me).call(this,u,p,g)}}}else{let a="";if(Pe(e)){d(this,l,me).call(this,e.textContent,e);let h=(i=e.textContent)==null?void 0:i.match(ys);h&&(a=h[1])}else{let h=Array.from(e.childNodes).find(f=>f.nodeType===Node.COMMENT_NODE);h&&(a=((t=h.textContent)==null?void 0:t.trim())??"")}if(a){let h=d(this,l,_t).call(this,e,a);h&&Pe(e)?e.textContent=d(this,l,$).call(this,h):d(this,l,me).call(this,a,e)}else(o=e.textContent)!=null&&o.includes("this..")&&d(this,l,me).call(this,e.textContent,e)}},Ot=function(){let e=this.getAttribute("form-assoc");if(!e){let o=this.getAttribute("name");if(o)if(d(this,l,Re).call(this,"value"))e=`value:${o}`;else return;else return}let r={},i=e.split(",");for(let o of i){let[a,h]=o.split(":");r[a.trim()]=h.trim()}D(this,we,r),D(this,se,new FormData),m(this,xe)??D(this,xe,this.attachInternals()),m(this,xe).setFormValue(m(this,se));for(let[o,a]of Object.entries(r)){let h=d(this,l,$).call(this,o);Ze(h)&&this.setFormValue(a,String(h))}let t=m(this,ne);for(let[o,a]of Object.entries(m(this,T).properties))a.computed||(t[o]=d(this,l,$).call(this,o))},Zr=function(){let e=m(this,T),r=e.computedGraph;if(r)return r;let i=Et(),t=Et(),o={};for(let a of e.registeredComputedProps)i.set(a,[]);for(let[a,h]of e.propToComputedMap)for(let[f,p]of h){if(o[f]=p,!e.registeredComputedProps.has(f)||(i.has(f)||i.set(f,[]),!e.registeredComputedProps.has(a)))continue;i.get(f).push(a);let c=t.get(a);c||(c=[],t.set(a,c)),c.push(f)}return r={computedToDependenciesMap:i,computedToDependentsMap:t,computedToExprMap:o},e.computedGraph=r,r},Nt=function(e){let{computedToDependenciesMap:r,computedToDependentsMap:i,computedToExprMap:t}=d(this,l,Zr).call(this),o=m(this,T).propToComputedMap,a=new Set,h=[...new Set(e)];for(let g=0;g<h.length;g++){let u=h[g],y=o.get(u)||[];for(let[v,b]of y)t[v]=b,a.has(v)||(a.add(v),h.push(v))}let f=[...a].filter(g=>(r.get(g)||[]).filter(u=>a.has(u)).length===0),p=[],c=new Map;for(let g of a){let u=r.get(g)||[],y=0;for(let v of u)a.has(v)&&y++;c.set(g,y)}for(let g=0;g<f.length;g++){let u=f[g];p.push(u);let y=i.get(u)||[];for(let v of y){if(!a.has(v))continue;let b=c.get(v)-1;c.set(v,b),b===0&&f.push(v)}}if(p.length!==a.size)throw new K(`computed properties form a cycle: ${[...a].filter(g=>c.get(g)>0).sort().join(", ")}`);return p.map(g=>[g,t[g]])},$=function(e){return this[e]},Jr=function(e,r,i){let t=d(this,l,$).call(this,"#"+e),o=m(this,ce).get(e);o&&mr(o.state,o.stateProp,t),m(this,ie)||(d(this,l,Wt).call(this,e),d(this,l,Qe).call(this,e)),d(this,l,Bt).call(this,e,t),this.propertyChangedCallback(e,r,i)},Yr=function(e,r,i){if(i.length!==1)return;let[t]=i;if(!St.test(t))return;let o=wr(e),a=Je(e),h=Qt(e)||Pe(e),[f,p]=(r??"").split(":");if(!(h&&f==="value"||o&&f==="checked"||a&&f==="checked"||Pe(e)))return;p?e["on"+p]===void 0&&d(this,l,z).call(this,e,r,"refers to an unsupported event name"):p="change";let c=pe(t);e.addEventListener(p,g=>{let{target:u}=g;if(!u)return;let{type:y}=m(this,T).properties[c],v=u,{value:b}=v;f==="checked"?o?d(this,l,_).call(this,c,v.checked):a&&v.checked&&d(this,l,_).call(this,c,b):d(this,l,_).call(this,c,y===Number?Xe(b):b),d(this,l,Qe).call(this,c)})},J=function(e){return Object.hasOwn(m(this,T),e)},Re=function(e){return!!m(this,T).properties[e]},Le=function(e){var r;return!!((r=m(this,T).properties[e])!=null&&r.computed)},jt=function(e,r,i){if(typeof i!="object"||!i||r!==Array&&r!==Object||m(this,He).has(i))return i;let t=m(this,_e).get(i);if(t)return t;let o=Yt(i,(a,h,f)=>{d(this,l,Jr).call(this,e,h,f)});return m(this,_e).set(i,o),m(this,He).add(o),o},Dt=function(e){let r=Array.from(e.querySelectorAll("*"));for(let i of r)d(this,l,Xr).call(this,i),i.firstElementChild||d(this,l,Kr).call(this,i)},_t=function(e,r){if(!r||!St.test(r))return;let i=pe(r);return d(this,l,$).call(this,i)===void 0&&d(this,l,ve).call(this,e,"",i),i},Qe=function(e){let r=m(this,T).propToExprsMap.get(e)||[];d(this,l,zt).call(this,r)},Qr=function(){let e=m(this,T);if(!e.computedPropsRegistered){e.computedPropsRegistered=!0,e.computedGraph=null;for(let[r,i]of Object.entries(e.properties))i.computed&&d(this,l,ei).call(this,r,i)}},ei=function(e,r){var h,f;let i=m(this,T);i.registeredComputedProps.add(e);let t=i.propToComputedMap;function o(p,c){let g=t.get(p);g||(g=[],t.set(p,g)),g.push([e,c])}let a=r.computed;for(let p of a.matchAll(Ge)){let c=pe(p[0]);d(this,l,$).call(this,c)===void 0&&d(this,l,ve).call(this,null,e,c);let g=xr(c),u=!1;for(let[y,v]of Object.entries(i.properties))(h=Ct(v.usedBy))!=null&&h.includes(g)&&(o(y,a),u=!0);!u&&typeof d(this,l,$).call(this,c)!="function"&&o(c,a)}for(let p of a.matchAll(vr)){let c=p[1];if(typeof d(this,l,$).call(this,c)!="function")throw new K(`property ${e} computed calls non-method ${c}`);for(let[g,u]of Object.entries(i.properties))(f=Ct(u.usedBy))!=null&&f.includes(c)&&o(g,a)}},et=function(e,r){m(this,ye).add(e);try{d(this,l,_).call(this,e,r)}finally{m(this,ye).delete(e)}},_=function(e,r){this[e]=r},me=function(e,r,i=void 0){if(!e)return;let t=d(this,l,tt).call(this,r,i,e);if(!t){let f=ws(e);i?Tt(r,i,f):"textContent"in r&&(r.textContent=f);return}let o=m(this,T);t.forEach(f=>{let p=pe(f);if(typeof d(this,l,$).call(this,p)=="function")return;let c=o.propToExprsMap,g=c.get(p);g||(g=[],c.set(p,g)),g.includes(e)||g.push(e)});for(let[f,p]of m(this,F).entries())for(let c of p){let g=c instanceof HTMLElement||c instanceof CSSStyleRule?c:c.element;g instanceof CSSStyleRule||g.isConnected||m(this,F).set(f,p.filter(u=>u!==c))}let a=m(this,F).get(e);a||(a=[],m(this,F).set(e,a)),a.push(i?{element:r,attrName:i}:r),r instanceof HTMLElement&&d(this,l,Yr).call(this,r,i,t);let h=d(this,l,ee).call(this,e);i?Tt(r,i,h):d(this,l,Ft).call(this,r,h)},ti=function(e,r){m(this,be).add(e);try{r===null?this.removeAttribute(e):this.setAttribute(e,r)}finally{m(this,be).delete(e)}e==="disabled"&&d(this,l,Ye).call(this)},ri=function(e,r){let i=(r==null?void 0:r.trim())??"",t=m(this,T).properties[i];t||d(this,l,ve).call(this,e,"ref",i),t.type!==yr&&d(this,l,z).call(this,e,"ref",`refers to property "${i}" whose type is not HTMLElement`),d(this,l,$).call(this,i)&&d(this,l,z).call(this,e,"ref",`is a duplicate reference to the property "${i}"`),d(this,l,_).call(this,i,e),e.removeAttribute("ref")},z=function(e,r,i){let t=e instanceof HTMLElement?e.localName:"CSS rule";throw new K(`component ${m(this,T).elementName}`+(e?`, element "${t}"`:"")+(r?`, attribute "${r}"`:"")+` ${i}`)},ve=function(e,r,i){d(this,l,z).call(this,e,r,`refers to missing property "${i}"`)},Ht=function(e,r){return d(this,l,qt).call(this,e,this.getAttribute(r))},qt=function(e,r){if(r!=null&&r.match(Ge))return r;let i=m(this,T).properties[e],{type:t,values:o}=i;if(t||d(this,l,z).call(this,null,e,"does not specify its type"),r===null)return t!==Boolean&&br(i);if(t===String){if(o&&!o.includes(r)){let a=o.map(h=>`"${h}"`).join(", ");d(this,l,z).call(this,null,e,`must be one of ${a}`)}return r}if(t===Number)return Xe(r);if(t===Boolean){if(r==="true")return!0;if(r==="false"||r==="null")return!1;let a=O.getAttrName(e);return r&&r!==a&&d(this,l,z).call(this,null,e,"is a Boolean attribute, so its value must match attribute name or be missing"),r===""||r===a}},ii=function(e,r,i,t,o=!0){o&&Ze(i)&&!d(this,l,Le).call(this,e)&&i!==(r===Boolean?this.hasAttribute(t):d(this,l,Ht).call(this,e,t))&&Fr(this,t||e,i)},Wt=function(e){for(let[r,i]of d(this,l,Nt).call(this,[e]))d(this,l,et).call(this,r,d(this,l,ee).call(this,i))},Ft=function(e,r){if(r===void 0)return;let i=e instanceof HTMLElement;Array.isArray(r)&&(r=r.join(""));let t=typeof r;t!=="string"&&t!=="number"&&d(this,l,z).call(this,e,void 0," computed content is not a string or number");let o=String(r);if(e instanceof HTMLElement&&Pe(e))e.value!==o&&(e.value=o);else if(i&&t==="string"&&o.trim().startsWith("<")){let a=Ps(o);if(e.innerHTML===a)return;e.innerHTML=a,d(this,l,Gt).call(this,e),d(this,l,Dt).call(this,e)}else i&&e.textContent!==o&&(e.textContent=o)},Bt=function(e,r){let i=m(this,ke).get(e);if(!i)return;let t=this.getRootNode();if(!(t instanceof ShadowRoot))return;let{host:o}=t;if(!o)return;let a=o;a[i]=r},si=function(){var a;let e=m(this,T),r=(h,f,p)=>{let c=h.get(f);c||(c=[],h.set(f,c)),c.includes(p)||c.push(p)},i=()=>{let h=Et();e.methodToExprsMap=h;let f=Array.from(m(this,F).keys());for(let p of f){for(let c of p.matchAll(vr))r(h,c[1],p);for(let c of p.matchAll(Ge)){let g=pe(c[0]);r(h,xr(g),p)}}},{properties:t,propToExprsMap:o}=e;for(let[h,f]of Object.entries(t)){let p=Ct(f.usedBy);if(!p)continue;e.methodToExprsMap||i();let{methodToExprsMap:c}=e,g=o.get(h);g||(g=[],o.set(h,g));for(let u of p){if(Ns(u)){let v=Os(u);if(typeof((a=zs(this,v))==null?void 0:a.get)!="function")throw new K(`property ${h} usedBy contains non-getter ${u}`)}else if(typeof d(this,l,$).call(this,u)!="function")throw new K(`property ${h} usedBy contains non-method ${u}`);let y=c.get(u)||[];for(let v of y)g.includes(v)||g.push(v)}}},ni=function(){let e=new Set(Object.keys(m(this,T).properties));for(let r of this.getAttributeNames())if(!Is.has(r)&&!r.startsWith("on")&&r!=="ref"){if(r==="form-assoc"){d(this,l,Vt).call(this);continue}if(!e.has(O.getPropName(r))){if(r==="name"){d(this,l,Vt).call(this);continue}d(this,l,z).call(this,null,r,"is not a supported attribute")}}},oi=function(e){var o;let r=[],i=[],t={...this};for(let[a,h]of Object.entries(e)){let f=m(this,T).properties[a],p=h;if(f){f.computed&&d(this,l,z).call(this,null,a,"is a computed property and cannot be set directly"),f.type===Number&&typeof p=="string"&&(p=Xe(p)),d(this,l,Ut).call(this,a,f.type,p);let c=(o=f.validate)==null?void 0:o.call(f,p);typeof c=="string"&&i.push(c)}r.push([a,p]),t[a]=p}return m(this,ue)||i.push(...this.validate(t)),{entries:r,errors:i}},ai=function(e,r,i){if(m(this,ie)||m(this,ue))return{errors:[],skipped:!0};let t=[],{validate:o}=e,a=o==null?void 0:o(i);typeof a=="string"&&t.push(a);let h={...this,[r]:i};return t.push(...this.validate(h)),{errors:t,skipped:!1}},tt=function(e,r,i){let t=i.match(Ge);if(t)return t.forEach(o=>{let a=pe(o);d(this,l,$).call(this,a)===void 0&&d(this,l,ve).call(this,e,r,a)}),t},li=function(e,r){for(let[i,t]of Object.entries(r)){let o=At(e,i);o===void 0&&d(this,l,z).call(this,this,void 0,`invalid state path "${i}"`),o=d(this,l,$).call(this,t),d(this,l,Re).call(this,t)||d(this,l,z).call(this,null,t,"refers to missing property in useState map")}},Ut=function(e,r,i){let{values:t}=m(this,T).properties[e];if(t){let a;r===String?typeof i=="string"?t.includes(i)||(a=`must be one of ${t.map(h=>`"${h}"`).join(", ")}`):a=`value is a ${typeof i}, but type is String`:a="declares allowed values, but its type is not String",a&&d(this,l,z).call(this,null,e,a)}if(i instanceof r)return;let o=typeof i;if(o==="object"){let{constructor:a}=i;o=a.name,a!==r&&d(this,l,z).call(this,null,e,`was set to a ${o}, but must be a ${r.name}`)}o!==r.name.toLowerCase()&&d(this,l,z).call(this,null,e,`was set to a ${o}, but must be a ${r.name}`)},Vt=function(){if(m(this,T).formAssociated||this.closest("form")===null)return;let e=m(this,T).name;d(this,l,z).call(this,this,void 0,`inside form, class ${e} requires "static formAssociated = true;"`)},Gt=function(e){let r=Array.from(e.querySelectorAll("*"));for(let i of r){let t=[];for(let o of Array.from(i.attributes)){let a=o.name;if(a.startsWith("on")){let h=a.slice(2);h=h[0].toLowerCase()+h.slice(1).toLowerCase();let f=o.value;d(this,l,tt).call(this,i,a,f);let p;typeof d(this,l,$).call(this,f)=="function"?p=c=>d(this,l,$).call(this,f).call(this,c):(d(this,l,tt).call(this,i,a,f),p=()=>d(this,l,ee).call(this,f)),i.addEventListener(h,p),t.push(a)}}for(let o of t)i.removeAttribute(o)}},O.attrToPropMap=new Map,O.propToAttrMap=new Map,O.context={},O.css="",O.elementName="",O.formAssociated=!1,O.html="",O.template=null,O);function qe(s,...n){let e=qr(s,n);for(;;){let r=Rs.exec(e);if(!r)break;let i=r[2];if(Hr.test(i)){let t=r[1];if(!t.startsWith("--")){let o=`--${t}: ${i};
      ${t}: var(--${t})`;e=Wr(e,r.index,r[0].length,o)}}}return e}function We(s,...n){let e=qr(s,n);for(;;){let r=Ls.exec(e);if(!r||r[1]==="style")break;let i=js(r[2]);if(Hr.test(i)){let t=`<!-- ${i.trim()} -->`,o=r.index+r[0].indexOf(">")+1;e=Wr(e,o,i.length,t)}}return e}const Pt=[{name:"red",body:"#e0392e",edge:"#8c1f16"},{name:"orange",body:"#f28c28",edge:"#96520f"},{name:"green",body:"#43a047",edge:"#1e5e26"},{name:"purple",body:"#9b5de5",edge:"#5e2ea6"},{name:"yellow",body:"#f7d038",edge:"#9c7d14"},{name:"blue",body:"#3d7ff2",edge:"#1c4a9e"}],_s={name:"teal",body:"#38839c",edge:"#1d4a5c"};function Hs(s,n){return n?Pt[0]:s>=1&&s<=Pt.length-1?Pt[s]:_s}class rt extends oe{ready(){this.applyPosition(),this.applyPalette(),this.applyStateAttributes()}propertyChangedCallback(n){(n==="x"||n==="y")&&this.applyPosition(),(n==="roverId"||n==="flagship")&&this.applyPalette(),(n==="flagship"||n==="selected"||n==="hinted")&&this.applyStateAttributes()}applyStateAttributes(){this.toggleAttribute("flagship",!!this.flagship),this.toggleAttribute("selected",!!this.selected),this.toggleAttribute("hinted",!!this.hinted)}applyPosition(){this.style.setProperty("--rg-x",String(this.x)),this.style.setProperty("--rg-y",String(this.y))}applyPalette(){const n=Hs(this.roverId,this.flagship);this.style.setProperty("--rg-rover-body",n.body),this.style.setProperty("--rg-rover-edge",n.edge),this.style.setProperty("--rg-flagship-body",n.body),this.style.setProperty("--rg-flagship-edge",n.edge)}}k(rt,"properties",{roverId:{type:Number},x:{type:Number},y:{type:Number},flagship:{type:Boolean},selected:{type:Boolean},hinted:{type:Boolean}}),k(rt,"css",qe`
    :host {
      display: block;
      position: absolute;
      width: calc(100% / var(--rg-cols, 5));
      height: calc(100% / var(--rg-rows, 5));
      /* Cell position comes from --rg-x/--rg-y (unitless grid coords). The
         drag offset (--rg-drag-x/--rg-drag-y, in px) is *composed into*
         the same transform: the board's drag handler must never set the
         inline transform directly — that would clobber the cell
         positioning and fling the rover to the layer origin (user-
         reported: the dragged rover "jumped all over the screen"). */
      transform: translate(
        calc(var(--rg-x, 0) * 100% + var(--rg-drag-x, 0px)),
        calc(var(--rg-y, 0) * 100% + var(--rg-drag-y, 0px))
      );
      transition: transform 180ms ease-out;
      cursor: pointer;
    }

    /* Positioning context for the ring (see .ring below). */
    .art {
      position: relative;
      width: 100%;
      height: 100%;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    /* Exactly one art variant is visible at a time. */
    :host([flagship]) .std-art,
    :host(:not([flagship])) .flag-art {
      display: none;
    }

    /* Body/edge colours come from the cast (set inline per rover); the
       literals are fallbacks for unstyled hosts. */
    .body {
      fill: var(--rg-rover-body, #38839c);
      stroke: var(--rg-rover-edge, #1d4a5c);
      stroke-width: 2;
    }
    .flagship-body {
      fill: var(--rg-flagship-body, #e0392e);
      stroke: var(--rg-flagship-edge, #8c1f16);
      stroke-width: 2;
    }
    .tread {
      fill: var(--rg-rover-edge, #1d4a5c);
    }
    .fin {
      fill: var(--rg-flagship-edge, #8c1f16);
    }
    .eye {
      fill: var(--rg-eye, #0b0e14);
    }
    .pupil {
      fill: var(--rg-sensor, #c9f0ff);
    }
    .beacon {
      fill: var(--rg-beacon, #f5a524);
    }
    .antenna {
      stroke: var(--rg-rover-edge, #1d4a5c);
      stroke-width: 2.5;
      stroke-linecap: round;
    }

    /* The ring is a block-level SVG like the art variants, so in normal
       flow it would stack *below* the full-size art — one cell down — and
       a selected rover would paint its yellow ring on the empty square
       beneath it, reading as an illegal-move highlight (user-reported).
       Absolute positioning inside .art keeps the ring exactly over the
       rover's own cell, whichever art variant is visible. */
    .ring {
      position: absolute;
      inset: 0;
      opacity: 0;
      pointer-events: none;
    }
    .ring rect {
      fill: none;
      stroke: var(--rg-select, #ffd166);
      stroke-width: 3;
    }
    :host([selected]) .ring {
      opacity: 1;
    }
    :host([hinted]) .ring {
      opacity: 1;
      animation: rg-pulse 1.2s ease-in-out infinite;
    }
    :host([hinted]) .ring rect {
      stroke: var(--rg-hint, #9ef01a);
      stroke-dasharray: 7 5;
    }

    @keyframes rg-pulse {
      50% {
        opacity: 0.35;
      }
    }
  `),k(rt,"html",We`
    <div
      class="art"
      onClick="this.dispatch('rover-pick', { roverId: this.roverId })"
    >
      <svg class="std-art" viewBox="0 0 64 64" aria-hidden="true">
        <line class="antenna" x1="32" y1="17" x2="32" y2="9"></line>
        <circle class="beacon" cx="32" cy="8" r="3"></circle>
        <rect class="tread" x="13" y="48" width="15" height="11" rx="4"></rect>
        <rect class="tread" x="36" y="48" width="15" height="11" rx="4"></rect>
        <rect class="body" x="11" y="17" width="42" height="33" rx="9"></rect>
        <circle class="eye" cx="32" cy="32" r="8"></circle>
        <circle class="pupil" cx="32" cy="32" r="3.5"></circle>
      </svg>
      <svg class="flag-art" viewBox="0 0 64 64" aria-hidden="true">
        <rect class="fin" x="3" y="25" width="8" height="14" rx="4"></rect>
        <rect class="fin" x="53" y="25" width="8" height="14" rx="4"></rect>
        <path
          class="flagship-body"
          d="M32 5 L53 18 L53 46 L32 59 L11 46 L11 18 Z"
        ></path>
        <circle class="eye" cx="32" cy="31" r="9.5"></circle>
        <circle class="beacon" cx="32" cy="31" r="4"></circle>
      </svg>
      <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="3" y="3" width="58" height="58" rx="12"></rect>
      </svg>
    </div>
  `);rt.define("rg-rover");const ge="http://www.w3.org/2000/svg";function qs(s){return{width:s.width,height:s.height,rovers:s.rovers.map(n=>({id:n.id,x:n.x,y:n.y,flagship:n.flagship}))}}function Ws(s,n,e=20){return Math.abs(s)<e&&Math.abs(n)<e?null:Math.abs(s)>=Math.abs(n)?s>0?"east":"west":n>0?"south":"north"}function Fs(){const r=[];for(const[i,t]of[[.05,.05],[.95,.05],[.05,.95],[.95,.95]])r.push(`M${.5} ${.5}L${i} ${t}`);for(const i of[.15,.275,.4,.5,.6,.725,.85]){const t=Math.min(i,1-i);r.push(`M${i} ${.05}L${i} ${t}`),r.push(`M${i} ${.95}L${i} ${1-t}`),r.push(`M${.05} ${i}L${t} ${i}`),r.push(`M${.95} ${i}L${1-t} ${i}`)}return r.join("")}class it extends oe{constructor(){super(...arguments);k(this,"roverElements",new Map);k(this,"gridKey","");k(this,"rosterKey","");k(this,"drag",null);k(this,"handleRoverPick",e=>{const r=e.detail;this.dispatch("rover-select",{roverId:r.roverId})});k(this,"handlePointerMove",e=>{const r=this.drag;if(r===null)return;const i=e;if(i.pointerId!==r.pointerId)return;const t=i.clientX-r.clientX,o=i.clientY-r.clientY;r.element.style.setProperty("--rg-drag-x",t+"px"),r.element.style.setProperty("--rg-drag-y",o+"px")});k(this,"handlePointerUp",e=>{const r=this.drag;if(this.clearDrag(),r===null)return;const i=e,t=Ws(i.clientX-r.clientX,i.clientY-r.clientY);t!==null&&this.dispatch("move-request",{roverId:r.roverId,direction:t})});k(this,"handlePointerCancel",()=>{this.clearDrag()})}ready(){document.addEventListener("pointermove",this.handlePointerMove),document.addEventListener("pointerup",this.handlePointerUp),document.addEventListener("pointercancel",this.handlePointerCancel),this.sync()}disconnectedCallback(){document.removeEventListener("pointermove",this.handlePointerMove),document.removeEventListener("pointerup",this.handlePointerUp),document.removeEventListener("pointercancel",this.handlePointerCancel),super.disconnectedCallback()}propertyChangedCallback(){this.sync()}get gridElement(){var e;return((e=this.shadowRoot)==null?void 0:e.querySelector("svg.grid"))??null}get roversLayer(){var e;return((e=this.shadowRoot)==null?void 0:e.querySelector(".rovers"))??null}get markersLayer(){var e;return((e=this.shadowRoot)==null?void 0:e.querySelector(".markers"))??null}sync(){const e=this.board;e===void 0||typeof e.width!="number"||!Array.isArray(e.rovers)||this.gridElement!==null&&(this.style.setProperty("--rg-cols",String(e.width)),this.style.setProperty("--rg-rows",String(e.height)),this.style.setProperty("--rg-ar",e.width+" / "+e.height),this.syncGrid(e),this.syncRovers(e),this.syncMarkers(e))}syncGrid(e){const r=e.width+"x"+e.height;if(r===this.gridKey)return;const i=this.gridElement;if(i!==null){this.gridKey=r,i.setAttribute("viewBox","0 0 "+e.width+" "+e.height),i.replaceChildren();for(let t=0;t<e.height;t++)for(let o=0;o<e.width;o++){const a=o===Se.x&&t===Se.y,h=document.createElementNS(ge,"rect");if(h.setAttribute("x",String(o)),h.setAttribute("y",String(t)),h.setAttribute("width","1"),h.setAttribute("height","1"),h.setAttribute("class",a?"cell exit-cell":"cell"),i.appendChild(h),a){const f=document.createElementNS(ge,"g");f.setAttribute("transform",`translate(${o} ${t})`);const p=document.createElementNS(ge,"rect");p.setAttribute("x","0.05"),p.setAttribute("y","0.05"),p.setAttribute("width","0.9"),p.setAttribute("height","0.9"),p.setAttribute("rx","0.06"),p.setAttribute("class","exit-tile"),f.appendChild(p);const c=document.createElementNS(ge,"path");c.setAttribute("d",Fs()),c.setAttribute("class","exit-ridge"),f.appendChild(c);const g=document.createElementNS(ge,"rect");g.setAttribute("x","0.35"),g.setAttribute("y","0.35"),g.setAttribute("width","0.3"),g.setAttribute("height","0.3"),g.setAttribute("rx","0.05"),g.setAttribute("class","exit-socket"),f.appendChild(g);const u=document.createElementNS(ge,"circle");u.setAttribute("cx","0.5"),u.setAttribute("cy","0.5"),u.setAttribute("r","0.07"),u.setAttribute("class","exit-hole"),f.appendChild(u),i.appendChild(f)}}}}syncRovers(e){const r=this.roversLayer;if(r===null)return;const i=e.rovers.map(t=>t.id+(t.flagship?"f":"s")).join(",");if(i!==this.rosterKey){this.rosterKey=i,this.roverElements.clear(),r.replaceChildren();for(const t of e.rovers){const o=document.createElement("rg-rover");o.roverId=t.id,o.x=t.x,o.y=t.y,o.flagship=t.flagship,o.addEventListener("rover-pick",this.handleRoverPick),o.addEventListener("pointerdown",a=>{const h=a;h.button===0&&(this.drag={roverId:t.id,pointerId:h.pointerId,clientX:h.clientX,clientY:h.clientY,element:o},o.style.transition="none",this.dispatch("rover-select",{roverId:t.id}))}),this.roverElements.set(t.id,o),r.appendChild(o)}}for(const t of e.rovers){const o=this.roverElements.get(t.id);o!==void 0&&(o.x=t.x,o.y=t.y,o.selected=t.id===this.selectedRoverId,o.hinted=t.id===this.hintRoverId)}}syncMarkers(e){const r=this.markersLayer;if(r!==null&&(r.replaceChildren(),!$e(e))){if(this.selectedRoverId>=0)for(const i of ut(e,this.selectedRoverId)){const t=lt(e,this.selectedRoverId,i);t!==null&&r.appendChild(this.makeMarker(t[t.length-1],"marker",i,this.selectedRoverId))}if(this.hintRoverId>=0&&this.hintDirection!==""){const i=lt(e,this.hintRoverId,this.hintDirection);i!==null&&r.appendChild(this.makeMarker(i[i.length-1],"marker hint-marker",this.hintDirection,this.hintRoverId))}}}makeMarker(e,r,i,t){const o=this.board,a=document.createElement("div");return a.className=r,a.dataset.direction=i,a.style.left=(e.x*100/o.width).toFixed(4)+"%",a.style.top=(e.y*100/o.height).toFixed(4)+"%",a.addEventListener("click",()=>{this.dispatch("move-request",{roverId:t,direction:i})}),a}clearDrag(){const e=this.drag;this.drag=null,e!==null&&(e.element.style.removeProperty("--rg-drag-x"),e.element.style.removeProperty("--rg-drag-y"),e.element.style.transition="")}}k(it,"properties",{board:{type:Object},selectedRoverId:{type:Number,value:-1},hintRoverId:{type:Number,value:-1},hintDirection:{type:String,value:""}}),k(it,"css",qe`
    :host {
      display: block;
    }

    .frame {
      padding: 10px;
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 14px;
    }

    .board {
      position: relative;
      width: 100%;
      aspect-ratio: var(--rg-ar, 1);
    }

    .grid {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    .cell {
      fill: var(--rg-cell, #1b2434);
      stroke: var(--rg-cell-line, #2a3852);
      stroke-width: 0.045;
    }

    /* The entry port: the grid center cell is stamped like the physical
       board's center tile — a red square with radiating ridges and a pale
       center socket — so it reads as a target even before anything parks
       on it. */
    .exit-cell {
      fill: var(--rg-exit-dim, #471a1e);
    }

    .exit-tile {
      fill: var(--rg-exit, #e5383b);
    }

    .exit-ridge {
      fill: none;
      stroke: var(--rg-exit-mark, #471a1e);
      stroke-width: 0.045;
    }

    .exit-socket {
      fill: #ffd9d9;
      opacity: 0.9;
    }

    .exit-hole {
      fill: var(--rg-exit-mark, #471a1e);
    }

    .layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    /* The rovers layer is transparent to events, but the rovers themselves
       must be hit-testable: pointer-events is inherited, so without this
       opt-in real taps fall through the rovers onto the grid and nothing
       gets selected. (Synthetic .click() dispatches in tests bypass
       hit-testing entirely, so this can only regress in a real browser.)
       touch-action: none keeps touch drags from being hijacked into a page
       scroll, so dragging a rover on mobile reliably moves it. */
    .rovers rg-rover {
      pointer-events: auto;
      touch-action: none;
    }

    .marker {
      position: absolute;
      width: calc(100% / var(--rg-cols, 5));
      height: calc(100% / var(--rg-rows, 5));
      pointer-events: auto;
      cursor: pointer;
    }

    .marker::before {
      content: '';
      position: absolute;
      inset: 24%;
      border-radius: 20%;
      border: 2px solid var(--rg-marker, #f5a524);
      background: rgba(245, 165, 36, 0.16);
    }

    .hint-marker::before {
      border-style: dashed;
      border-color: var(--rg-hint, #9ef01a);
      background: rgba(158, 240, 26, 0.14);
    }
  `),k(it,"html",We`
    <div class="frame">
      <div class="board">
        <svg class="grid" preserveAspectRatio="xMidYMid meet"></svg>
        <div class="layer rovers"></div>
        <div class="layer markers"></div>
      </div>
    </div>
  `);it.define("rg-board");class st extends oe{}k(st,"properties",{moveCount:{type:Number},par:{type:Number,value:-1},canUndo:{type:Boolean},canRedo:{type:Boolean}}),k(st,"css",qe`
    .hud {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 10px;
      padding: 8px 12px;
    }

    .stats {
      display: flex;
      gap: 16px;
      color: var(--rg-dim, #8b9bb0);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }

    .stats b {
      color: var(--rg-text, #d9e2ec);
    }

    .buttons {
      display: flex;
      gap: 6px;
    }

    button {
      background: var(--rg-button-bg, #1c2739);
      color: var(--rg-text, #d9e2ec);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 8px;
      padding: 5px 12px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
  `),k(st,"html",We`
    <div class="hud">
      <div class="stats">
        <span class="stat">moves <b>this.moveCount</b></span>
        <span class="stat">par <b>this.par > 0 ? this.par : '—'</b></span>
      </div>
      <div class="buttons">
        <button
          onClick="this.dispatch('hud-action', { action: 'undo' })"
          disabled="!this.canUndo"
          type="button"
        >
          Undo
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'redo' })"
          disabled="!this.canRedo"
          type="button"
        >
          Redo
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'hint' })"
          type="button"
        >
          Hint
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'restart' })"
          type="button"
        >
          Restart
        </button>
      </div>
    </div>
  `);st.define("rg-hud");class nt extends oe{focusDefaultAction(){var i;const n=(i=this.shadowRoot)==null?void 0:i.querySelectorAll("button");if(n===void 0||n.length===0)return;const e=n[1];(e!==void 0&&!e.hasAttribute("hidden")?e:n[0]).focus()}}k(nt,"properties",{moves:{type:Number},par:{type:Number,value:-1},journeyComplete:{type:Boolean}}),k(nt,"css",qe`
    .overlay {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--rg-overlay, rgba(4, 6, 10, 0.72));
      z-index: 10;
    }

    .card {
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-exit, #e5383b);
      border-radius: 14px;
      padding: 24px 28px;
      text-align: center;
      max-width: 320px;
    }

    h2 {
      margin: 0 0 10px;
      color: var(--rg-exit, #e5383b);
      letter-spacing: 0.12em;
      font-size: 18px;
    }

    .score {
      color: var(--rg-text, #d9e2ec);
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }

    .actions {
      display: flex;
      gap: 8px;
      justify-content: center;
      margin-top: 16px;
    }

    .actions button {
      background: var(--rg-button-bg, #1c2739);
      color: var(--rg-text, #d9e2ec);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 8px;
      padding: 6px 16px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }

    .complete {
      margin: 16px 0 0;
      text-align: center;
      color: var(--rg-dim, #8b9bb0);
      font-size: 13px;
    }
  `),k(nt,"html",We`
    <div class="overlay">
      <div class="card">
        <h2>Airlock reached</h2>
        <p class="score">
          Solved in
          <b>this.moves</b>
          moves —
          <b>this.par > 0 ? (this.par > this.moves ? 'under par!' : this.par === this.moves ? 'right on par.' : 'over par — see if a shorter route exists.') : 'par unknown.'</b>
        </p>
        <div class="actions">
          <button onClick="this.dispatch('restart-request')" type="button">
            Play Again
          </button>
          <button
            onClick="this.dispatch('next-puzzle-request')"
            type="button"
            hidden="this.journeyComplete"
          >
            Next Puzzle
          </button>
        </div>
        <p class="complete" hidden="!this.journeyComplete">
          Journey complete — you've solved every puzzle.
        </p>
      </div>
    </div>
  `);nt.define("rg-win");const kr="tycho-04",Bs=8;class ot extends oe{constructor(){super(...arguments);k(this,"game",null);k(this,"unsubscribe",null);k(this,"parCache",new Map);k(this,"isReady",!1);k(this,"journeySlot",0);k(this,"handleRoverSelect",e=>{const r=this.game;if(r===null)return;const i=e.detail;r.select(i.roverId)});k(this,"handleMoveRequest",e=>{const r=this.game;if(r===null)return;const i=e.detail;r.select(i.roverId),r.move(i.direction)});k(this,"handleHudAction",e=>{const r=this.game;if(r===null)return;switch(e.detail.action){case"undo":r.undo();break;case"redo":r.redo();break;case"restart":r.restart();break;case"hint":this.showHint();break}});k(this,"handleRestartRequest",()=>{var e;(e=this.game)==null||e.restart()});k(this,"handleImportClick",()=>{var e;(e=this.importInput)==null||e.click()});k(this,"handleImportChange",()=>{var i;const e=this.importInput,r=(i=e==null?void 0:e.files)==null?void 0:i[0];e!=null&&(e.value=""),r!==void 0&&this.importFile(r)});k(this,"handleNextPuzzleRequest",()=>{for(let e=this.journeySlot;e<Ke;e++){const r=nr(e);if(r!==void 0){this.journeySlot=e+1,this.startGame(r.puzzle,r.par),this.puzzleId="",this.updatePickerActive(),this.journeyComplete=this.journeySlot>=Ke;return}}this.journeySlot=Ke,this.journeyComplete=!0});k(this,"handleKey",e=>{if(e.target instanceof HTMLSelectElement)return;const r=this.game;if(r===null)return;const i=e.key;if(!((e.metaKey||e.ctrlKey)&&i.toLowerCase()!=="z")){if((e.metaKey||e.ctrlKey)&&i.toLowerCase()==="z"){e.preventDefault(),e.shiftKey?r.redo():r.undo();return}switch(i){case"ArrowUp":this.moveSelected("north"),e.preventDefault();break;case"ArrowDown":this.moveSelected("south"),e.preventDefault();break;case"ArrowLeft":this.moveSelected("west"),e.preventDefault();break;case"ArrowRight":this.moveSelected("east"),e.preventDefault();break;case"Tab":this.cycleSelection(e.shiftKey?-1:1),e.preventDefault();break;case"z":case"Z":r.undo();break;case"y":case"Y":r.redo();break;case"r":case"R":r.restart();break;case"h":case"H":this.showHint();break;case"Escape":r.select(null);break}}})}ready(){var e,r;this.buildPicker(),document.addEventListener("keydown",this.handleKey),this.addEventListener("hud-action",this.handleHudAction),this.addEventListener("rover-select",this.handleRoverSelect),this.addEventListener("move-request",this.handleMoveRequest),this.addEventListener("restart-request",this.handleRestartRequest),this.addEventListener("next-puzzle-request",this.handleNextPuzzleRequest),(e=this.importButton)==null||e.addEventListener("click",this.handleImportClick),(r=this.importInput)==null||r.addEventListener("change",this.handleImportChange),this.isReady=!0,this.startBeginnerPuzzle()}propertyChangedCallback(e,r,i){e==="puzzleId"&&this.isReady&&this.initPuzzle(this.puzzleId),e==="isWon"&&i===!0&&this.isReady&&queueMicrotask(()=>{var t;(t=this.winHost)==null||t.focusDefaultAction()})}disconnectedCallback(){var e,r,i;(e=this.unsubscribe)==null||e.call(this),this.unsubscribe=null,document.removeEventListener("keydown",this.handleKey),this.removeEventListener("hud-action",this.handleHudAction),this.removeEventListener("rover-select",this.handleRoverSelect),this.removeEventListener("move-request",this.handleMoveRequest),this.removeEventListener("restart-request",this.handleRestartRequest),this.removeEventListener("next-puzzle-request",this.handleNextPuzzleRequest),(r=this.importButton)==null||r.removeEventListener("click",this.handleImportClick),(i=this.importInput)==null||i.removeEventListener("change",this.handleImportChange),super.disconnectedCallback()}initPuzzle(e){const r=rr(e);r!==void 0&&(this.startGame(r,this.parFor(r.id)),this.updatePickerActive())}startBeginnerPuzzle(){for(let r=0;r<Bs;r++){const i=Math.floor(Math.random()*4294967296),t=Rr({seed:i,tier:"beginner",count:1}).puzzles[0];if(t!==void 0){this.startGame(t.puzzle,t.par),this.puzzleId="",this.updatePickerActive();return}}const e=nr(0);if(e!==void 0){this.journeySlot=1,this.startGame(e.puzzle,e.par),this.puzzleId="",this.updatePickerActive();return}this.puzzleId=kr,this.initPuzzle(kr)}startGame(e,r){var i;(i=this.unsubscribe)==null||i.call(this),this.game=new mi(e),this.unsubscribe=this.game.subscribe(()=>{this.syncFromGame()}),this.par=r,this.clearHint(),this.syncFromGame()}parFor(e){const r=this.parCache.get(e);if(r!==void 0)return r;const i=rr(e);if(i===void 0)return-1;const t=Zt(i),o=t.status==="found"?t.solution.length:-1;return this.parCache.set(e,o),o}syncFromGame(){var i;const e=this.game;if(e===null)return;this.clearHint();const r=(i=this.shadowRoot)==null?void 0:i.querySelector("rg-board");r!==null&&(r.board=qs(e.board)),this.batchSet({moveCount:e.moveCount,canUndo:e.canUndo,canRedo:e.canRedo,selectedRoverId:e.selectedRoverId??-1,isWon:e.isWon})}clearHint(){(this.hintRoverId!==-1||this.hintDirection!=="")&&(this.hintRoverId=-1,this.hintDirection="")}showHint(){const e=this.game;if(e===null||e.isWon)return;const r=Pr(e.board);if(r.status==="found"&&r.solution.length>0){const[i]=r.solution;this.hintRoverId=i.roverId,this.hintDirection=i.direction}}async importFile(e){const r=this.importButton;r!=null&&(r.disabled=!0);try{const i=await Ki(e);this.setImportStatus("Transcribing with the local vision model…",!1);const t=await Vi(i);if(!t.ok){this.setImportStatus(t.message,!0);return}this.startGame(t.puzzle,t.par),this.puzzleId="",this.updatePickerActive(),this.setImportStatus(`Imported ${t.puzzle.rovers.length} rovers, par ${t.par}.`,!1)}catch(i){this.setImportStatus(`photo import failed: ${String(i)}`,!0)}finally{r!=null&&(r.disabled=!1)}}setImportStatus(e,r){const i=this.importStatus;i!=null&&(i.textContent=e,i.classList.toggle("error",r),i.hidden=!1)}moveSelected(e){const r=this.game;r===null||r.selectedRoverId===null||r.move(e)}cycleSelection(e){const r=this.game;if(r===null)return;const i=r.board.rovers;if(i.length===0)return;const t=i.findIndex(a=>a.id===r.selectedRoverId);if(t===-1){const a=[...i].sort((f,p)=>f.y-p.y||f.x-p.x),h=e>0?a[0]:a[a.length-1];r.select(h.id);return}const o=(t+e+i.length)%i.length;r.select(i[o].id)}buildPicker(){const e=this.pickerHost;if(e==null)return;e.replaceChildren();const r=document.createElement("select");r.setAttribute("aria-label","Puzzle");const i=document.createElement("option");i.value="",i.textContent="Generated puzzle",i.disabled=!0,r.appendChild(i);for(const t of Ri){const o=document.createElement("option");o.value=t.id,o.textContent=`${t.name} — ${t.tier}`,r.appendChild(o)}r.addEventListener("change",()=>{this.puzzleId=r.value}),e.appendChild(r),this.updatePickerActive()}updatePickerActive(){const e=this.pickerHost;if(e==null)return;const r=e.querySelector("select");if(r===null)return;const i=Array.from(r.options).some(t=>t.value===this.puzzleId);r.value=i?this.puzzleId:""}}k(ot,"properties",{puzzleId:{type:String,value:""},moveCount:{type:Number},canUndo:{type:Boolean},canRedo:{type:Boolean},selectedRoverId:{type:Number,value:-1},isWon:{type:Boolean},par:{type:Number,value:-1},journeyComplete:{type:Boolean},hintRoverId:{type:Number,value:-1},hintDirection:{type:String,value:""},pickerHost:{type:HTMLElement},winHost:{type:HTMLElement},importButton:{type:HTMLElement},importInput:{type:HTMLElement},importStatus:{type:HTMLElement}}),k(ot,"css",qe`
    :host {
      display: block;
      max-width: 560px;
      margin: 0 auto;
      padding: 16px;

      /* Theme tokens — inherited by every component in this shadow tree.
         Dark is the default; the @media block below swaps the surface,
         text, and state tokens when the device prefers light. */
      --rg-panel: #121826;
      --rg-frame-line: #24334d;
      --rg-cell: #1b2434;
      --rg-cell-line: #2a3852;
      --rg-exit: #e5383b;
      --rg-exit-dim: #471a1e;
      /* Airlock ridge comb and center hole: dark grooves on the red tile,
         like the stamped tile of the physical board — dark in both themes. */
      --rg-exit-mark: #471a1e;
      /* Destination rings and rover beacons keep the amber accent so the
         red airlock stays the only red square on the board. */
      --rg-marker: #f5a524;
      --rg-beacon: #f5a524;
      /* Rover colours are cast identity, owned by <rg-rover> (see
         ROVER_CAST there) — not theme tokens. The eye socket is a dark
         visor in both themes so the sensor pupil stays legible. */
      --rg-eye: #0b0e14;
      --rg-sensor: #c9f0ff;
      --rg-select: #ffd166;
      --rg-hint: #9ef01a;
      --rg-text: #d9e2ec;
      --rg-dim: #8b9bb0;
      --rg-button-bg: #1c2739;
      --rg-overlay: rgba(4, 6, 10, 0.72);
    }

    /* Light theme: same layout and accents, daylight surfaces. Selection
       and hint colours deepen so state highlights stay visible on light
       cells; the red airlock and amber markers are unchanged. */
    @media (prefers-color-scheme: light) {
      :host {
        --rg-panel: #ffffff;
        --rg-frame-line: #c6d0de;
        --rg-cell: #dbe3ee;
        --rg-cell-line: #b6c2d3;
        --rg-exit-dim: #f2d3d4;
        --rg-select: #d4a017;
        --rg-hint: #4a9100;
        --rg-text: #1f2a37;
        --rg-dim: #5b6b7c;
        --rg-button-bg: #e8edf4;
        --rg-overlay: rgba(31, 42, 55, 0.45);
      }
    }

    .app {
      display: flex;
      flex-direction: column;
      gap: 14px;
      color: var(--rg-text);
    }

    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    h1 {
      margin: 0;
      font-size: 20px;
      letter-spacing: 0.35em;
      color: var(--rg-text);
    }

    .picker {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .picker select,
    .import {
      background: var(--rg-panel);
      color: var(--rg-text);
      border: 1px solid var(--rg-frame-line);
      border-radius: 8px;
      padding: 4px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
      max-width: 100%;
    }

    .import:disabled {
      opacity: 0.6;
      cursor: default;
    }

    .status {
      margin: 0;
      color: var(--rg-dim);
      font-size: 12px;
      line-height: 1.4;
    }

    .status.error {
      color: var(--rg-exit);
    }

    .help {
      margin: 0;
      color: var(--rg-dim);
      font-size: 12px;
      line-height: 1.6;
    }
  `),k(ot,"html",We`
    <div class="app">
      <header class="top">
        <h1>MOON DRIFT</h1>
        <div class="picker" ref="pickerHost"></div>
        <button type="button" class="import" ref="importButton">
          Import Photo…
        </button>
        <input type="file" accept="image/*" ref="importInput" hidden />
      </header>
      <p class="status" role="status" ref="importStatus" hidden></p>
      <rg-hud
        move-count="this.moveCount"
        par="this.par"
        can-undo="this.canUndo"
        can-redo="this.canRedo"
      ></rg-hud>
      <rg-board
        selected-rover-id="this.selectedRoverId"
        hint-rover-id="this.hintRoverId"
        hint-direction="this.hintDirection"
      ></rg-board>
      <rg-win
        ref="winHost"
        moves="this.moveCount"
        par="this.par"
        journey-complete="this.journeyComplete"
        hidden="!this.isWon"
      ></rg-win>
      <p class="help">
        Tap a rover, then a highlighted pad, or drag a rover toward its
        destination. Rovers slide until another rover blocks them. An
        unblocked slide jets off the grid. Park the red goal rover on the
        red airlock at the center. Keys: arrows move · Tab selects rovers
        (topmost first) · Z undo · Y redo · H hint · R restart · Enter takes
        the win dialog's default action.
      </p>
    </div>
  `);ot.define("rg-app");const Ar=document.getElementById("app");if(Ar!==null){const s=document.createElement("rg-app");s.setAttribute("tabindex","0"),Ar.appendChild(s)}
