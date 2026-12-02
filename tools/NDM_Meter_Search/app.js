const $=id=>document.getElementById(id),DB={"K.MAHANKAL": "1295", "VITA I S/DN.": "6254", "VITA II S/DN.": "6262"};let L=[],R=[],bySer=new Map(),hay=[];
const dtc=c=>/^\d{6}$/.test(c)?'0'+c:c,sel=new Map();let shown=[];
function pad(n){return String(n).padStart(2,'0')}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function pm(s){const[y,m,d]=s.split('-').map(Number),t=new Date(y,m-1,1);t.setMonth(t.getMonth()-1);const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(Math.min(d,last));return iso(t)}
$('di').value=iso(new Date());$('dt').value=pm($('di').value);
$('di').onchange=()=>{$('dt').value=$('di').value?pm($('di').value):''};
function td(t,tr){const e=document.createElement('td');e.textContent=t??'';tr.appendChild(e);return e}
function search(){const q=$('q').value.trim();shown=[];let m='';
 if(!q||!R.length){$('sm').textContent=R.length?'':'Load the tracking file first';render();return}
 const s=q.match(/[A-Za-z]\d{7}/g);
 if(s){const u=[...new Set(s.map(x=>x.toUpperCase()))],miss=[];u.forEach(x=>{const r=bySer.get(x);r?shown.push(r):miss.push(x)});
  m=shown.length+' found'+(miss.length?' · not in register: '+miss.join(', '):'');$('sm').className='msg'+(miss.length?' er':' ok')}
 else{const t=q.toLowerCase().split(/[\s,;]+/).filter(Boolean);for(let i=0;i<R.length&&shown.length<300;i++)if(t.every(x=>hay[i].includes(x)))shown.push(R[i]);
  m=shown.length+(shown.length==300?'+ (showing first 300)':'')+' matches';$('sm').className='msg'}
 $('sm').textContent=m;render()}
function render(){const b=$('rb');b.textContent='';shown.forEach(r=>{const l=L[r[1]],tr=document.createElement('tr'),c=td('',tr),k=document.createElement('input');k.type='checkbox';k.style.width='auto';k.checked=sel.has(r[0]);k.onchange=()=>{k.checked?add(r):sel.delete(r[0]);rsel()};c.appendChild(k);
 [r[0],dtc(r[2]),r[3],l[5],l[7],l[3],l[1],l[2]].forEach(v=>td(v,tr));b.appendChild(tr)});$('addall').disabled=!shown.length;rsel()}
function add(r){if(!sel.has(r[0]))sel.set(r[0],{r,bu:DB[L[r[1]][3]]||''})}
function rsel(){const b=$('sb');b.textContent='';sel.forEach((o,k)=>{const r=o.r,tr=document.createElement('tr');td(k,tr);td('0000000'+$('mk').value+k,tr);td(dtc(r[2]),tr);td(r[3],tr);td(L[r[1]][3],tr);td(r[4]||$('di').value,tr);
 const c=td('',tr),i=document.createElement('input');i.value=o.bu;i.oninput=()=>o.bu=i.value;c.appendChild(i);
 const x=td('',tr),bt=document.createElement('button');bt.textContent='✕';bt.onclick=()=>{sel.delete(k);render()};x.appendChild(bt);b.appendChild(tr)});
 $('ex').disabled=!sel.size;$('em').textContent=sel.size?sel.size+' meter(s) ready':''}

const tick=()=>new Promise(r=>setTimeout(r,30));
let buf=null;
$('fi').onchange=async e=>{const f=e.target.files[0],um=$('um');if(!f)return;um.className='msg';um.textContent='Reading '+f.name+'…';await tick();
 try{buf=new Uint8Array(await f.arrayBuffer());const n=XLSX.read(buf,{type:'array',bookSheets:true}).SheetNames,s=$('sh');s.textContent='';
  n.forEach(x=>{const o=document.createElement('option');o.value=o.textContent=x;s.appendChild(o)});
  s.value=n.find(x=>/mdas/i.test(x))||n.find(x=>/tracking/i.test(x))||n[0];$('shw').style.display='';um.textContent=f.name+' — check the sheet and press Load';}
 catch(x){um.className='msg er';um.textContent='Could not read this file. Try saving it as .xlsx and upload again.'}};
const nm=s=>String(s??'').replace(/\s+/g,' ').trim().toLowerCase(),sv=v=>v==null?'':String(v).trim();
$('ld').onclick=async()=>{const um=$('um'),name=$('sh').value;um.className='msg';um.textContent='Loading “'+name+'” …';$('ld').disabled=true;await tick();
 try{const wb=XLSX.read(buf,{type:'array',sheets:name,dense:true}),ws=wb.Sheets[name];if(!ws)throw new Error('Sheet not read');
  const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''}),hd=rows[0].map(nm);
  const want={ser:['meter sr. no.'],zone:['zone name'],circle:['circle name'],div:['division name'],sub:['subdivion name','subdivision name'],sc:['substation code'],sn:['substation name'],fc:['feeder code'],fn:['feeder name'],dc:['dt code'],dn:['dt name']},ix={},miss=[];
  for(const k in want){ix[k]=hd.findIndex(h=>want[k].includes(h));if(ix[k]<0)miss.push(want[k][0])}
  if(miss.length)throw new Error('Missing columns: '+miss.join(', '));
  ix.idt=hd.findIndex(h=>/install\w*[\s_]*date|date[\s_]*of[\s_]*install/.test(h));
  const lm=new Map(),nl=[],nr=[],ns=new Map();
  for(let i=1;i<rows.length;i++){const r=rows[i],s=sv(r[ix.ser]).toUpperCase();if(!s||ns.has(s))continue;
   const l=[sv(r[ix.zone]),sv(r[ix.circle]),sv(r[ix.div]),sv(r[ix.sub]),sv(r[ix.sc]),sv(r[ix.sn]),sv(r[ix.fc]),sv(r[ix.fn])],k=l.join('|');
   if(!lm.has(k)){lm.set(k,nl.length);nl.push(l)}const rr=[s,lm.get(k),sv(r[ix.dc]),sv(r[ix.dn]),ix.idt>=0?toISO(r[ix.idt]):''];ns.set(s,rr);nr.push(rr)}
  L=nl;R=nr;bySer=ns;hay=R.map(r=>{const l=L[r[1]];return(r[0]+' '+r[2]+' '+r[3]+' '+l[5]+' '+l[7]+' '+l[3]+' '+l[1]+' '+l[2]).toLowerCase()});
  {const cn={};R.forEach(r=>{if(r[4])cn[r[4]]=(cn[r[4]]||0)+1});const top=Object.keys(cn).sort((a,b)=>cn[b]-cn[a])[0];if(top){$('di').value=top;$('dt').value=pm(top)}}
  $('cnt').textContent=R.length.toLocaleString()+' meters loaded';um.className='msg ok';um.textContent='Loaded '+R.length.toLocaleString()+' meters from “'+name+'”. You can search now.';
  $('q').disabled=false;$('go').disabled=false;$('sm').textContent='';sel.clear();shown=[];render()}
 catch(x){um.className='msg er';um.textContent='Load failed: '+(x.message||x)}
 $('ld').disabled=false};
$('mk').oninput=rsel;$('go').onclick=search;$('clr').onclick=()=>{$('q').value='';search()};
$('q').onkeydown=e=>{if(e.key=='Enter'&&(e.ctrlKey||e.metaKey))search()};
$('addall').onclick=()=>{shown.forEach(add);render()};$('rm').onclick=()=>{sel.clear();render()};
const fromSerial=n=>{const d=new Date(Math.round((n-25569)*864e5));return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())};
function toISO(v){
 if(v==null||v==='')return '';
 if(v instanceof Date)return iso(v);
 if(typeof v==='number')return v>20000?fromSerial(v):'';
 const s=String(v).trim();let m;
 if(m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))return m[1]+'-'+pad(+m[2])+'-'+pad(+m[3]);
 if(m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/)){const y=m[3].length==2?'20'+m[3]:m[3];return y+'-'+pad(+m[2])+'-'+pad(+m[1])}
 const t=Date.parse(s);return isNaN(t)?'':iso(new Date(t));
}
const xl=s=>{const[y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)+25569};
$('ex').onclick=async()=>{const em=$('em');
 if(!$('di').value&&[...sel.values()].some(o=>!o.r[4])){em.className='msg er';em.textContent='Set the installation date (some meters have none in the file)';return}
 const H=['zone','circle','division','dtcbu','substation','feeder','dtc_code','meter_no','material_code','meter_type','dtc_name','serial','install_date','Testing Date','Received Date','Installation Date','Initial Reading Date','substation_name','feeder_name','subdivision','ndm_status'];
 const A=[H];
 sel.forEach((o,k)=>{const r=o.r,l=L[r[1]],di=r[4]||$('di').value,dn=xl(di),tn=xl(pm(di));A.push([l[0],l[1],l[2],o.bu,l[4],l[6],dtc(r[2]),'0000000'+$('mk').value+k,$('mc').value,$('mt').value,r[3],k,di,{t:'n',v:tn,z:'dd/mmm/yyyy'},{t:'n',v:tn,z:'dd/mmm/yyyy'},{t:'n',v:dn,z:'d-mmm-yy'},{t:'n',v:dn,z:'d-mmm-yy'},l[5],l[7],l[3],''])});
 const ws=XLSX.utils.aoa_to_sheet(A.map((row,i)=>i?row.map(v=>v&&v.t?'':v):row));
 A.forEach((row,i)=>{if(i)row.forEach((v,j)=>{if(v&&v.t){ws[XLSX.utils.encode_cell({r:i,c:j})]=v}else if(typeof v=='string'){const c=ws[XLSX.utils.encode_cell({r:i,c:j})];if(c){c.t='s';c.z='@'}}})});
 ws['!cols']=[16,26,26,8,11,8,11,21,20,13,44,11,12,14,14,15,18,34,28,20,22].map(w=>({wch:w}));
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'meters');
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Built from the RMR register. meter_no = 0000000 + make code + serial; 6-digit numeric DTC codes get a leading 0.'],['material_code and meter_type are the values set on the export page; dtcbu is filled from subdivision where known.'],['Check meters with 2 meters on one DTC — change meter_type if the second is not MAIN METER.']]),'README');
 const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});
 try{const blob=new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const dl=(window.claude&&claude.use)?await claude.use('downloads'):null;
  if(dl)await dl.save({filename:'meters.xlsx',data:blob});
  else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='meters.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
  em.className='msg ok';em.textContent='Exported '+sel.size+' meter(s)'}
 catch(e){em.className='msg er';em.textContent=e.code=='declined'?'Download cancelled':'Download isn’t available in this view — open the artifact page in a browser'}};
