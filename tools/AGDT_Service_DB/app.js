/*CORE*/
const COLS=['Sr. No.','Meter Sr. No','Region','Circle','Division','Sub Division','FDR NAME','DT NAME','DT CODE','DT Rating KVA','Date of Installation','GPS latitude','GPS longitude','Remove Status','SR No.-1','SR Date','Dispatch Date','Service Type (Gati, Bluedart,Other)','Docket Number','Repaired Meter Received','Repaired Meter Received Date','Replacement Meter','Removed By Vendor','Supervisor Name','Removal Date','Replaced By Vendor','Supervisor Name','Replacement Date','Remarks'];
const K={sr:0,meter:1,region:2,circle:3,div:4,sub:5,fdr:6,dt:7,dtcode:8,kva:9,inst:10,lat:11,lon:12,rstat:13,srno:14,srdate:15,disp:16,svc:17,dock:18,recv:19,recvdate:20,repl:21,remby:22,remsup:23,remdate:24,replby:25,replsup:26,repldate:27,remarks:28};
const BASE=['Breakdown'];
const FIXED=['NAGPUR','PUNE']; /* these two region sheets are always created and exported, even when empty */
const BDCOLS=['Sr. No.','Meter Sr. No','Remark Meter serial number','Region','Circle','Division','Sub Division','FDR NAME','DT NAME','DT CODE','DT Rating KVA','Date of Installation','GPS latitude','GPS longitude','Supervisor Name','Task End Date','Main Remark','Sub Remark 1','Sub Remark 2','Remarks'];
/* Breakdown rows keep the 29-column layout internally; Supervisor Name = Field User Name sits in the removal-supervisor slot and Task End Date in the removal-date slot */
/* NAGPUR keeps its own 42-column layout. Columns that only NAGPUR has live in extra slots after the 29 shared ones, so they are kept as they are. */
const X={phase:29,desc:30,amr:31,issue:32,final:33,wdc:34,sr2:35,sr2date:36,dispatch:37,remfor1:38,remfor2:39,blankc:40,partial:41,vendor:42};
const INTW=47;
/* Breakdown-only slots: meter number found in the remark, and the remark category */
X.remmeter=43; X.main=44; X.sub1=45; X.sub2=46;
const BDMAP=[0,1,X.remmeter,2,3,4,5,6,7,8,9,10,11,12,23,24,X.main,X.sub1,X.sub2,28];
const NGCOLS=[['Sr. No.',K.sr],['Meter Sr. No',K.meter],['Installation Phase',X.phase],['Region',K.region],['Circle',K.circle],['Division',K.div],['Sub Division',K.sub],['FDR NAME',K.fdr],['DT NAME',K.dt],['DT CODE',K.dtcode],['DT Rating',K.kva],['Description (Remarks)',X.desc],['Date of Installation',K.inst],['GPS latitude',K.lat],['GPS longitude',K.lon],['AMR/NON AMR',X.amr],['Issue log Month',X.issue],['Remove',K.rstat],['Final Remark',X.final],['Remakrs for WDC',X.wdc],['SR No.-1',K.srno],['SR Date',K.srdate],['SR No.-2',X.sr2],['SR Date',X.sr2date],['Dispatch',X.dispatch],['Dispatch Date',K.disp],['Service Type',K.svc],['Docket Number',K.dock],['Repaired Meter Received',K.recv],['Repaired Meter Received Date',K.recvdate],['Received Meter',K.repl],['Remarks for',X.remfor1],['Replaced By',K.replsup],['Remarks for',X.remfor2],['Removed By Vendor',K.remby],['Removal Date',K.remdate],['Replaced By Vendor',K.replby],['Replacement Date',K.repldate],['',X.blankc],['Remarks',K.remarks],['Partail/Completed',X.partial],['Double/Single vendor',X.vendor]];
function view(s){
  if(s==='Breakdown') return {names:BDCOLS,idx:BDMAP};
  if(s==='NAGPUR') return {names:NGCOLS.map(c=>c[0]),idx:NGCOLS.map(c=>c[1])};
  const names=COLS.slice(), idx=COLS.map((_,i)=>i); const at=K.rstat+1;
  names.splice(at,0,'Final Remark'); idx.splice(at,0,X.final);
  return {names,idx};
}
let SHEETS=BASE.slice();
const RAW=['Breakdown','Removal','Reinstallation'];
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const p2=n=>String(n).padStart(2,'0');
function fmtDate(s){
  s=String(s==null?'':s).trim(); if(!s) return '';
  let m=s.match(/(\d{1,2})-([A-Za-z]{3})[A-Za-z]*-(\d{2,4})/);
  if(m){const y=m[3].length===2?'20'+m[3]:m[3];return p2(m[1])+'-'+p2(MON[m[2].toLowerCase()]||0)+'-'+y;}
  m=s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if(m) return p2(m[1])+'-'+p2(m[2])+'-'+m[3];
  return s;
}
function hier(gaa){
  let p=String(gaa||'').split('/').map(x=>x.trim()).filter(Boolean);
  if(p[0]&&p[0].toUpperCase()==='MSED') p.shift();
  const region=(p[0]||'').replace(/^CH\s*\.?\s*SAMBHAJINAGAR/i,'CH. SAMBHAJINAGAR');
  return {region,circle:p[2]||'',div:p[3]||'',sub:p[4]||''};
}
const blank=()=>new Array(INTW).fill('');
const gv=(r,k)=>String(r[k]==null?'':r[k]).trim();
const kvaNum=s=>{const n=parseFloat(String(s).replace(/[^0-9.]/g,''));return isNaN(n)?'':n;};
const isMeter=s=>/^X\d{6,}$/i.test(String(s).trim());
function setHier(o,r){const h=hier(gv(r,'GAA Name'));o[K.region]=h.region;o[K.circle]=h.circle;o[K.div]=h.div;o[K.sub]=h.sub;}

/* Remark table: first rule that matches the breakdown remark text wins, so the specific problems come before "Active". */
const REMARK_RULES=[
  [/mismatch|different meter/i,'mismatch case revisit required','Different Meter Found','Mismatch Case'],
  [/meter\s*missing|missing\s*meter/i,'meter missing','Meter Missing','Meter Box Not at Site'],
  [/meter not at site/i,'Meter Not at site','Meter Not at Site','Meter Not Installed This Site Conform to Lineman'],
  [/burnt meter remov/i,'Burnt meter removed','Burnt Meter Removed','Awaiting Repaired Meter Installation'],
  [/cable|cbal|bypass/i,'Cable related issue','Cable Burnt','Cable Bypass'],
  [/meter faulty|faulty meter|burnt meter|meter burnt/i,'Meter faulty/burnt','SML-Meter Faulty','Meter Faulty/Burnt'],
  [/transformer (faulty|fail)|transfer faulty|x'?mar|\btf (faulty|fail)/i,"X'mar faulty",'MSEDCL-Transformer Faulty','TF Issue'],
  [/\bdo (switch )?open/i,'DO open','MSEDCL-DO Switch Open','TF Issue'],
  [/ping\s*success|pin successfully|ping ok|pink ok|amr received/i,'Active','AMR Received','Ping Success']
];
function categorize(text){ const hit=REMARK_RULES.find(x=>x[0].test(text)); return hit?[hit[1],hit[2],hit[3]]:['','','']; }
function remarkMeter(r,meter){
  const ms=([gv(r,'remark'),gv(r,'Final remarks for non-AMR')].join(' ').match(/\bX\d{6,}\b/gi)||[]).map(x=>x.toUpperCase());
  return ms.find(m=>m!==meter)||ms[0]||'';
}
function buildBreakdown(r){
  const o=blank(); const meter=gv(r,'Meter Serial no.').toUpperCase();
  o[K.meter]=meter; setHier(o,r);
  o[K.fdr]=gv(r,'Feeder Name'); o[K.dt]=gv(r,'DT name'); o[K.dtcode]=gv(r,'DT sticker id');
  o[K.lat]=gv(r,'Latitude'); o[K.lon]=gv(r,'Longitude');
  const fin=gv(r,'Final remarks for non-AMR');
  if(/meter faulty|modem faulty/i.test(fin)) o[K.rstat]='Removal Required';
  o[K.remsup]=gv(r,'Field User Name');
  const used=gv(r,'Meter Serial No.1').toUpperCase();
  const vd=fmtDate(gv(r,'SM_Task endtime')||gv(r,'SM_Task starttime')); o[K.remdate]=fmtDate(gv(r,'SM_Task endtime')); /* Task End Date = SM_Task endtime */
  const parts=['Visit '+vd,fin,gv(r,'remark')];
  if(isMeter(used)&&used!==meter&&!gv(r,'remark').toUpperCase().includes(used)) parts.push('Meter used '+used);
  o[K.remarks]=parts.filter(Boolean).join(' | ');
  o[X.remmeter]=remarkMeter(r,meter);
  const text=[fin,gv(r,'remark')].filter(Boolean).join(' | '); o.txt=text;
  const cat=categorize(text); o[X.main]=cat[0]; o[X.sub1]=cat[1]; o[X.sub2]=cat[2];
  return o;
}
function buildRemoval(r,opt){
  const o=blank(); const meter=(gv(r,'Old meter serial no')||gv(r,'New meter serial no')).toUpperCase();
  o[K.meter]=meter; setHier(o,r);
  o[K.fdr]=gv(r,'Feeder Name'); o[K.dt]=gv(r,'Name'); o[K.dtcode]=gv(r,'DT code'); o[K.kva]=kvaNum(gv(r,'kVA rating'));
  o[K.lat]=gv(r,'cLat'); o[K.lon]=gv(r,'cLong');
  o[K.rstat]=gv(r,'Cancel Reason')?'Cancelled':(gv(r,'Task Status').toUpperCase()==='C'?'Removed':gv(r,'Task Status'));
  o[K.remby]=opt.remBy||''; o[K.remsup]=gv(r,'Task done by');
  o[K.remdate]=fmtDate(gv(r,'Installation Date')||gv(r,'Task End Date'));
  o[K.remarks]=[gv(r,'Job Type'),gv(r,'Cancel Reason')].filter(Boolean).join(' | ');
  return o;
}
function buildReinstall(r,opt){
  const o=blank(); const meter=(gv(r,'Old meter serial no')||gv(r,'New meter serial no')).toUpperCase();
  const nm=gv(r,'New meter serial no').toUpperCase();
  o[K.meter]=meter; setHier(o,r);
  o[K.fdr]=gv(r,'Feeder Name'); o[K.dt]=gv(r,'Name'); o[K.dtcode]=gv(r,'DT code'); o[K.kva]=kvaNum(gv(r,'kVA rating'));
  o[K.lat]=gv(r,'cLat'); o[K.lon]=gv(r,'cLong');
  o[K.recv]='Yes';
  if(nm&&nm!==meter) o[K.repl]=nm;
  o[K.replby]=opt.replBy||''; o[K.replsup]=gv(r,'Task done by');
  o[K.repldate]=fmtDate(gv(r,'Installation Date')||gv(r,'Task End Date'));
  const jt=gv(r,'Job Type');
  o[K.remarks]='Repaired Meter Installed at Site'+(jt&&!/repaired meter installation/i.test(jt)?' | '+jt:'');
  return o;
}
/* rows: array of objects from one file. Returns {kind counts, raw:{Breakdown:[],Removal:[],Reinstallation:[]}, skipped} */
function classify(rows){
  const out={Breakdown:[],Removal:[],Reinstallation:[]}; let skipped=0;
  rows.forEach(r=>{
    if('ServDataid' in r||'MBC Task id' in r){
      if(!gv(r,'Meter Serial no.')){ /* no serial in the column: take the first meter number written in the remarks */
        const mm=[gv(r,'remark'),gv(r,'Final remarks for non-AMR'),gv(r,'Meter Serial No.1')].join(' ').match(/\bX\d{6,}\b/i);
        if(mm) r['Meter Serial no.']=mm[0].toUpperCase();
      }
      if(gv(r,'Meter Serial no.')) out.Breakdown.push(r); else skipped++; return;
    }
    const jt=gv(r,'Job Type').toLowerCase();
    if(jt.includes('removal')) out.Removal.push(r);
    else if(jt.includes('install')) out.Reinstallation.push(r);
    else skipped++;
  });
  return {out,skipped};
}
function buildAll(raw,opt){
  return {
    Breakdown:raw.Breakdown.map(buildBreakdown),
    Removal:raw.Removal.map(r=>buildRemoval(r,opt)),
    Reinstallation:raw.Reinstallation.map(r=>buildReinstall(r,opt))
  };
}
const keyOf=o=>[o[K.meter],o[K.remdate],o[K.repldate],o[K.remarks]].map(x=>String(x).trim().toLowerCase()).join('|');
const LBL=i=>i===X.final?'Final Remark':i===K.remsup?'Supervisor Name (removal)':i===K.replsup?'Supervisor Name (replacement)':COLS[i];
const short=v=>{v=String(v==null?'':v); return v===''?'(blank)':(v.length>70?v.slice(0,67)+'...':v);};
function changedIdx(before,after,hide){hide=hide||[]; return Array.from({length:COLS.length-1},(_,j)=>j+1).concat([X.final]).filter(i=>!hide.includes(i)&&String(before[i]==null?'':before[i])!==String(after[i]==null?'':after[i]));}
function diffRow(before,after,hide){return changedIdx(before,after,hide).map(i=>LBL(i)+': '+short(before[i])+' \u2192 '+short(after[i])).join('; ');}
function merge(existing,fresh){
  const seen=new Set(existing.map(keyOf)); let dup=0; const add=[]; const log=[];
  const src=o=>'Breakdown file';
  fresh.forEach(o=>{const k=keyOf(o); if(seen.has(k)){dup++; log.push({c:'dup',src:src(o),meter:o[K.meter],msg:'Same meter and same remarks are already in the sheet, so it was skipped. Remarks: '+short(o[K.remarks])});return;} seen.add(k); add.push(o);});
  let max=0; existing.forEach(o=>{const n=parseInt(o[K.sr],10); if(!isNaN(n)&&n>max) max=n;});
  if(!max) max=existing.length;
  add.forEach((o,i)=>{o[K.sr]=max+i+1; log.push({c:'new',src:src(o),meter:o[K.meter],msg:'Appended at the end as Sr. No. '+o[K.sr]+'. Task End Date: '+short(o[K.remdate])+'; Supervisor Name: '+short(o[K.remsup])+'; Remarks: '+short(o[K.remarks])});});
  return {rows:existing.concat(add),flags:existing.map(()=>'').concat(add.map(()=>'new')),existing:existing.length,added:add.length,updated:0,dup,log};
}
/* Removal and Reinstallation share one sheet: a meter is removed first, then reinstalled, so both land on one row. */
const up=x=>String(x==null?'':x).trim().toUpperCase();
function joinRemarks(a,b){a=String(a||'').trim();b=String(b||'').trim(); if(!a) return b; if(!b||a.toLowerCase().includes(b.toLowerCase())) return a; return a+' | '+b;}
function fillBlank(dst,src){[K.region,K.circle,K.div,K.sub,K.fdr,K.dt,K.dtcode,K.kva,K.inst,K.lat,K.lon].forEach(i=>{if(dst[i]===''||dst[i]==null) dst[i]=src[i];});}
/* Final Remark written when a record from the repair (removal) or installation file matches a meter in a register */
const FINAL={removed:'Meter removed',cancelled:'Removal cancelled',pending:'Meter removal pending',installed:'Repaired meter installed'};
const finalForRemoval=o=>/^removed$/i.test(o[K.rstat])?FINAL.removed:(/^cancelled$/i.test(o[K.rstat])?FINAL.cancelled:FINAL.pending);
function applyRR(rows,flags,recs,hide){
  hide=hide||[];
  let added=0,updated=0,dup=0; const idx=new Map(); const log=[]; const cells={}; /* row index -> columns changed in this run */
  rows.forEach((r,i)=>{const m=up(r[K.meter]); if(!idx.has(m)) idx.set(m,[]); idx.get(m).push(i);});
  let max=0; rows.forEach(o=>{const n=parseInt(o[K.sr],10); if(!isNaN(n)&&n>max) max=n;}); if(!max) max=rows.length;
  const append=o=>{max++; o[K.sr]=max; rows.push(o); flags.push('new'); const m=up(o[K.meter]); if(!idx.has(m)) idx.set(m,[]); idx.get(m).push(rows.length-1); added++;};
  const touch=i=>{if(flags[i]!=='new') flags[i]='upd';};
  /* A meter that is already in the sheet is always UPDATED, never added again. A new row is added only when the meter is not in the sheet at all. */
  recs.forEach(({t,o})=>{
    const list=idx.get(up(o[K.meter]))||[];
    const isRem=t==='rem', src=isRem?'Repair file':'Installation file';
    if(!list.length){
      o[X.final]=isRem?finalForRemoval(o):FINAL.installed; append(o);
      log.push({c:'new',src,meter:o[K.meter],msg:'Meter is not in the sheet, so a new row was added as Sr. No. '+o[K.sr]+'. Final Remark: '+short(o[X.final])+'; '+(isRem?'Remove Status: '+short(o[K.rstat])+'; Removal Date: '+short(o[K.remdate])+(hide.includes(K.remsup)?'':'; Supervisor Name (removal): '+short(o[K.remsup])):'Replacement Meter: '+short(o[K.repl])+'; Replacement Date: '+short(o[K.repldate])+'; Supervisor Name (replacement): '+short(o[K.replsup]))});
      return;
    }
    /* which existing row: removal -> the row still waiting for removal, installation -> the row removed but not yet replaced; otherwise the meter's latest row */
    let i=isRem
      ? list.find(j=>String(rows[j][K.remdate]).trim()===''&&/^(|removal required)$/i.test(String(rows[j][K.rstat]).trim()))
      : [...list].reverse().find(j=>String(rows[j][K.repldate]).trim()===''&&String(rows[j][K.remdate]).trim()!=='');
    if(i===undefined) i=list[list.length-1];
    const r=rows[i]; const snap=r.slice();
    if(isRem){
      [K.rstat,K.remby,K.remsup,K.remdate].forEach(c=>{ if(o[c]!=='') r[c]=o[c]; });
      r[X.final]=finalForRemoval(o); r[K.remarks]=joinRemarks(o[K.remarks],r[K.remarks]);
    }else{
      [K.recv,K.recvdate,K.repl,K.replby,K.replsup,K.repldate].forEach(c=>{ if(o[c]!==''||c===K.recv) r[c]=o[c]; });
      r[X.final]=FINAL.installed; r[K.remarks]=joinRemarks(r[K.remarks],o[K.remarks]);
    }
    fillBlank(r,o);
    const d=diffRow(snap,r,hide);
    if(!d){ dup++; log.push({c:'dup',src,meter:o[K.meter],msg:'Meter is already in the sheet (Sr. No. '+r[K.sr]+') with the same details, so nothing changed.'}); return; }
    touch(i); updated++; cells[i]=Array.from(new Set((cells[i]||[]).concat(changedIdx(snap,r,hide)))); log.push({c:'upd',src,meter:r[K.meter],msg:'Existing Sr. No. '+r[K.sr]+' updated. '+d});
  });
  return {rows,flags,added,updated,dup,log,cells};
}
function rrExisting(master){
  const s=master||{}; const rows=(s.RR||[]).map(r=>r.slice()); const fl=rows.map(()=>'');
  const rem=(s.Removal||[]).map(o=>({t:'rem',o:o.slice()})), ins=(s.Reinstallation||[]).map(o=>({t:'inst',o:o.slice()}));
  if(rem.length||ins.length) applyRR(rows,fl,rem.concat(ins));
  return rows;
}
function sheetKind(name){
  const n=String(name).toLowerCase();
  if(n.includes('break')) return 'Breakdown';
  if(n.includes('remov')&&n.includes('install')) return 'RR';
  if(n.includes('remov')) return 'Removal';
  if(n.includes('install')) return 'Reinstallation';
  return null;
}
function readMasterRows(aoa){
  let h=aoa.findIndex(r=>/^sr/i.test(String(r[0]||'').trim())&&/no/i.test(String(r[0]||'')));
  if(h<0) h=0;
  return aoa.slice(h+1).filter(r=>r.some(c=>String(c).trim()!=='')).map(r=>{
    const o=blank(); for(let i=0;i<COLS.length;i++) o[i]=r[i]==null?'':r[i]; return o;});
}

function readBreakdownRows(aoa){
  let h=aoa.findIndex(r=>/^sr/i.test(String(r[0]||'').trim())&&/no/i.test(String(r[0]||'')));
  if(h<0||!aoa[h].some(c=>/^task end date$/i.test(String(c).trim()))) return readMasterRows(aoa);
  const hn=aoa[h].map(c=>String(c==null?'':c).trim().toLowerCase());
  const pos=BDCOLS.map(n=>hn.indexOf(n.toLowerCase()));
  return aoa.slice(h+1).filter(r=>r.some(c=>String(c).trim()!=='')).map(r=>{
    const o=blank(); BDMAP.forEach((k,i)=>{ if(pos[i]>=0) o[k]=r[pos[i]]==null?'':r[pos[i]]; }); return o;});
}
/* ---- meter database (AGDT Meter Search) ---- */
function excelDate(n){
  if(typeof n==='string'){ if(/^\d+(\.\d+)?$/.test(n.trim())) n=parseFloat(n); else return fmtDate(n); }
  if(typeof n!=='number'||!isFinite(n)||n<20000) return '';
  const d=new Date(Math.round((n-25569)*86400000));
  return p2(d.getUTCDate())+'-'+p2(d.getUTCMonth()+1)+'-'+d.getUTCFullYear();
}
const normRegion=r=>String(r||'').trim().replace(/^CH\s*\.?\s*SAMBHAJINAGAR/i,'CH. SAMBHAJINAGAR');
const hnorm=h=>String(h==null?'':h).replace(/\s+/g,' ').trim().toLowerCase();
function parseDb(aoa){
  const hdr=aoa[0].map(hnorm); const ix=n=>hdr.indexOf(n);
  const c={meter:ix('meter sr. no.'),region:ix('region name'),circle:ix('circle name'),div:ix('division name'),sub:ix('subdivion name'),
    fdr:ix('feeder name'),dtcode:ix('dt code'),dt:ix('dt name'),kva:ix('dt rating (kva)'),inst:ix('new meter installation date'),
    status:ix('sml status'),amr:ix('amr/nonamr'),ses:ix('ses')};
  if(c.meter<0) throw new Error('Meter Sr. No. column not found');
  const map=new Map(); const rows=[];
  for(let i=1;i<aoa.length;i++){
    const r=aoa[i]; const m=String(r[c.meter]||'').trim().toUpperCase(); if(!m) continue;
    const g=k=>c[k]>=0?r[c[k]]:'';
    const rec={meter:m,region:normRegion(g('region')),circle:String(g('circle')).trim(),div:String(g('div')).trim(),sub:String(g('sub')).trim(),
      fdr:String(g('fdr')).trim(),dtcode:String(g('dtcode')).trim(),dt:String(g('dt')).trim(),kva:kvaNum(g('kva')),inst:excelDate(g('inst')),
      status:String(g('status')).trim(),amr:String(g('amr')).trim().toUpperCase(),ses:String(g('ses')).trim()};
    map.set(m,rec); rows.push(rec);
  }
  const counts={};
  rows.forEach(r=>{ if(r.amr==='NONAMR'&&r.status){const k=r.status.toUpperCase(); (counts[k]=counts[k]||{n:0,by:{}}).n++; counts[k].by[r.status]=(counts[k].by[r.status]||0)+1;} });
  const statuses=Object.entries(counts).map(([k,v])=>({key:k,n:v.n,label:Object.entries(v.by).sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>b.n-a.n);
  return {map,rows,statuses};
}
function enrich(rows,db,sheet){
  let hit=0;
  rows.forEach(o=>{
    let d=db.map.get(String(o[K.meter]).toUpperCase());
    if(!d&&sheet==='Breakdown'){ /* meter not in the database: try meter numbers written in the remarks */
      const ms=[o[X.remmeter]].concat(String(o[K.remarks]||'').match(/\bX\d{6,}\b/gi)||[]).filter(Boolean);
      for(const m of ms){ d=db.map.get(m.toUpperCase()); if(d) break; }
    }
    if(!d) return; hit++;
    if(!o[K.region]) o[K.region]=d.region; if(!o[K.circle]) o[K.circle]=d.circle; if(!o[K.div]) o[K.div]=d.div; if(!o[K.sub]) o[K.sub]=d.sub;
    if(!o[K.fdr]) o[K.fdr]=d.fdr; if(!o[K.dt]) o[K.dt]=d.dt;
    if(sheet==='Breakdown'){ if(d.dtcode) o[K.dtcode]=d.dtcode; } else if(!o[K.dtcode]) o[K.dtcode]=d.dtcode;
    if(o[K.kva]==='') o[K.kva]=d.kva;
    if(!o[K.inst]) o[K.inst]=d.inst;
  });
  return hit;
}
/* ---- region registers (CLD Burnt Meter Details) ---- */
function regDate(v){
  let t=String(v==null?'':v).trim();
  if(!t||/^#n\/a$/i.test(t)||/^#+$/.test(t)||/^00-01-1900$/.test(t)) return '';
  if(/^\d+(\.\d+)?$/.test(t)) return excelDate(parseFloat(t));
  let m=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(m) return p2(m[2])+'-'+p2(m[1])+'-'+m[3];
  m=t.match(/^(\d{1,2})-(\d{1,2})-(\d{2})$/); if(m) return p2(m[1])+'-'+p2(m[2])+'-20'+m[3];
  return fmtDate(t);
}
function parseRegister(aoa){
  let h=aoa.findIndex(r=>/^sr\.?\s*no/i.test(String(r[0]||'').trim())); if(h<0) h=0;
  const hdr=aoa[h].map(x=>String(x==null?'':x).replace(/\s+/g,' ').trim().toLowerCase());
  const first=(...n)=>{for(const k of n){const i=hdr.indexOf(k); if(i>=0) return i;} return -1;};
  const nth=(k,n)=>{let c=0; for(let i=0;i<hdr.length;i++) if(hdr[i]===k&&c++===n) return i; return -1;};
  const C={sr:first('sr. no.'),meter:first('meter sr. no'),region:first('region'),circle:first('circle'),div:first('division'),sub:first('sub division'),
    fdr:first('fdr name'),dt:first('dt name'),dtcode:first('dt code'),kva:first('dt rating kva','dt rating'),inst:first('date of installation'),
    lat:first('gps latitude'),lon:first('gps longitude'),rstat:first('remove status','remove'),srno:first('sr no.-1'),srdate:first('sr date'),
    disp:first('dispatch date'),svc:first('service type (gati, bluedart,other)','service type'),dock:first('docket number'),
    recv:first('repaired meter received'),recvdate:first('repaired meter received date'),repl:first('replacement meter'),
    remby:first('removed by vendor'),remsup:nth('supervisor name',0),remdate:first('removal date'),replby:first('replaced by vendor'),
    replsup:nth('supervisor name',1)>=0?nth('supervisor name',1):first('replaced by'),repldate:first('replacement date'),
    remarks:first('remarks'),final:first('final remark')};
  const NG=hdr.includes('installation phase')||hdr.includes('double/single vendor')||hdr.includes('remakrs for wdc')||hdr.includes('description (remarks)');
  const XC={};
  if(NG){
    Object.assign(C,{srdate:nth('sr date',0),repl:first('received meter','replacement meter')});
    Object.assign(XC,{phase:first('installation phase'),desc:first('description (remarks)'),amr:first('amr/non amr'),issue:first('issue log month'),final:first('final remark'),wdc:first('remakrs for wdc','remarks for wdc'),sr2:first('sr no.-2'),sr2date:nth('sr date',1),dispatch:first('dispatch'),remfor1:nth('remarks for',0),remfor2:nth('remarks for',1),partial:first('partail/completed','partial/completed'),vendor:first('double/single vendor')});
    XC.blankc=-1; for(let i=Math.max(C.repldate,0)+1;i<hdr.length;i++){ if(hdr[i]===''){XC.blankc=i;break;} }
  }
  if(C.meter<0) throw new Error('Meter Sr. No column not found');
  const rows=[]; const cnt={};
  aoa.slice(h+1).forEach(r=>{
    const g=i=>{if(i<0) return ''; const t=String(r[i]==null?'':r[i]).trim(); return /^#n\/a$/i.test(t)||/^#+$/.test(t)?'':t;};
    const meter=g(C.meter).toUpperCase(); if(!meter) return;
    const o=blank(); o[K.meter]=meter;
    o[K.sr]=g(C.sr); o[K.region]=normRegion(g(C.region)).toUpperCase(); o[K.circle]=g(C.circle); o[K.div]=g(C.div); o[K.sub]=g(C.sub);
    o[K.fdr]=g(C.fdr); o[K.dt]=g(C.dt); o[K.dtcode]=g(C.dtcode); o[K.kva]=kvaNum(g(C.kva)); o[K.inst]=regDate(g(C.inst));
    o[K.lat]=g(C.lat); o[K.lon]=g(C.lon); o[K.rstat]=g(C.rstat); o[K.srno]=g(C.srno); o[K.srdate]=regDate(g(C.srdate));
    o[K.disp]=regDate(g(C.disp)); o[K.svc]=g(C.svc); o[K.dock]=g(C.dock); o[K.recv]=g(C.recv); o[K.recvdate]=regDate(g(C.recvdate));
    o[K.repl]=g(C.repl); o[K.remby]=g(C.remby); o[K.remsup]=g(C.remsup); o[K.remdate]=regDate(g(C.remdate));
    o[K.replby]=g(C.replby); o[K.replsup]=g(C.replsup); o[K.repldate]=regDate(g(C.repldate));
    const rm=g(C.remarks), fin=g(C.final); o[K.remarks]=rm; o[X.final]=fin;
    if(NG){ ['phase','desc','amr','issue','final','wdc','sr2','dispatch','remfor1','remfor2','blankc','partial','vendor'].forEach(k=>{o[X[k]]=g(XC[k]);}); o[X.sr2date]=regDate(g(XC.sr2date)); }
    if(o[K.region]) cnt[o[K.region]]=(cnt[o[K.region]]||0)+1;
    rows.push(o);
  });
  const region=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(x=>x[0])[0]||'';
  rows.forEach(o=>{if(!o[K.region]) o[K.region]=region;});
  return {rows,region};
}
/* breakdown records against a register: update the meter's latest row, add only when removal is required */
function applyBD(rows,flags,recs,st){
  const idx=new Map(); rows.forEach((r,i)=>idx.set(up(r[K.meter]),i));
  let max=0; rows.forEach(o=>{const n=parseInt(o[K.sr],10); if(!isNaN(n)&&n>max) max=n;}); if(!max) max=rows.length;
  recs.forEach(o=>{
    const m=up(o[K.meter]); const i=idx.get(m);
    if(i===undefined){
      if(o[K.rstat]!=='Removal Required') return;
      max++; o[K.sr]=max; rows.push(o); flags.push('new'); idx.set(m,rows.length-1); st.added++; return;
    }
    const r=rows[i]; const bd=String(o[K.remarks]||'').trim();
    if(bd&&String(r[K.remarks]).toLowerCase().includes(bd.toLowerCase())){st.dup++;return;}
    if(o[K.rstat]&&String(r[K.rstat]).trim()===''&&String(r[K.remdate]).trim()==='') r[K.rstat]=o[K.rstat];
    r[K.remarks]=joinRemarks(r[K.remarks],bd); fillBlank(r,o); if(flags[i]!=='new') flags[i]='upd'; st.updated++;
  });
}
/*ENDCORE*/

/* ---------- UI ---------- */
const state={files:[],master:null,regs:{},db:null,useDb:true,off:new Set(),dbHit:0,remBy:'',replBy:'',result:null,active:'Breakdown'};
const $=id=>document.getElementById(id);
const msg=(t,err)=>{const m=$('msg');m.textContent=t||'';m.className=err?'err':'';};

/* Own CSV reader. SheetJS merged several rows into one when a quoted field ended with a stray quote
   (for example "NSP- SIM Deactivated"" ), which dropped 42 of 178 rows. This reader recovers from that case. */
function csvRecords(text,tolerant){
  const out=[]; let row=[],f='',q=false,i=0; const n=text.length;
  if(text.charCodeAt(0)===0xFEFF) i=1;
  const endField=()=>{row.push(f); f='';};
  const endRow=()=>{endField(); out.push(row); row=[];};
  for(;i<n;i++){
    const c=text[i];
    if(q){
      if(c==='"'){
        const d=text[i+1];
        if(d==='"'){
          const e=text[i+2];
          if(tolerant&&(e===','||e==='\n'||e==='\r'||e===undefined)){ q=false; i++; } /* stray quote before the delimiter: ignore it and close the field */
          else { f+='"'; i++; }
        } else q=false;
      } else f+=c;
    } else if(c==='"'&&f==='') q=true;
    else if(c===',') endField();
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&text[i+1]==='\n') i++; endRow(); }
    else f+=c;
  }
  if(f!==''||row.length) endRow();
  return out.filter(r=>r.some(x=>String(x).trim()!==''));
}
function csvToAoa(text){
  let a=csvRecords(text,false); if(!a.length) return a;
  /* every data row has the same number of fields; a different count means a stray quote merged or split fields, so read it again with recovery */
  if(new Set(a.slice(1).map(r=>r.length)).size>1) a=csvRecords(text,true);
  a.ragged=new Set(a.slice(1).map(r=>r.length)).size>1; /* still uneven after recovery: warn the person */
  return a;
}
function csvToObjects(text){
  const a=csvToAoa(text); if(!a.length) return [];
  const seen={}; const hdr=a[0].map(x=>{x=String(x).trim(); if(x==='') return x; const k=seen[x]=(seen[x]===undefined?0:seen[x]+1); return k?x+'_'+k:x;});
  const rows=a.slice(1).map(r=>{const o={}; hdr.forEach((h,j)=>{ if(h!=='') o[h]=r[j]===undefined?'':r[j]; }); return o;});
  rows.ragged=a.ragged; return rows;
}
function decodeText(buf){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){return new TextDecoder('windows-1252').decode(buf);}
}
async function setRegister(file){
  try{
    const p=parseRegister(csvToAoa(decodeText(await file.arrayBuffer())));
    if(!p.rows.length||!p.region){msg('No meters or region found in '+file.name+'.',true);return;}
    state.regs[p.region]={name:file.name,rows:p.rows}; recompute();
  }catch(e){msg('Could not read '+file.name+': '+(e&&e.message?e.message:'unknown error')+'.',true);}
}
async function readCsvLike(file){
  const buf=await file.arrayBuffer();
  const ext=file.name.split('.').pop().toLowerCase();
  if(ext==='csv') return csvToObjects(decodeText(buf));
  const wb=XLSX.read(buf,{type:'array',raw:true});
  const ws=wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws,{defval:'',raw:true});
}
async function addFiles(list){
  for(const f of list){
    try{
      const rows=await readCsvLike(f); const c=classify(rows);
      state.files.push({name:f.name,total:rows.length,skipped:c.skipped,out:c.out,ragged:!!rows.ragged});
    }catch(e){msg('Could not read '+f.name+'. Check that it is a CSV or Excel file.',true);}
  }
  recompute();
}
async function setMaster(file){
  try{
    const buf=await file.arrayBuffer(); const wb=XLSX.read(buf,{type:'array'});
    const sheets={}; const ignored=[];
    const regs={};
    wb.SheetNames.forEach(n=>{
      const k=sheetKind(n);
      if(!k){
        /* any other sheet (NAGPUR, PUNE, ...) is an earlier region register: keep it so the export still has it */
        try{
          const p=parseRegister(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false}));
          if(p.rows.length){ regs[(p.region||n.trim().toUpperCase())]={name:file.name+' ('+n+')',rows:p.rows,src:'master'}; return; }
        }catch(e){}
        ignored.push(n); return;
      }
      sheets[k]=(k==='Breakdown'?readBreakdownRows:readMasterRows)(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false}));
    });
    if(!Object.keys(sheets).length&&!Object.keys(regs).length){msg('No sheet named Breakdown, Removal or Reinstallation was found in '+file.name+'.',true);return;}
    Object.keys(state.regs).forEach(k=>{if(state.regs[k].src==='master') delete state.regs[k];});
    Object.keys(regs).forEach(k=>{if(!state.regs[k]) state.regs[k]=regs[k];});
    state.master={name:file.name,sheets,ignored};
    recompute();
  }catch(e){msg('Could not read '+file.name+'.',true);}
}
async function setDb(file){
  msg('Reading '+file.name+' ('+(file.size/1048576).toFixed(1)+' MB). This takes a few seconds.');
  await new Promise(r=>setTimeout(r,30));
  try{
    const buf=await file.arrayBuffer();
    const names=XLSX.read(buf,{type:'array',bookSheets:true}).SheetNames;
    const pick=names.find(n=>/track/i.test(n)&&/mdas/i.test(n))||names.find(n=>/mdas/i.test(n))||names.find(n=>/database/i.test(n));
    if(!pick){msg('No "Internal RMR Tracking_MDAS" or "Database" sheet found in '+file.name+'.',true);return;}
    const wb=XLSX.read(buf,{type:'array',sheets:[pick],dense:true});
    const aoa=XLSX.utils.sheet_to_json(wb.Sheets[pick],{header:1,raw:true,defval:''});
    const db=parseDb(aoa); db.name=file.name; db.sheet=pick;
    state.db=db; state.off=new Set(); recompute();
  }catch(e){msg('Could not read the meter database: '+(e&&e.message?e.message:'unknown error')+'.',true);}
}
function recompute(){
  const raw={Breakdown:[],Removal:[],Reinstallation:[]};
  state.files.forEach(f=>RAW.forEach(x=>raw[x].push(...f.out[x])));
  const built=buildAll(raw,{remBy:state.remBy.trim(),replBy:state.replBy.trim()});
  state.dbHit=0;
  if(state.db){ RAW.forEach(x=>{state.dbHit+=enrich(built[x],state.db,x);}); }
  const mst=state.master?state.master.sheets:{};
  const bdCsv=built.Breakdown;
  const res={};
  res.Breakdown=merge(mst.Breakdown||[],built.Breakdown);
  const changes=res.Breakdown.log.map(e=>Object.assign({sheet:'Breakdown'},e));
  { const un=built.Breakdown.filter(o=>!o[X.main]); const cnt={}; un.forEach(o=>{const k=(o.txt||'(no remark)').replace(/\s+/g,' ').trim(); cnt[k]=(cnt[k]||0)+1;});
    state.rmk={total:built.Breakdown.length,unmatched:un.length,top:Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,8)}; }
  let regNames=FIXED.concat(Object.keys(state.regs).filter(n=>!FIXED.includes(n)));
  const owner=new Map(); regNames.forEach(n=>((state.regs[n]||{rows:[]}).rows).forEach(o=>{const m=up(o[K.meter]); if(!owner.has(m)) owner.set(m,n);}));
  /* a meter that is in no register and whose region has no sheet still gets a new row: it goes to a sheet named after its region */
  const safe=r=>String(r||'').replace(/[\[\]:*?\/\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,31)||'OTHER';
  const extra=[]; built.Removal.concat(built.Reinstallation).forEach(o=>{
    if(owner.get(up(o[K.meter]))||regNames.includes(up(o[K.region]))) return;
    const n=safe(up(o[K.region])); if(!regNames.includes(n)&&!extra.includes(n)) extra.push(n); });
  regNames=regNames.concat(extra); SHEETS=BASE.concat(regNames);
  if(!SHEETS.includes(state.active)) state.active='Breakdown';
  const dest=o=>owner.get(up(o[K.meter]))||regNames.find(n=>n===up(o[K.region]))||regNames.find(n=>n===safe(up(o[K.region])));
  regNames.forEach(n=>{
    const rows=((state.regs[n]||{rows:[]}).rows).map(o=>o.slice()); const fl=rows.map(()=>'');
    const mine=x=>dest(x)===n;
    const rr=applyRR(rows,fl,built.Removal.filter(mine).map(o=>({t:'rem',o:o.slice()})).concat(built.Reinstallation.filter(mine).map(o=>({t:'inst',o:o.slice()}))),n==='NAGPUR'?[K.remsup]:[]);
    res[n]={rows:rr.rows,flags:rr.flags,existing:rr.rows.length-rr.added,added:rr.added,updated:rr.updated,dup:rr.dup,cells:rr.cells};
    rr.log.forEach(e=>changes.push(Object.assign({sheet:n},e)));
  });
  state.result=res; state.changes=changes; renderAll();
}
function renderDb(){
  const l0=$('list0'); l0.textContent='';
  if(!state.db) return;
  const li=document.createElement('li');
  const nm=document.createElement('span');nm.className='nm';nm.textContent=state.db.name;
  const tg=document.createElement('span');tg.className='tag';tg.textContent=state.db.rows.length+' meters';
  const b=document.createElement('button');b.type='button';b.textContent='\u00d7';b.setAttribute('aria-label','Remove meter database');
  b.onclick=()=>{state.db=null;recompute();};
  li.append(nm,tg,b);l0.append(li);
}
function renderLists(){
  renderDb();
  const l1=$('list1'); l1.textContent='';
  state.files.forEach((f,i)=>{
    const li=document.createElement('li');
    const nm=document.createElement('span');nm.className='nm';nm.textContent=f.name;
    const tg=document.createElement('span');tg.className='tag';
    const parts=RAW.filter(s=>f.out[s].length).map(s=>f.out[s].length+' '+s.toLowerCase());
    tg.textContent=f.total+' rows read: '+(parts.join(', ')||'no usable rows')+(f.skipped?', '+f.skipped+' skipped (no meter or job type)':'')+(f.ragged?' | WARNING: some rows have an uneven number of columns, check the file':'');
    const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Remove '+f.name);
    b.onclick=()=>{state.files.splice(i,1);recompute();};
    li.append(nm,tg,b);l1.append(li);
  });
  const l2=$('list2'); l2.textContent='';
  Object.entries(state.regs).forEach(([n,g])=>{
    const li=document.createElement('li');
    const nm=document.createElement('span');nm.className='nm';nm.textContent=g.name;
    const tg=document.createElement('span');tg.className='tag';tg.textContent=n+': '+g.rows.length+' rows';
    const b=document.createElement('button');b.type='button';b.textContent='\u00d7';b.setAttribute('aria-label','Remove register '+n);
    b.onclick=()=>{delete state.regs[n];recompute();};
    li.append(nm,tg,b);l2.append(li);
  });
  if(state.master){
    const li=document.createElement('li');
    const nm=document.createElement('span');nm.className='nm';nm.textContent=state.master.name;
    const tg=document.createElement('span');tg.className='tag';
    tg.textContent=Object.entries(state.master.sheets).map(([k,v])=>v.length+' '+(k==='RR'?'removal and reinstallation':k.toLowerCase())).join(', ');
    const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Remove existing workbook');
    b.onclick=()=>{state.master=null;Object.keys(state.regs).forEach(k=>{if(state.regs[k].src==='master') delete state.regs[k];});recompute();};
    li.append(nm,tg,b);l2.append(li);
    if(state.master.ignored.length){const n=document.createElement('div');n.className='note warn';n.textContent='Ignored sheets: '+state.master.ignored.join(', ')+'. Only the Breakdown sheet and region register sheets (NAGPUR, PUNE, ...) are used.';l2.append(n);}
  }
}
function renderTiles(){
  const t=$('tiles'); t.textContent='';
  SHEETS.forEach(s=>{
    const r=state.result[s];
    const b=document.createElement('button'); b.type='button'; b.className='tile'; b.setAttribute('role','tab');
    b.setAttribute('aria-selected',state.active===s?'true':'false');
    const l=document.createElement('div');l.className='lbl';l.textContent=s;
    const n=document.createElement('div');n.className='tot';n.textContent=r.rows.length;
    const br=document.createElement('div');br.className='brk';
    const mk=(txt,c)=>{const p=document.createElement('span');p.className='pill '+(c||'');p.textContent=txt;br.append(p);};
    mk(r.existing+' existing'); mk('+'+r.added+' new','new'); if(r.updated) mk(r.updated+' updated','upd'); if(r.dup) mk(r.dup+' duplicate'+(r.dup>1?'s':'')+' skipped','dup');
    b.append(l,n,br); b.onclick=()=>{state.active=s;renderAll();}; t.append(b);
  });
}
function renderTable(){
  const tb=$('tbl'); tb.textContent='';
  const r=state.result[state.active]; const q=$('q').value.trim().toLowerCase();
  const thead=document.createElement('thead'); const hr=document.createElement('tr');
  const V=view(state.active); V.names.forEach(c=>{const th=document.createElement('th');th.textContent=c;hr.append(th);}); thead.append(hr); tb.append(thead);
  const body=document.createElement('tbody');
    let idx=r.rows.map((o,i)=>[o,i]);
  if(q) idx=idx.filter(([o])=>o.some(c=>String(c).toLowerCase().includes(q)));
  const LIMIT=200; const shown=idx.slice(-LIMIT);
  shown.forEach(([o,i])=>{
    const tr=document.createElement('tr'); if(r.flags[i]==='new') tr.className='isnew'; else if(r.flags[i]==='upd') tr.className='isupd';
    const hl=(r.cells&&r.cells[i])||[];
    V.idx.forEach(src=>{const c=o[src]; const td=document.createElement('td'); const cl=[]; if(src===K.sr||src===K.meter||src===K.dtcode||src===K.kva) cl.push('num'); if(hl.includes(src)) cl.push('chg'); td.className=cl.join(' '); td.textContent=c; td.title=String(c); tr.append(td);});
    body.append(tr);
  });
  if(!shown.length){
    const tr=document.createElement('tr');const td=document.createElement('td');td.className='empty';td.colSpan=V.names.length;
    td.textContent=r.rows.length?'No rows match the search.':'No rows yet. Drop the FFS files above to fill this sheet.';
    tr.append(td);body.append(tr);
  }
  tb.append(body);
  $('count').textContent=q?(idx.length+' of '+r.rows.length+' rows match'):(idx.length>LIMIT?'Showing the last '+LIMIT+' of '+r.rows.length+' rows. The download has all rows.':r.rows.length+' rows');
}
function renderAll(){
  renderLists(); renderTiles(); renderTable(); renderSummary(); renderChanges();
  const any=SHEETS.some(s=>state.result[s].rows.length);
  const upd=BASE.reduce((a,s)=>a+state.result[s].updated,0);
  $('export').disabled=!any;
  const added=BASE.reduce((a,s)=>a+state.result[s].added,0);
  if(state.files.length||state.master||state.db||Object.keys(state.regs).length) msg(added+' new row'+(added===1?'':'s')+(upd?' and '+upd+' updated row'+(upd===1?'':'s'):'')+' ready to export.'+(Object.keys(state.regs).length?' Region sheets: '+Object.keys(state.regs).map(n=>n+' +'+state.result[n].added+' new, '+state.result[n].updated+' updated').join('; ')+'.':'')+(state.db&&state.files.length?' '+state.dbHit+' CSV rows matched the meter database.':''));
  else msg('');
}
/* Before / after summary per sheet. Shown on this page only, never written to the Excel file. */
function summaryRows(){
  const ch=state.changes||[]; const res=state.result||{};
  const SRC={'Breakdown file':'breakdown file','Repair file':'repair file','Installation file':'installation file','Meter database':'meter database'};
  const cnt=(sheet,c)=>{const m={}; ch.forEach(e=>{ if((!sheet||e.sheet===sheet)&&e.c===c) m[e.src]=(m[e.src]||0)+1; }); return m;};
  const fmt=m=>{const t=Object.values(m).reduce((a,b)=>a+b,0); const parts=Object.entries(m).map(([k,v])=>(SRC[k]||k)+' '+v); return t+(parts.length?' ('+parts.join(', ')+')':'');};
  const rows=SHEETS.map(n=>{const r=res[n]||{rows:[],existing:0};
    return [n, r.existing||0, fmt(cnt(n,'new')), fmt(cnt(n,'upd')), fmt(cnt(n,'dup')), r.rows.length];});
  const tot=[ 'All sheets', rows.reduce((a,r)=>a+r[1],0), fmt(cnt('', 'new')), fmt(cnt('', 'upd')), fmt(cnt('', 'dup')), rows.reduce((a,r)=>a+r[5],0) ];
  return rows.concat([tot]);
}
function renderSummary(){
  const tb=$('sum'); tb.textContent='';
  const th=document.createElement('thead'), hr=document.createElement('tr');
  ['Sheet','Rows before (already in sheet)','New rows added','Existing rows updated','Nothing changed / skipped','Total rows now'].forEach(t=>{const c=document.createElement('th'); c.textContent=t; hr.append(c);});
  th.append(hr); tb.append(th);
  const body=document.createElement('tbody');
  summaryRows().forEach((r,i,a)=>{const tr=document.createElement('tr'); if(i===a.length-1) tr.style.fontWeight='600';
    r.forEach((t,j)=>{const td=document.createElement('td'); if(j===0||j===2||j===3||j===4) td.className='det'; td.textContent=t; tr.append(td);}); body.append(tr);});
  tb.append(body);
}
function renderChanges(){
  const ch=state.changes||[]; const selS=$('chgSheet'), selT=$('chgType');
  const keep=selS.value; selS.textContent='';
  const o0=document.createElement('option'); o0.value=''; o0.textContent='All sheets'; selS.append(o0);
  SHEETS.forEach(n=>{const o=document.createElement('option'); o.value=n; o.textContent=n; selS.append(o);});
  selS.value=SHEETS.includes(keep)?keep:'';
  const fs=selS.value, ft=selT.value;
  const rows=ch.filter(e=>(!fs||e.sheet===fs)&&(!ft||e.c===ft));
  const tb=$('chg'); tb.textContent='';
  const th=document.createElement('thead'), hr=document.createElement('tr');
  ['Sheet','Source file','Change','Meter Sr. No','Details'].forEach(t=>{const c=document.createElement('th'); c.textContent=t; hr.append(c);});
  th.append(hr); tb.append(th);
  const body=document.createElement('tbody'); const LIM=500; const LB={new:'New row',upd:'Updated',dup:'Skipped (duplicate)'};
  if(!rows.length){const tr=document.createElement('tr'), td=document.createElement('td'); td.colSpan=5; td.className='empty'; td.textContent=ch.length?'No changes match this filter.':'No changes yet. Upload breakdown, repair or installation files to see what changes.'; tr.append(td); body.append(tr);}
  rows.slice(0,LIM).forEach(e=>{
    const tr=document.createElement('tr'); if(e.c==='new') tr.className='isnew'; else if(e.c==='upd') tr.className='isupd';
    [e.sheet,e.src,LB[e.c],e.meter,e.msg].forEach((t,i)=>{const td=document.createElement('td'); if(i===4) td.className='det'; td.textContent=t; tr.append(td);});
    body.append(tr);
  });
  tb.append(body);
  const st=state.rmk; $('rmkStat').textContent=st&&st.total?('Remark categories: '+(st.total-st.unmatched)+' of '+st.total+' breakdown rows matched your remark table. '+(st.unmatched?'Not matched ('+st.unmatched+'): '+st.top.map(t=>'"'+t[0].slice(0,60)+'" x'+t[1]).join('; ')+'.':'')):'';
  const n=k=>ch.filter(e=>e.c===k).length;
  $('chgCount').textContent=ch.length+' change'+(ch.length===1?'':'s')+' in total: '+n('new')+' new, '+n('upd')+' updated, '+n('dup')+' skipped as duplicates.'+(rows.length>LIM?' Showing the first '+LIM+' of '+rows.length+' matching.':'');
}
const DATEIDX=[K.inst,K.remdate,K.repldate,K.srdate,K.disp,K.recvdate,X.sr2date];
function toSerial(v){
  const m=String(v==null?'':v).trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/); if(!m) return v;
  const d=+m[1],mo=+m[2],y=+m[3]; if(mo<1||mo>12||d<1||d>31) return v;
  const t=Date.UTC(y,mo-1,d); const dt=new Date(t); if(dt.getUTCDate()!==d||dt.getUTCMonth()!==mo-1) return v;
  return Math.round((t-Date.UTC(1899,11,30))/86400000);
}
function toWorkbook(){
  const wb=XLSX.utils.book_new();
  SHEETS.forEach(s=>{
    const V=view(s);
    /* date columns are written as real Excel dates (number + dd-mm-yyyy format), not as text */
    const dcols=V.idx.map((src,i)=>DATEIDX.includes(src)?i:-1).filter(i=>i>=0);
    const ws=XLSX.utils.aoa_to_sheet([V.names].concat(state.result[s].rows.map(r=>V.idx.map((i,j)=>DATEIDX.includes(i)?toSerial(r[i]):r[i]))));
    const nrows=state.result[s].rows.length;
    dcols.forEach(c=>{ for(let r=1;r<=nrows;r++){ const cell=ws[XLSX.utils.encode_cell({r,c})]; if(cell&&cell.t==='n') cell.z='dd-mm-yyyy'; } });
    /* highlight only what changed in this run: new rows green, updated cells yellow. Colours from earlier uploads are not carried over, so they reset to normal. */
    const fillOf=rgb=>({patternType:'solid',fgColor:{rgb}});
    const paint=(r,c,rgb)=>{ const a=XLSX.utils.encode_cell({r,c}); const cell=ws[a]||(ws[a]={t:'s',v:''}); cell.s=Object.assign({},cell.s||{},{fill:fillOf(rgb)}); };
    const res=state.result[s];
    res.rows.forEach((_,i)=>{
      if(res.flags[i]==='new') V.idx.forEach((_,c)=>paint(i+1,c,'C6EFCE'));
      else if(res.flags[i]==='upd'){ const ch=(res.cells&&res.cells[i])||[]; V.idx.forEach((src,c)=>{ if(ch.includes(src)) paint(i+1,c,'FFEB9C'); }); }
    });
    ws['!cols']=V.idx.map((src,i)=>({wch:src===K.remarks?60:src===X.final?28:(src===K.sub||src===K.fdr||src===K.dt||src===K.circle||src===K.div?26:Math.max(12,Math.min(24,V.names[i].length+2)))}));
    XLSX.utils.book_append_sheet(wb,ws,s);
  });
  return wb;
}
async function doExport(){
  const d=new Date(); const stamp=d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate());
  const base=state.master?state.master.name.replace(/\.[^.]+$/,'').replace(/_updated_\d+$/,''):'AGDT_Meter_Tracker';
  const filename=base+'_updated_'+stamp+'.xlsx';
  const bytes=XLSX.write(toWorkbook(),{bookType:'xlsx',type:'array'});
  const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  let dl=null; try{ dl=(typeof claude!=='undefined')?await claude.use('downloads'):null; }catch(e){}
  if(dl){
    try{ await dl.save({filename,data:blob}); msg('Saved '+filename+'.'); return; }
    catch(e1){ try{ await dl.save({filename,data:new Uint8Array(bytes)}); msg('Saved '+filename+'.'); return; }
    catch(e2){ msg('The download was cancelled or refused. Press the button again to retry.',true); return; } }
  }
  try{
    const u=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=u; a.download=filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),5000);
    msg('Download started: '+filename+'. If nothing was saved, your browser blocked it. Use Copy sheet as TSV instead.');
  }catch(e){ msg('The browser blocked the download. Use Copy sheet as TSV and paste into Excel at A1.',true); }
}
async function doCopy(){
  const r=state.result[state.active];
  const V=view(state.active); const tsv=[V.names].concat(r.rows.map(x=>V.idx.map(i=>x[i]))).map(row=>row.map(c=>String(c).replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n');
  try{await navigator.clipboard.writeText(tsv);msg('Copied '+r.rows.length+' rows from '+state.active+'. Paste into Excel at A1.');}
  catch(e){msg('Copy was blocked by the browser.',true);}
}
function wireDrop(id,inputId,handler){
  const d=$(id),inp=$(inputId);
  ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('over');}));
  ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('over');}));
  d.addEventListener('drop',e=>handler([...e.dataTransfer.files]));
  d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inp.click();}});
  inp.addEventListener('change',()=>{handler([...inp.files]);inp.value='';});
}
wireDrop('drop0','f0',fs=>{if(fs[0]) setDb(fs[0]);});
wireDrop('drop1','f1',fs=>addFiles(fs));
wireDrop('drop2','f2',fs=>{fs.forEach(f=>{if(/\.csv$/i.test(f.name)) setRegister(f); else setMaster(f);});});
$('remBy').addEventListener('input',e=>{state.remBy=e.target.value;recompute();});
$('replBy').addEventListener('input',e=>{state.replBy=e.target.value;recompute();});
$('q').addEventListener('input',renderTable);
$('chgSheet').addEventListener('change',renderChanges);
$('chgType').addEventListener('change',renderChanges);
$('export').addEventListener('click',doExport);
$('copy').addEventListener('click',doCopy);
if(typeof XLSX==='undefined'){msg('The spreadsheet library did not load. Reload the page and check your connection.',true);}
else recompute();
