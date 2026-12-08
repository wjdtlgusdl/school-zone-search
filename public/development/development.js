function validLabel(p){return Number.isFinite(p.label_lat)&&Number.isFinite(p.label_lng)&&Math.abs(p.label_lat)<=90&&Math.abs(p.label_lng)<=180}function ensureLabel(f){const p=f.properties||{},g=f.geometry;if(validLabel(p))return true;const r=g?.type==='Polygon'?g.coordinates[0]:g?.type==='MultiPolygon'?g.coordinates[0]?.[0]:g?.type==='Point'?[g.coordinates]:[];if(!r?.length||!r.every(c=>Number.isFinite(c[0])&&Number.isFinite(c[1])))return false;p.label_lng=(Math.min(...r.map(c=>c[0]))+Math.max(...r.map(c=>c[0])))/2;p.label_lat=(Math.min(...r.map(c=>c[1]))+Math.max(...r.map(c=>c[1])))/2;return validLabel(p)}

let developmentPlanData=null;
async function loadDevelopmentPlan(){
 if(developmentPlanData)return developmentPlanData;
 try{const r=await fetch('./data/development-plan-2026.json');if(!r.ok)throw Error('개발계획 자료 로드 실패');developmentPlanData=await r.json();return developmentPlanData}
 catch(e){console.error(e);return null}
}
function developmentPlanPanel(p){
 clearHighlights();const name=p.zoneName||p.displayName||'개발사업지구',key=(p.city||'')+'|'+name;
 panel(esc(name),`<div class="eyebrow">${esc(p.city||'')} · 개발사업지구</div><p>중장기배치계획의 공동주택 정보를 불러오는 중입니다.</p>`);
 loadDevelopmentPlan().then(data=>{
  const box=data?.districts?.[key];
  if(!box?.length){panel(esc(name),`<div class="eyebrow">${esc(p.city||'')} · 개발사업지구</div><p class="source">중장기배치계획 개발계획 시트에서 명칭을 확인해 연결한 공동주택 자료가 없습니다. 미연결 지구는 0명으로 처리하지 않았습니다.</p>`);return}
  const total=field=>box.every(x=>Number.isFinite(x[field]))?box.reduce((a,x)=>a+x[field],0).toLocaleString('ko-KR'):'일부 미확인';
  const field=(label,value)=>`<div style="margin:5px 0"><b>${label}</b><br>${esc(value===null||value===undefined||value===''?'자료 없음':String(value))}</div>`;
  const rows=box.map((x,i)=>`<details style="margin:8px 0;padding:10px;border:1px solid #d5dce6;border-radius:8px"><summary style="cursor:pointer;font-weight:700">${esc(x.apartment)} <small style="font-weight:400">(${esc(x.moveIn||'입주시기 미확인')})</small></summary><div style="padding-top:8px;font-size:13px">${field('원본 지구명',x.zone)}${field('입주시기',x.moveIn)}${field('세대수',x.households===null?'자료 없음':x.households.toLocaleString('ko-KR')+'세대')}${field('초등 추정 학생수',x.elementaryStudents===null?'자료 없음':x.elementaryStudents.toLocaleString('ko-KR')+'명')}${field('초등 배치예정교',x.elementarySchool)}${field('중등 추정 학생수',x.middleStudents===null?'자료 없음':x.middleStudents.toLocaleString('ko-KR')+'명')}${field('중학군(구)',x.middleZone)}${field('중등 학교현황',x.middleSchools)}</div></details>`).join('');
  panel(esc(name),`<div class="eyebrow">${esc(p.city||'')} · 2026년 3월 중장기배치계획</div><p><b>연결 공동주택 ${box.length}건</b></p><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;text-align:center"><div style="padding:8px 3px;background:#eff6ff;border-radius:8px"><small>세대수</small><br><b>${total('households')}</b></div><div style="padding:8px 3px;background:#eff6ff;border-radius:8px"><small>초등 추정</small><br><b>${total('elementaryStudents')}</b></div><div style="padding:8px 3px;background:#eff6ff;border-radius:8px"><small>중등 추정</small><br><b>${total('middleStudents')}</b></div></div><p class="source">사업지구에 연결된 원본 행의 단순 합계입니다. 기입주·입주예정이 함께 포함될 수 있으며, 중복·변경계획을 확정 검증한 순증 학생수는 아닙니다.</p><div style="max-height:55vh;overflow-y:auto">${rows}</div><p class="source">자료: 화성·오산 중등 중장기배치계획(2026년 3월), 개발계획 시트</p>`);
 });
}

const kindergartenZoneColors={'화성1권역':'#e11d48','화성2권역':'#ea580c','화성3권역':'#ca8a04','화성4권역':'#65a30d','화성5권역':'#059669','화성6권역':'#0d9488','화성7권역':'#0891b2','화성8권역':'#0284c7','화성9권역':'#2563eb','화성10권역':'#4f46e5','화성11권역':'#7c3aed','화성12권역':'#c026d3','오산1권역':'#db2777','오산2권역':'#b45309','오산3권역':'#4d7c0f','오산4권역':'#475569'};
const state={map:null,schoolOverlays:[],closedSchoolOverlays:[],closedSchoolRecords:[],plannedSchoolOverlays:[],plannedKindergartenOverlays:[],scheduledSchoolOverlays:[],blockLabelOverlays:[],polys:[],kindergartenZones:[],districts:[],searchItems:[],boundsByCity:{전체:null,화성:null,오산:null},city:'전체',selectedDistricts:null,focusDistrict:null,focusTarget:null};
const measure={active:false,points:[],lines:[],dots:[],labels:[],markerInteractionUntil:0};
function distanceMeters(a,b){const rad=Math.PI/180,lat1=a.lat*rad,lat2=b.lat*rad,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad;const h=Math.sin(dlat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dlng/2)**2;return 6371008.8*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)))}
function measureFmt(m){return m>=1000?(m/1000).toFixed(2)+' km':Math.round(m).toLocaleString('ko-KR')+' m'}
function measureClearGraphics(){for(const x of [...measure.lines,...measure.dots,...measure.labels])x.setMap(null);measure.lines=[];measure.dots=[];measure.labels=[]}
function measureRefresh(){measureClearGraphics();let total=0;const rows=[];for(let i=0;i<measure.points.length;i++){const a=measure.points[i];const pos=new kakao.maps.LatLng(a.lat,a.lng);measure.dots.push(new kakao.maps.CustomOverlay({map:state.map,position:pos,content:`<span class="measure-dot">${i+1}</span>`,xAnchor:.5,yAnchor:.5,zIndex:30}));if(i){const b=measure.points[i-1],d=distanceMeters(b,a);total+=d;rows.push(`<div>${i}. ${esc(b.name)} → ${esc(a.name)} <b>${measureFmt(d)}</b></div>`);measure.lines.push(new kakao.maps.Polyline({map:state.map,path:[new kakao.maps.LatLng(b.lat,b.lng),pos],strokeWeight:4,strokeColor:'#e11d48',strokeOpacity:.9,zIndex:25}));}}const out=document.getElementById('measureResults');if(out)out.innerHTML=`<strong>총 직선거리: ${measureFmt(total)}</strong><p>${measure.points.length}개 지점 선택</p>${rows.join('')||'<p>지도 또는 학교 마커를 클릭하세요.</p>'}`;document.getElementById('measureUndo').disabled=!measure.points.length;document.getElementById('measureReset').disabled=!measure.points.length}
function measureAdd(lat,lng,name){if(!measure.active||!Number.isFinite(lat)||!Number.isFinite(lng))return;measure.points.push({lat,lng,name:name||`지점 ${measure.points.length+1}`});measureRefresh()}
function measureToggle(force){measure.active=typeof force==='boolean'?force:!measure.active;document.getElementById('measureTools').hidden=!measure.active;const btn=document.getElementById('measureToggle');btn.classList.toggle('active',measure.active);btn.setAttribute('aria-pressed',String(measure.active));btn.textContent=measure.active?'📏 측정 종료':'📏 거리 측정';if(!measure.active){measure.points=[];measureClearGraphics()}else measureRefresh()}
function markMarkerInteraction(){if(measure.active)measure.markerInteractionUntil=performance.now()+700}
function guardMarkerInteraction(el){el.addEventListener('pointerdown',markMarkerInteraction,true);el.addEventListener('touchstart',markMarkerInteraction,{capture:true,passive:true});el.addEventListener('click',markMarkerInteraction,true)}
function initMeasure(){document.getElementById('measureToggle').onclick=()=>measureToggle();document.getElementById('measureUndo').onclick=()=>{measure.points.pop();measureRefresh()};document.getElementById('measureReset').onclick=()=>{measure.points=[];measureRefresh()};kakao.maps.event.addListener(state.map,'click',e=>{if(measure.active&&performance.now()>measure.markerInteractionUntil)measureAdd(e.latLng.getLat(),e.latLng.getLng())})}
function measureSchoolClick(item){if(!measure.active)return false;const s=item.school||{},p=item.feature?.properties||{};const lat=Number.isFinite(s.lat)?s.lat:Number.isFinite(p.label_lat)?p.label_lat:Number.isFinite(p.label_lng)?null:null;const lng=Number.isFinite(s.lng)?s.lng:Number.isFinite(p.label_lng)?p.label_lng:null;if(lat!==null&&lng!==null)measureAdd(lat,lng,s.name||p.school_name||p.kindergarten_name||p.label||'학교');return true}
function loadKakao(){return new Promise((res,rej)=>{if(window.kakao?.maps)return kakao.maps.load(res);const key=window.MAP_CONFIG?.kakaoJavaScriptKey;if(!key)return rej(new Error('map-config.js의 카카오 JavaScript 키를 확인하세요.'));const s=document.createElement('script');s.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`;s.onload=()=>kakao.maps.load(res);s.onerror=()=>rej(new Error('카카오맵 SDK 로드 실패'));document.head.appendChild(s);});}
const esc=(s='')=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initialLegendHtml=document.getElementById('panel').innerHTML;
function restoreLegend(){const el=document.getElementById('panel');el.innerHTML=initialLegendHtml;el.classList.remove('open');document.querySelector('main')?.classList.remove('panel-collapsed');if(state.map)requestAnimationFrame(()=>state.map.relayout())}
function panel(title,html,open=true){const el=document.getElementById('panel');el.innerHTML=`<button class="panel-close" type="button" aria-label="범례로 돌아가기">×</button><h2>${title}</h2><div class="info">${html}</div>`;el.querySelector('.panel-close').onclick=restoreLegend;if(open){el.classList.add('open');document.querySelector('main')?.classList.remove('panel-collapsed');if(state.map)requestAnimationFrame(()=>state.map.relayout())}}
function coordsToPaths(coords){return coords.map(r=>r.map(([lng,lat])=>new kakao.maps.LatLng(lat,lng)))}
function clearHighlights(){for(const x of [...state.schoolOverlays,...state.closedSchoolOverlays])x.el.classList.remove('highlight');for(const x of state.plannedSchoolOverlays){x.el.classList.remove('highlight');for(const poly of x.polys||[])poly.setOptions(x.base)}for(const x of state.plannedKindergartenOverlays)x.el.classList.remove('highlight');for(const x of state.scheduledSchoolOverlays){x.el.classList.remove('highlight');for(const poly of x.polys||[])poly.setOptions(x.base)}for(const x of state.polys)x.poly.setOptions(x.base)}
function districtPanel(p){developmentPlanPanel(p)}
function blockPanel(p){clearHighlights();panel(esc(p.blockName||p.displayName||'개발블록'),`<div class="eyebrow">${esc(p.city||'')}${p.district?` · ${esc(p.district)}`:''}</div><span class="tag">${esc(p.blockType||'개발블록')}</span><p><b>사업지구</b><br>${esc(p.zoneName||p.district||'')}</p><p><b>입주일</b><br>${esc(p.moveInDate||'자료 없음')}</p><p class="source">${esc(p.source||'공식 공간정보')} · 중장기배치계획 포함 여부와 관계없이 표시</p>`)}
function kindergartenInfoHtml(k){
  if(!k)return '<p class="muted">2026년 유치원 현황자료에 해당 시설의 수치가 없습니다.</p>';
  const line=(name,value,unit='')=>`<p><b>${esc(name)}</b><br>${esc(value===undefined||value===null||value===''?'자료 없음':String(value)+unit)}</p>`;
  const fields=['취학권역','행정동','설립유형','개원일자','일반 학급 (인가)','특수 (인가)','총계 (인가)','인가정원','편성 학급 (일반)','편성 학급 (특수)','총계 (편성)','편성정원','현원 (일반)','현원 (특수)','현원 (총계)','충족률 (편성대비)','충족률 (인가대비)'];
  return fields.map(key=>line(key==='취학권역'?'취학권역':key,key==='취학권역'&&k[key]&&!String(k[key]).endsWith('권역')?k[key]+'권역':k[key])).join('');
}

let elementary2026 = Object.create(null);
fetch('./data/elementary-2026.json').then(r=>{if(!r.ok)throw new Error('초등학교 2026 현황 파일 없음');return r.json()}).then(data=>{for(const rec of data.schools||[]){const key=rec.city+'|'+rec.name;if(!elementary2026[key])elementary2026[key]=rec;}}).catch(err=>console.warn('초등학교 현황을 불러오지 못했습니다:',err));
function elementary2026Html(s){
 if(s.type!=='초등학교')return '';
 const r=elementary2026[(s.city||'')+'|'+(s.name||'')];
 if(!r)return '<div class="notice">2026학년도 초등학교 학급편성 자료가 연결되지 않았습니다.</div>';
 const val=(v,suffix='')=>v===null||v===undefined?'자료 없음':esc(String(v))+suffix;
 const table=(grades)=>'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr><th>학년</th><th>학급수</th><th>학생수</th><th>학급당 인원</th></tr></thead><tbody>'+(grades||[]).map(g=>'<tr><td>'+g.grade+'학년</td><td>'+val(g.classes)+'</td><td>'+val(g.students)+'</td><td>'+val(g.perClass)+'</td></tr>').join('')+'</tbody></table></div>';
 const section=(label,v)=>'<div style="margin-top:12px;padding-top:8px;border-top:1px solid #ddd"><p><b>'+label+'</b></p>'+(v?'<p>학급 '+val(v.classes,'학급')+' · 학생 '+val(v.students,'명')+' · 학급당 '+val(v.perClass,'명')+'</p>'+table(v.grades):'<p class="muted">자료 없음</p>')+'</div>';
 return '<div class="elementary-stats-2026"><p><b>2026학년도 학년말 학급편성 현황</b></p>'+section('일반', {classes:r.totalClasses,students:r.totalStudents,perClass:r.average,grades:r.grades})+
 section('특수',r.special)+section('특별',r.extra)+
 '<p style="margin-top:10px"><b>보유 보통교실 수</b> '+val(r.regularClassrooms,'실')+'</p>'+
 '<p class="muted" style="font-size:11px">출처: 초등 학급 본편성, 2026학년말 기준. 특수교육대상학생은 일반학급과 특수학급 학생수에 중복 포함될 수 있으므로 구분별 학생수를 합산하지 않습니다. 원본 빈칸은 자료 없음으로 표시합니다.</p></div>';
}

// 2022~2026 초등학교 학생수·학급수 추이 (자료가 없는 연도는 연결하지 않음)
let elementaryTrend=Object.create(null);
let elementaryTrendReady=false;
let elementaryTrendLoading=null;
function loadElementaryTrend(){
 if(elementaryTrendReady)return Promise.resolve();
 if(elementaryTrendLoading)return elementaryTrendLoading;
 elementaryTrendLoading=fetch('./data/elementary-trend-2022-2026.json').then(r=>{
  if(!r.ok)throw new Error('5개년 추이 자료를 불러오지 못했습니다.');return r.json();
 }).then(data=>{elementaryTrend=data.schools||Object.create(null);elementaryTrendReady=true;}).finally(()=>{elementaryTrendLoading=null});
 return elementaryTrendLoading;
}
function trendChartHtml(years,records,field,label,unit){
 const values=years.map(y=>records[y]&&Number.isFinite(records[y][field])?records[y][field]:null);
 const valid=values.filter(v=>v!==null);
 if(!valid.length)return '<p class="muted">'+label+' 자료가 없습니다.</p>';
 const min=Math.min(...valid),max=Math.max(...valid),range=Math.max(1,max-min);
 const w=340,h=172,left=42,right=14,top=18,bottom=34,pw=w-left-right,ph=h-top-bottom;
 const xy=i=>[left+i*pw/(years.length-1),top+(max-values[i])/range*ph];
 const grid=[0,.5,1].map(f=>{const y=top+ph*f,v=Math.round(max-(max-min)*f);return '<line x1="'+left+'" y1="'+y+'" x2="'+(w-right)+'" y2="'+y+'" stroke="#e5e7eb"/><text x="'+(left-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" fill="#64748b">'+v.toLocaleString()+'</text>';}).join('');
 let segments=[],segment=[];
 values.forEach((v,i)=>{if(v===null){if(segment.length>1)segments.push(segment);segment=[];}else segment.push(xy(i).join(','));});
 if(segment.length>1)segments.push(segment);
 const lines=segments.map(p=>'<polyline points="'+p.join(' ')+'" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>').join('');
 const dots=values.map((v,i)=>{if(v===null)return '';const [x,y]=xy(i);return '<circle cx="'+x+'" cy="'+y+'" r="4.5" fill="#2563eb" stroke="white" stroke-width="1.5"><title>'+years[i]+'년: '+v.toLocaleString()+' '+unit+'</title></circle><circle cx="'+x+'" cy="'+y+'" r="13" fill="transparent" tabindex="0" role="img" aria-label="'+years[i]+'년 '+v.toLocaleString()+unit+'"><title>'+years[i]+'년: '+v.toLocaleString()+' '+unit+'</title></circle>';}).join('');
 const ticks=years.map((year,i)=>'<text x="'+(left+i*pw/(years.length-1))+'" y="'+(h-12)+'" text-anchor="middle" font-size="11" fill="#475569">'+year+'</text>').join('');
 return '<div class="trend-chart" style="margin:14px 0 22px"><b>'+label+'</b><svg viewBox="0 0 '+w+' '+h+'" style="width:100%;height:auto;display:block;overflow:visible" aria-label="'+label+' 2022년부터 2026년까지 꺾은선 그래프">'+grid+lines+dots+ticks+'</svg><div style="display:flex;flex-wrap:wrap;gap:5px 10px;font-size:11px;color:#475569">'+years.map((y,i)=>'<span>'+y+': '+(values[i]===null?'자료 없음':values[i].toLocaleString()+unit)+'</span>').join('')+'</div></div>';
}
function elementaryTrendHtml(s){
 const years=['2022','2023','2024','2025','2026'];
 const data=elementaryTrend[(s.city||'')+'|'+(s.name||'')];
 if(!data)return '<p class="muted">이 학교의 5개년 자료가 연결되지 않았습니다.</p>';
 return '<div style="margin-top:8px"><p class="muted" style="font-size:12px">그래프의 점에 마우스를 올리면 해당 연도의 수치를 확인할 수 있습니다.</p>'+
 trendChartHtml(years,data,'students','전체 학생수','명')+
 trendChartHtml(years,data,'classes','전체 학급수','학급')+
 '<p class="muted" style="font-size:11px">2022~2025: 경기도교육청 학교현황 JSON의 학생수(계)·학급수(계). 2026: 초등 학급 본편성 자료의 일반 학생수 및 일반·특수·특별 학급수 합계. 집계 기준과 조사 시점은 연도별로 다를 수 있습니다. 자료 누락은 0으로 표시하지 않습니다.</p></div>';
}
function enableElementaryTrendPage(s){
 const el=document.getElementById('panel');if(!el)return;
 const info=el.querySelector('.info');const close=el.querySelector('.panel-close');
 if(!info||!close)return;
 const original=info.innerHTML;
 const btn=document.createElement('button');btn.type='button';btn.className='panel-trend-toggle';btn.setAttribute('aria-label','5개년 추이 보기');btn.title='5개년 추이 보기';btn.textContent='›';
 btn.style.cssText='position:absolute;right:44px;top:12px;z-index:2;min-width:30px;min-height:30px;border:1px solid #cbd5e1;border-radius:6px;background:white;color:#334155;font-size:24px;line-height:24px;cursor:pointer';
 el.style.position='relative';close.style.display='block';const heading=el.querySelector('h2');if(heading)heading.style.paddingRight='78px';btn.style.right='56px';close.parentNode.insertBefore(btn,close);
 let page=0;
 btn.onclick=()=>{
  if(page===1){page=0;btn.textContent='›';btn.title='5개년 추이 보기';btn.setAttribute('aria-label','5개년 추이 보기');info.innerHTML=original;return;}
  page=1;btn.textContent='‹';btn.title='학교 상세정보로 돌아가기';btn.setAttribute('aria-label','학교 상세정보로 돌아가기');
  info.innerHTML='<p class="muted">5개년 자료를 불러오는 중입니다.</p>';
  loadElementaryTrend().then(()=>{if(page===1&&el.contains(btn))info.innerHTML=elementaryTrendHtml(s);}).catch(err=>{if(page===1&&el.contains(btn))info.innerHTML='<p class="muted">'+esc(err.message)+'</p>';});
 };
}


// 중학교 2026학년도 본편성 및 2022~2026 추이
let middle2026=Object.create(null),middleTrend=Object.create(null),middleTrendLoading=null;
fetch('./data/middle-2026.json').then(r=>{if(!r.ok)throw Error('중학교 2026 현황 자료 없음');return r.json()}).then(d=>{middle2026=d.schools||Object.create(null)}).catch(e=>console.warn(e));
function middle2026Html(s){
 if(s.type!=='중학교')return '';
 const r=middle2026[(s.city||'')+'|'+(s.name||'')];
 if(!r)return '<div class="notice">2026학년도 중등 본편성 자료가 연결되지 않았습니다.</div>';
 const v=x=>x===null||x===undefined?'자료 없음':esc(x);
 const fmt=x=>x===null||x===undefined?'—':Number(x).toLocaleString('ko-KR');
 const part=['일반','특수','특별'].map(k=>{
   const g=r.groups[k],grades=(r.grades&&r.grades[k])||[];
   const overall='<tr style="background:#f1f5f9;font-weight:700"><td>'+k+' 전체</td><td>'+(g?fmt(g.classes):'—')+'</td><td>'+(g?fmt(g.students):'—')+'</td><td>'+(g?v(g.average):'—')+'</td></tr>';
   const details=[1,2,3].map(i=>{
     const x=grades.find(x=>x.grade===i);
     return '<tr><td style="padding-left:12px">'+i+'학년</td><td>'+(x?fmt(x.classes):'—')+'</td><td>'+(x?fmt(x.students):'—')+'</td><td>'+(x&&x.average!==null?v(x.average):'—')+'</td></tr>';
   }).join('');
   return overall+details;
 }).join('');
 return '<div class="middle-stats-2026"><p><b>2026학년도 중학교 학년말 학급편성 현황</b></p><p><b>중학군(구)</b><br>'+v(r.zone)+'</p><p><b>일반 학생수</b> '+v(r.totalStudents)+'명 · <b>전체 학급수</b> '+v(r.totalClasses)+'학급</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr><th>구분</th><th>학급수</th><th>학생수</th><th>학급당 인원</th></tr></thead><tbody>'+part+'</tbody></table></div><p class="muted" style="font-size:11px">출처: 2026학년도 중등 학급 본편성 엑셀(학년말 기준). 학생수는 일반 학생수를 기준으로 표시하며, 특수교육대상학생은 일반·특수 학생수에 중복 포함될 수 있어 합산하지 않습니다. —는 원본에 해당 값이 없는 경우입니다.</p></div>';
}
function loadMiddleTrend(){
 if(middleTrendLoading)return middleTrendLoading;
 middleTrendLoading=fetch('./data/middle-trend-2022-2026.json').then(r=>{if(!r.ok)throw Error('중학교 추이 자료 없음');return r.json()}).then(d=>{middleTrend=d.schools||Object.create(null)}).catch(e=>{middleTrendLoading=null;throw e});return middleTrendLoading;
}
function middleTrendHtml(s){
 const years=['2022','2023','2024','2025','2026'],r=middleTrend[(s.city||'')+'|'+(s.name||'')];
 if(!r)return '<p class="muted">5개년 자료가 연결되지 않았습니다.</p>';
 return '<p class="muted" style="font-size:12px">그래프 점에 마우스를 올리면 정확한 수치를 볼 수 있습니다.</p>'+trendChartHtml(years,r,'students','전체 학생수','명')+trendChartHtml(years,r,'classes','전체 학급수','학급')+'<p class="muted" style="font-size:11px">2022~2025년: 경기도교육청 학교현황 JSON 학생수(계)·학급수(계)의 괄호 앞 수치. 2026년: 중등 본편성 엑셀 일반 학생수 및 일반·특수·특별 학급수 합계. 연도별 조사 시점·집계 기준이 다를 수 있습니다. 자료 없음은 0으로 간주하지 않습니다.</p>';
}
function enableMiddleTrendPage(s){
 const el=document.getElementById('panel'),info=el?.querySelector('.info'),close=el?.querySelector('.panel-close');if(!info||!close)return;
 const original=info.innerHTML,btn=document.createElement('button');btn.type='button';btn.className='panel-trend-toggle';btn.textContent='›';btn.title='5개년 추이 보기';btn.setAttribute('aria-label',btn.title);
 btn.style.cssText='position:absolute;right:56px;top:12px;z-index:2;min-width:30px;min-height:30px;border:1px solid #cbd5e1;border-radius:6px;background:white;color:#334155;font-size:24px;line-height:24px;cursor:pointer';el.style.position='relative';const heading=el.querySelector('h2');if(heading)heading.style.paddingRight='78px';close.parentNode.insertBefore(btn,close);
 let page=0;btn.onclick=()=>{if(page){page=0;btn.textContent='›';btn.title='5개년 추이 보기';btn.setAttribute('aria-label',btn.title);info.innerHTML=original;return;}page=1;btn.textContent='‹';btn.title='학교 상세정보로 돌아가기';btn.setAttribute('aria-label',btn.title);info.innerHTML='<p class="muted">5개년 자료를 불러오는 중입니다.</p>';loadMiddleTrend().then(()=>{if(page===1&&el.contains(btn))info.innerHTML=middleTrendHtml(s)}).catch(e=>{if(page===1&&el.contains(btn))info.innerHTML='<p class="muted">'+esc(e.message)+'</p>'});};
}

// 고등학교 2026 학년별 학급편성 및 2022~2026 학생수·학급수 추이
let high2026=Object.create(null),highTrend=Object.create(null),highTrendLoading=null;
fetch('./data/high-2026.json').then(r=>{if(!r.ok)throw Error('고등학교 현황 자료 없음');return r.json()}).then(d=>{high2026=d.schools||Object.create(null)}).catch(e=>console.warn(e));
function high2026Html(s){
 if(s.type!=='고등학교')return '';
 const r=high2026[(s.city||'')+'|'+(s.name||'')];
 if(!r)return '<div class="notice">2026학년도 고등학교 본편성 자료가 연결되지 않았습니다.</div>';
 const fmt=n=>n===null||n===undefined?'—':Number(n).toLocaleString('ko-KR');
 const rows=r.grades.map(g=>'<tr><td>'+g.grade+'학년</td><td>'+fmt(g.classes)+'</td><td>'+fmt(g.students)+'</td><td>'+fmt(g.average)+'</td></tr>').join('');
 const departments=r.departments.length>1?'<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">학과별 편성 현황 ('+r.departments.length+'개 학과)</summary>'+r.departments.map(d=>'<p style="margin:8px 0 3px"><b>'+esc(d.name)+'</b></p><table style="width:100%;font-size:12px;text-align:center"><thead><tr><th>학년</th><th>학급수</th><th>학생수</th></tr></thead><tbody>'+d.grades.map(g=>'<tr><td>'+g.grade+'학년</td><td>'+fmt(g.classes)+'</td><td>'+fmt(g.students)+'</td></tr>').join('')+'</tbody></table>').join('')+'</details>':'';
 return '<div class="high-stats-2026"><p><b>2026학년도 고등학교 학급편성 현황</b></p><p><b>전체</b> '+fmt(r.totalClasses)+'학급 · '+fmt(r.totalStudents)+'명</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr><th>학년</th><th>학급수</th><th>학생수</th><th>학급당 인원</th></tr></thead><tbody>'+rows+'<tr style="font-weight:700;background:#f1f5f9"><td>합계</td><td>'+fmt(r.totalClasses)+'</td><td>'+fmt(r.totalStudents)+'</td><td>'+fmt(r.average)+'</td></tr></tbody></table></div>'+departments+'<p class="muted" style="font-size:11px">출처: 2026학년도 고등학교 학급 본편성(학교별·학과별). 학과가 여러 개인 학교는 합산하였습니다. 특수학급 자료는 해당 시트에 구분되어 있지 않아 별도 표시하지 않습니다. 0은 원본의 0입니다.</p></div>';
}
function loadHighTrend(){
 if(highTrendLoading)return highTrendLoading;
 highTrendLoading=fetch('./data/high-trend-2022-2026.json').then(r=>{if(!r.ok)throw Error('고등학교 추이 자료 없음');return r.json()}).then(d=>{highTrend=d.schools||Object.create(null)}).catch(e=>{highTrendLoading=null;throw e});return highTrendLoading;
}
function highTrendHtml(s){
 const years=['2022','2023','2024','2025','2026'],r=highTrend[(s.city||'')+'|'+(s.name||'')];
 if(!r)return '<p class="muted">5개년 자료가 연결되지 않았습니다.</p>';
 return '<p class="muted" style="font-size:12px">그래프 점에 마우스를 올리면 정확한 수치를 볼 수 있습니다.</p>'+trendChartHtml(years,r,'students','전체 학생수','명')+trendChartHtml(years,r,'classes','전체 학급수','학급')+'<p class="muted" style="font-size:11px">2022~2025년: 경기도교육청 고등학교 현황 JSON의 학생수(계)·학급수(계), 괄호 앞 수치. 2026년: 고등학교 본편성 엑셀의 학과별 학생수·편성학급 합계. 연도별 조사 시점·집계 범위가 다를 수 있으며, 자료 없음은 0으로 간주하지 않습니다.</p>';
}
function enableHighTrendPage(s){
 const el=document.getElementById('panel'),info=el?.querySelector('.info'),close=el?.querySelector('.panel-close');if(!info||!close)return;
 const original=info.innerHTML,btn=document.createElement('button');btn.type='button';btn.className='panel-trend-toggle';btn.textContent='›';btn.title='5개년 추이 보기';btn.setAttribute('aria-label',btn.title);
 btn.style.cssText='position:absolute;right:56px;top:12px;z-index:2;min-width:30px;min-height:30px;border:1px solid #cbd5e1;border-radius:6px;background:white;color:#334155;font-size:24px;line-height:24px;cursor:pointer';el.style.position='relative';const heading=el.querySelector('h2');if(heading)heading.style.paddingRight='78px';close.parentNode.insertBefore(btn,close);
 let page=0;btn.onclick=()=>{if(page){page=0;btn.textContent='›';btn.title='5개년 추이 보기';btn.setAttribute('aria-label',btn.title);info.innerHTML=original;return;}page=1;btn.textContent='‹';btn.title='학교 상세정보로 돌아가기';btn.setAttribute('aria-label',btn.title);info.innerHTML='<p class="muted">5개년 자료를 불러오는 중입니다.</p>';loadHighTrend().then(()=>{if(page===1&&el.contains(btn))info.innerHTML=highTrendHtml(s)}).catch(e=>{if(page===1&&el.contains(btn))info.innerHTML='<p class="muted">'+esc(e.message)+'</p>'});};
}

function showSchool(item){clearHighlights();item.el.classList.add('highlight');const s=item.school,k=s.kindergarten_type||'';
  const details=s.type==='유치원'?kindergartenInfoHtml(s.kindergarten_stats):'';
  panel(esc(s.name),`<span class="tag">${esc(k||s.type)}</span><p><b>주소</b><br>${esc(s.address||'')}</p>${details}${elementary2026Html(s)}${middle2026Html(s)}${high2026Html(s)}${s.status?`<p class="muted">${esc(s.status)}</p>`:''}<div class="notice">2026년 유치원 현황 CSV 기준입니다. 중장기배치계획 등 내부자료는 이 배포본에 포함하지 않았습니다.</div>`);
  if(s.type==='초등학교')enableElementaryTrendPage(s);
  if(s.type==='중학교')enableMiddleTrendPage(s);
  if(s.type==='고등학교')enableHighTrendPage(s);
}
function addPolygon(feature){const g=feature.geometry,p=feature.properties||{};let groups=g.type==='Polygon'?[g.coordinates]:g.coordinates;for(const polyCoords of groups){const paths=coordsToPaths(polyCoords),isDistrict=p.featureType==='district';const base={strokeWeight:isDistrict?3:2,strokeColor:isDistrict?'#1d4ed8':'#dc2626',strokeOpacity:.82,fillColor:isDistrict?'#60a5fa':'#fca5a5',fillOpacity:isDistrict?.06:.28};const poly=new kakao.maps.Polygon({map:state.map,path:paths,...base});kakao.maps.event.addListener(poly,'click',()=>isDistrict?districtPanel(p):blockPanel(p));const item={poly,city:p.city,base,properties:p,feature,bounds:new kakao.maps.LatLngBounds(),isDistrict};state.polys.push(item);for(const ring of paths)for(const pt of ring){item.bounds.extend(pt);state.boundsByCity.전체.extend(pt);state.boundsByCity[p.city]?.extend(pt)}if(isDistrict)state.districts.push(item);else{const labelText=p.blockName||p.displayName;if(labelText){const el=document.createElement('div');el.className='block-label';el.textContent=labelText;const overlay=new kakao.maps.CustomOverlay({map:state.map,position:new kakao.maps.LatLng((item.bounds.getSouthWest().getLat()+item.bounds.getNorthEast().getLat())/2,(item.bounds.getSouthWest().getLng()+item.bounds.getNorthEast().getLng())/2),content:el,xAnchor:.5,yAnchor:.5,zIndex:3});state.blockLabelOverlays.push({overlay,city:p.city,el,properties:p})}}}}
function kindergartenZonePanel(p){clearHighlights();const k=p.kindergarten_stats;const info=k?`<p><b>유치원 수</b><br>${esc(k['유치원 수'])}</p><p><b>총계 (인가)</b><br>${esc(k['총계 (인가)'])}</p><p><b>인가정원</b><br>${esc(k['인가정원'])}</p><p><b>총계 (편성)</b><br>${esc(k['총계 (편성)'])}</p><p><b>편성정원</b><br>${esc(k['편성정원'])}</p><p><b>현원 (총계)</b><br>${esc(k['현원 (총계)'])}</p><p><b>충족률 (편성대비)</b><br>${esc(k['충족률 (편성대비)'])}%</p><p><b>충족률 (인가대비)</b><br>${esc(k['충족률 (인가대비)'])}%</p>`:'<p>권역 현황자료 없음</p>';panel(esc(p.name||'유치원 취학권역'),`<div class="eyebrow">${esc(p.city||'')} · 유치원 취학권역</div><span class="tag">취학권역</span>${info}<p class="source">2026년 화성오산 공사립유치원현황 CSV 기준 집계. 공식 권역별 집계와 차이가 있을 수 있습니다.</p>`)}
function pointInRing(lng,lat,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if(!a||!b)continue;const xi=a[0],yi=a[1],xj=b[0],yj=b[1];if(((yi>lat)!==(yj>lat))&&(lng<(xj-xi)*(lat-yi)/((yj-yi)||1e-15)+xi))inside=!inside}return inside}
function pointInGeometry(lng,lat,g){if(!g)return false;const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];return polys.some(poly=>poly?.length&&pointInRing(lng,lat,poly[0])&&!poly.slice(1).some(h=>pointInRing(lng,lat,h)))}
function overlapChoicePanel(zoneProps,latLng){const lng=latLng.getLng(),lat=latLng.getLat();const hits=state.polys.filter(x=>x.poly.getMap()&&pointInGeometry(lng,lat,x.feature?.geometry));const blocks=hits.filter(x=>!x.isDistrict),districts=hits.filter(x=>x.isDistrict);if(!blocks.length&&!districts.length){kindergartenZonePanel(zoneProps);return}clearHighlights();panel('이 위치에서 볼 정보',`<div class="eyebrow">레이어가 겹치는 위치입니다</div><p>확인할 정보를 선택하세요.</p><div class="overlap-actions"></div>`);const box=document.querySelector('#panel .overlap-actions');const add=(label,sub,fn)=>{const b=document.createElement('button');b.type='button';b.className='search-result';b.innerHTML=`<b>${esc(label)}</b><span>${esc(sub)}</span>`;b.onclick=fn;box.appendChild(b)};for(const x of blocks)add(x.properties.blockName||x.properties.displayName||'공동주택 블록',`${x.properties.zoneName||x.properties.district||''} · 개발블록`,()=>blockPanel(x.properties));for(const x of districts)add(x.properties.zoneName||x.properties.displayName||'개발사업지구','개발사업지구',()=>districtPanel(x.properties));add(zoneProps.name||'유치원 취학권역','취학권역',()=>kindergartenZonePanel(zoneProps))}
function addKindergartenZone(feature){const p=feature.properties||{},g=feature.geometry;let groups=g.type==='Polygon'?[g.coordinates]:g.coordinates;for(const polyCoords of groups){const paths=coordsToPaths(polyCoords);const zoneColor=kindergartenZoneColors[p.name]||'#d97706';const base={strokeWeight:3,strokeColor:zoneColor,strokeOpacity:.9,strokeStyle:'dash',fillColor:zoneColor,fillOpacity:.17};const poly=new kakao.maps.Polygon({map:null,path:paths,...base});kakao.maps.event.addListener(poly,'click',e=>overlapChoicePanel(p,e.latLng));state.kindergartenZones.push({poly,city:p.city,base,feature});}}

// 폐교/폐분교: 확인된 좌표가 없으면 카카오 주소검색 성공 시에만 마커를 생성합니다.
function closedSchoolGeocode(s){return new Promise(resolve=>{if(Number.isFinite(s.lat)&&Number.isFinite(s.lng))return resolve(s);if(!window.kakao?.maps?.services?.Geocoder)return resolve(null);const geocoder=new kakao.maps.services.Geocoder();geocoder.addressSearch('경기도 '+s.address,(results,status)=>{if(status===kakao.maps.services.Status.OK&&results?.[0])resolve({...s,lat:Number(results[0].y),lng:Number(results[0].x),locationBasis:'카카오 주소검색 결과'});else{console.warn('폐교 주소 좌표 검색 실패:',s.name,s.address);resolve(null)}})})}
function showClosedSchool(s,item){clearHighlights();if(item?.el)item.el.classList.add('highlight');panel(esc(s.name),`<span class="tag">폐교</span><p><b>주소</b><br>${esc(s.address)}</p><p><b>개교일</b><br>${esc(s.opened)}</p><p><b>폐교일</b><br>${esc(s.closed)}</p><p class="source">${Number.isFinite(s.lat)&&Number.isFinite(s.lng)?'마커는 주소검색으로 확인된 위치입니다. 실제 부지 경계와 다를 수 있습니다.':'주소 좌표를 확인하지 못해 지도 마커가 표시되지 않습니다.'}</p>`)}
function addClosedSchool(s){if(!Number.isFinite(s.lat)||!Number.isFinite(s.lng))return;const el=document.createElement('div');el.className='school-dot closed-school-dot';el.title=s.name+' (폐교)';const pos=new kakao.maps.LatLng(s.lat,s.lng);const ov=new kakao.maps.CustomOverlay({map:state.map,position:pos,content:el,xAnchor:.5,yAnchor:.5,zIndex:6});const item={city:s.city,type:'폐교',overlay:ov,el,school:s,displayLat:s.lat,displayLng:s.lng};const open=e=>{e?.preventDefault?.();e?.stopPropagation?.();if(measureSchoolClick(item))return;showClosedSchool(s,item)};guardMarkerInteraction(el);el.addEventListener('click',open);state.closedSchoolOverlays.push(item)}

function addSchool(s){if(!Number.isFinite(s.lat)||!Number.isFinite(s.lng))return;const markerType=s.type==='유치원'?(s.kindergarten_type||'유치원'):s.type;const el=document.createElement('div');el.className=`school-dot ${markerType}`;el.title=s.name;const anchor=s._displayAnchor||s;const pos=new kakao.maps.LatLng(anchor.lat,anchor.lng);if(s._displayAnchor){el.style.marginLeft='12px';el.style.marginTop='-12px';el.title=`${s.name} (초등학교와 같은 위치 · 표시만 살짝 이동)`}const ov=new kakao.maps.CustomOverlay({map:state.map,position:pos,content:el,yAnchor:.5,xAnchor:.5,zIndex:s._displayAnchor?5:4});const item={type:markerType,city:s.city,overlay:ov,el,school:s,displayLat:anchor.lat,displayLng:anchor.lng};const openSchool=(e)=>{if(e){e.preventDefault?.();e.stopPropagation?.()}if(measureSchoolClick(item))return;showSchool(item)};guardMarkerInteraction(el);el.addEventListener('click',openSchool);state.schoolOverlays.push(item)}

function showPlannedSchool(item){clearHighlights();item.el.classList.add('highlight');const p=item.feature.properties||{};panel(esc(p.school_name||p.label||'미설립 학교'),`<div class="eyebrow">${esc(p.district||'송산그린시티')} · 학교용지</div><span class="tag warn">미설립</span><p><b>계획학교</b><br>${esc(p.school_name||'')}</p><p><b>표시</b><br>${esc(p.label||'')}</p><p class="source">택지개발 사업지구 학교용지 현황(2026-02-06) 및 도시계획시설 학교부지 공간정보 대조</p>`)}
function schoolPolyStyle(level,scheduled=false){const k=(level||'').startsWith('초')?'초':(level||'').startsWith('중')?'중':'고';const color=k==='초'?'#0f62fe':k==='중'?'#16803a':'#7c3aed';return{strokeWeight:scheduled?4:3,strokeColor:scheduled?'#facc15':color,strokeOpacity:1,fillColor:color,fillOpacity:scheduled?.42:.34}}
function geoPaths(geom){if(!geom)return[];const rings=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];return rings.map(poly=>poly[0].map(c=>new kakao.maps.LatLng(c[1],c[0])))}
function addPlannedSchool(feature){if(!ensureLabel(feature))return;const p=feature.properties||{},paths=geoPaths(feature.geometry);if(!paths.length)return;const el=document.createElement('div');const levelKey=(p.level||'').startsWith('초')?'초':(p.level||'').startsWith('중')?'중':(p.level||'').startsWith('고')?'고':'';el.className=`planned-school planned-${levelKey}`;el.textContent=p.label||'';el.title=`${p.school_name||p.label||''} (미설립)`;const pos=new kakao.maps.LatLng(p.label_lat,p.label_lng);const ov=new kakao.maps.CustomOverlay({map:state.map,position:pos,content:el,yAnchor:.5,xAnchor:.5,zIndex:7});const base=schoolPolyStyle(p.level,false),polys=paths.map(path=>new kakao.maps.Polygon({map:state.map,path,...base,zIndex:5}));const item={city:p.city||'화성',overlay:ov,polys,base,el,feature};const open=(e)=>{e?.preventDefault?.();e?.stopPropagation?.();if(measureSchoolClick(item))return;clearHighlights();el.classList.add('highlight');for(const poly of polys)poly.setOptions({...base,fillOpacity:.58,strokeWeight:5});showPlannedSchool(item)};guardMarkerInteraction(el);el.addEventListener('click',open);for(const poly of polys)kakao.maps.event.addListener(poly,'click',open);state.plannedSchoolOverlays.push(item);state.boundsByCity.전체.extend(pos);state.boundsByCity[item.city]?.extend(pos)}

function showPlannedKindergarten(item){clearHighlights();item.el.classList.add('highlight');const p=item.feature.properties||{},construction=p.status==='공사중',status=construction?'공사중':(p.status||'미설립'),opening=p.opening?`<p><b>개원예정</b><br>${esc(p.opening)}</p>`:'',addr=p.address?`<p><b>주소</b><br>${esc(p.address)}</p>`:'',source=esc(p.source_note||'2026 공사립유치원 현황과 도시계획시설 유치원 부지 공간정보를 위치도와 대조');panel(esc(p.kindergarten_name||p.label||'미설립 유치원'),`<div class="eyebrow">${esc(p.district||'송산그린시티')} · 유치원용지</div><span class="tag ${construction?'scheduled':'warn'}">${esc(status)} · ${esc(p.establishment||'')}</span><p><b>계획유치원</b><br>${esc(p.kindergarten_name||'')}</p><p><b>설립유형</b><br>${esc(p.establishment||'')}</p>${opening}${addr}<p class="source">${source}</p>`)}
function addPlannedKindergarten(feature){if(!ensureLabel(feature))return;const p=feature.properties||{},paths=geoPaths(feature.geometry),c=feature.geometry?.coordinates;let lng,lat;if(Number.isFinite(p.label_lng)&&Number.isFinite(p.label_lat)){lng=p.label_lng;lat=p.label_lat}else if(feature.geometry?.type==='Point'&&c&&Number.isFinite(c[0])&&Number.isFinite(c[1])){lng=c[0];lat=c[1]}else return;const construction=p.status==='공사중',el=document.createElement('div');el.className=`planned-kindergarten planned-kindergarten-${p.establishment||''}${construction?' construction':''}`;el.textContent=p.label||'';el.title=`${p.kindergarten_name||p.label||''} (${construction?'공사중':'미설립'} · ${p.establishment||'계획'})`;const pos=new kakao.maps.LatLng(lat,lng);const ov=new kakao.maps.CustomOverlay({map:state.map,position:pos,content:el,yAnchor:.5,xAnchor:.5,zIndex:7});const base={strokeWeight:construction?4:3,strokeColor:construction?'#facc15':'#db2777',strokeOpacity:1,fillColor:'#db2777',fillOpacity:construction?.40:.30},polys=paths.map(path=>new kakao.maps.Polygon({map:state.map,path,...base,zIndex:5}));const item={city:p.city||'화성',overlay:ov,polys,base,el,feature};const open=(e)=>{e?.preventDefault?.();e?.stopPropagation?.();if(measureSchoolClick(item))return;clearHighlights();el.classList.add('highlight');for(const poly of polys)poly.setOptions({...base,fillOpacity:.55,strokeWeight:5});showPlannedKindergarten(item)};guardMarkerInteraction(el);el.addEventListener('click',open);for(const poly of polys)kakao.maps.event.addListener(poly,'click',open);state.plannedKindergartenOverlays.push(item);state.boundsByCity.전체.extend(pos);state.boundsByCity[item.city]?.extend(pos)}

function showScheduledSchool(item){clearHighlights();item.el.classList.add('highlight');const p=item.feature.properties||{};const official=p.official_name?`<p><b>선정 교명</b><br>${esc(p.official_name)}</p>`:'';const addr=p.address?`<p><b>주소</b><br>${esc(p.address)}</p>`:'';panel(esc(p.school_name||p.label||'개교예정 학교'),`<div class="eyebrow">${esc(p.district||'동탄2')} · 학교용지</div><span class="tag scheduled">개교예정</span><p><b>가칭</b><br>${esc(p.school_name||'')}</p>${official}<p><b>개교예정</b><br>${esc(p.opening||'')}</p>${addr}<p class="source">${esc(p.source_note||'교육지원청 자료 및 도시계획시설 학교부지 공간정보 대조')}</p>`)}
function addScheduledSchool(feature){const p=feature.properties||{},paths=geoPaths(feature.geometry),c=feature.geometry?.coordinates;let lng=p.label_lng,lat=p.label_lat;if((!Number.isFinite(lng)||!Number.isFinite(lat))&&feature.geometry?.type==='Point'&&c&&Number.isFinite(c[0])&&Number.isFinite(c[1])){lng=c[0];lat=c[1]}if(!Number.isFinite(lng)||!Number.isFinite(lat))return;const el=document.createElement('div');const levelKey=(p.level||'').startsWith('초')?'초':(p.level||'').startsWith('중')?'중':(p.level||'').startsWith('고')?'고':'';el.className=`scheduled-school scheduled-${levelKey}`;el.textContent=p.label||'';el.title=`${p.school_name||p.label||''} (${p.opening||'개교예정'})`;const pos=new kakao.maps.LatLng(lat,lng);const ov=new kakao.maps.CustomOverlay({map:state.map,position:pos,content:el,yAnchor:.5,xAnchor:.5,zIndex:8});const base=schoolPolyStyle(p.level,true),polys=paths.map(path=>new kakao.maps.Polygon({map:state.map,path,...base,zIndex:6}));const item={city:p.city||'화성',overlay:ov,polys,base,el,feature};const open=(e)=>{e?.preventDefault?.();e?.stopPropagation?.();if(measureSchoolClick(item))return;clearHighlights();el.classList.add('highlight');for(const poly of polys)poly.setOptions({...base,fillOpacity:.62,strokeWeight:6});showScheduledSchool(item)};guardMarkerInteraction(el);el.addEventListener('click',open);for(const poly of polys)kakao.maps.event.addListener(poly,'click',open);state.scheduledSchoolOverlays.push(item);state.boundsByCity.전체.extend(pos);state.boundsByCity[item.city]?.extend(pos)}
function districtNameOfProps(p={}){return p.district||p.zoneName||p.displayName||''}
function districtForPoint(lng,lat){return state.districts.find(d=>pointInGeometry(lng,lat,d.feature?.geometry))||null}
function districtForItem(kind,item){
  if(kind==='district')return item;
  const p=item.feature?.properties||{},named=districtNameOfProps(p);
  if(named){const n=normSearch(named);const hit=state.districts.find(d=>normSearch(d.properties?.zoneName||d.properties?.displayName||'')===n);if(hit)return hit}
  let lng,lat;
  if(kind==='school'){lng=item.school?.lng;lat=item.school?.lat}
  else{lng=p.label_lng;lat=p.label_lat}
  return Number.isFinite(lng)&&Number.isFinite(lat)?districtForPoint(lng,lat):null
}
function itemInDistrict(kind,item,name){
  if(!name)return true;
  const d=districtForItem(kind,item);
  return !!d&&normSearch(d.properties?.zoneName||d.properties?.displayName||'')===normSearch(name)
}
function districtAllowed(name){
  if(state.focusDistrict)return normSearch(name)===normSearch(state.focusDistrict);
  return !state.selectedDistricts||state.selectedDistricts.has(name)
}
function applyFilters(){
  const enabled=new Set([...document.querySelectorAll('[data-filter]:checked')].map(x=>x.dataset.filter));
  const cityOk=x=>state.city==='전체'||x.city===state.city;
  const targetOnly=(kind,x)=>!state.focusTarget||state.focusTarget.kind===kind&&state.focusTarget.item===x;
  for(const x of state.schoolOverlays){const d=districtForItem('school',x),dn=d?.properties?.zoneName||d?.properties?.displayName||'';const on=enabled.has(x.type)&&cityOk(x)&&(!state.focusDistrict||districtAllowed(dn))&&targetOnly('school',x);x.overlay.setMap(on?state.map:null)}
  const closedOn=document.getElementById('closedSchools')?.checked;
  for(const x of state.closedSchoolOverlays){x.overlay.setMap(closedOn&&cityOk(x)&&!state.focusDistrict&&!state.focusTarget?state.map:null)}
  const plannedOn=document.getElementById('plannedSchools')?.checked;
  for(const x of state.plannedSchoolOverlays){const d=districtForItem('planned',x),dn=d?.properties?.zoneName||d?.properties?.displayName||'';const on=plannedOn&&cityOk(x)&&districtAllowed(dn)&&targetOnly('planned',x);x.overlay.setMap(on?state.map:null);for(const poly of x.polys||[])poly.setMap(on?state.map:null)}
  const scheduledOn=document.getElementById('scheduledSchools')?.checked;
  for(const x of state.scheduledSchoolOverlays){const d=districtForItem('scheduled',x),dn=d?.properties?.zoneName||d?.properties?.displayName||'';const on=scheduledOn&&cityOk(x)&&districtAllowed(dn)&&targetOnly('scheduled',x);x.overlay.setMap(on?state.map:null);for(const poly of x.polys||[])poly.setMap(on?state.map:null)}
  const plannedKinderOn=document.getElementById('plannedKindergartens')?.checked;
  for(const x of state.plannedKindergartenOverlays){const d=districtForItem('kinder',x),dn=d?.properties?.zoneName||d?.properties?.displayName||'';const on=plannedKinderOn&&cityOk(x)&&districtAllowed(dn)&&targetOnly('kinder',x);x.overlay.setMap(on?state.map:null);for(const poly of x.polys||[])poly.setMap(on?state.map:null)}
  for(const x of state.polys){const name=x.isDistrict?(x.properties.zoneName||x.properties.displayName||''):districtNameOfProps(x.properties);let on=cityOk(x)&&districtAllowed(name);if(state.focusTarget&&!x.isDistrict)on=false;x.poly.setMap(on?state.map:null)}
  const blockLabelsOn=document.getElementById('blockLabels')?.checked;
  for(const x of state.blockLabelOverlays){const name=districtNameOfProps(x.properties);const on=blockLabelsOn&&cityOk(x)&&districtAllowed(name)&&!state.focusTarget;x.overlay.setMap(on?state.map:null)}
  const zonesOn=document.getElementById('kindergartenZones')?.checked;
  for(const x of state.kindergartenZones)x.poly.setMap(zonesOn&&cityOk(x)&&!state.focusDistrict&&!state.focusTarget?state.map:null);
  updateFocusBanner();
}
function setCity(city){state.city=city;document.querySelectorAll('[data-city]').forEach(b=>b.classList.toggle('active',b.dataset.city===city));applyFilters();const b=state.boundsByCity[city];if(b&&!state.focusDistrict&&!state.focusTarget)state.map.setBounds(b)}
function clearFocusMode(){state.focusDistrict=null;state.focusTarget=null;applyFilters();const b=state.boundsByCity[state.city];if(b)state.map.setBounds(b)}
function updateFocusBanner(){const el=document.getElementById('focusBanner');if(!el)return;if(!state.focusDistrict&&!state.focusTarget){el.hidden=true;return}const label=state.focusTarget?.name||state.focusDistrict||'집중보기';el.innerHTML=`<b>🔎 ${esc(label)} 집중보기 중</b><button type="button" id="clearFocusBtn">전체 지도로 돌아가기</button>`;el.hidden=false;document.getElementById('clearFocusBtn').onclick=clearFocusMode}
function initDistrictLayerMenu(){
  const box=document.getElementById('districtLayerList'),btn=document.getElementById('districtLayerBtn'),panelEl=document.getElementById('districtLayerPanel');
  if(!box||!btn||!panelEl)return;
  const districts=[...state.districts].sort((a,b)=>(a.city||'').localeCompare(b.city||'','ko')||(a.properties.zoneName||'').localeCompare(b.properties.zoneName||'','ko'));
  const names=[...new Set(districts.map(d=>d.properties.zoneName||d.properties.displayName).filter(Boolean))];
  state.selectedDistricts=new Set(names);
  box.innerHTML='';
  for(const city of ['화성','오산']){
    const group=document.createElement('div');group.className='district-layer-group';group.innerHTML=`<b>${city}</b>`;
    for(const d of districts.filter(x=>x.city===city)){const name=d.properties.zoneName||d.properties.displayName;if(!name)continue;const label=document.createElement('label');label.innerHTML=`<input type="checkbox" checked value="${esc(name)}"> ${esc(name)}`;group.appendChild(label)}
    box.appendChild(group)
  }
  box.querySelectorAll('input').forEach(cb=>cb.onchange=()=>{if(cb.checked)state.selectedDistricts.add(cb.value);else state.selectedDistricts.delete(cb.value);state.focusDistrict=null;state.focusTarget=null;applyFilters()});
  document.getElementById('districtAllOn').onclick=()=>{box.querySelectorAll('input').forEach(cb=>cb.checked=true);state.selectedDistricts=new Set(names);state.focusDistrict=null;state.focusTarget=null;applyFilters()};
  document.getElementById('districtAllOff').onclick=()=>{box.querySelectorAll('input').forEach(cb=>cb.checked=false);state.selectedDistricts=new Set();state.focusDistrict=null;state.focusTarget=null;applyFilters()};
  btn.onclick=e=>{e.stopPropagation();const willOpen=panelEl.hidden;panelEl.hidden=!willOpen;if(willOpen){const r=btn.getBoundingClientRect(),w=Math.min(310,window.innerWidth-20);panelEl.style.width=w+'px';panelEl.style.left=Math.max(10,Math.min(r.left,window.innerWidth-w-10))+'px';panelEl.style.top=(r.bottom+6)+'px'}};
  panelEl.onclick=e=>e.stopPropagation();
  document.addEventListener('click',()=>panelEl.hidden=true);
}
function normSearch(v=''){return String(v??'').toLowerCase().replace(/\s+/g,'').replace(/[()·._-]/g,'')}
function ensureVisible(kind,item){if(item.city&&state.city!=='전체'&&state.city!==item.city)setCity(item.city);if(kind==='school'){const cb=document.querySelector(`[data-filter="${item.type}"]`);if(cb)cb.checked=true}else if(kind==='planned'){const cb=document.getElementById('plannedSchools');if(cb)cb.checked=true}else if(kind==='scheduled'){const cb=document.getElementById('scheduledSchools');if(cb)cb.checked=true}else if(kind==='kinder'){const cb=document.getElementById('plannedKindergartens');if(cb)cb.checked=true}else if(kind==='closed'){const cb=document.getElementById('closedSchools');if(cb)cb.checked=true}applyFilters()}
function focusSearchItem(r){
  if(r.kind==='closed'){const s=r.item.school;ensureVisible('closed',r.item);state.focusDistrict=null;state.focusTarget=null;applyFilters();if(Number.isFinite(s.lat)&&Number.isFinite(s.lng)){state.map.setCenter(new kakao.maps.LatLng(s.lat,s.lng));state.map.setLevel(3)}showClosedSchool(s,r.item.overlay?r.item:null);return}
  ensureVisible(r.kind,r.item);
  const d=districtForItem(r.kind,r.item),dn=d?.properties?.zoneName||d?.properties?.displayName||'';
  state.focusDistrict=dn||null;
  state.focusTarget=r.kind==='district'?null:{kind:r.kind,item:r.item,name:r.name};
  applyFilters();
  if(r.kind==='district'){state.map.setBounds(r.item.bounds);clearHighlights();r.item.poly.setOptions({...r.item.base,fillOpacity:.20,strokeWeight:5});districtPanel(r.item.properties);return}
  if(r.kind==='school'){const pos=new kakao.maps.LatLng(r.item.displayLat??r.item.school.lat,r.item.displayLng??r.item.school.lng);state.map.setCenter(pos);state.map.setLevel(3);showSchool(r.item);return}
  const p=r.item.feature.properties||{},c=r.item.feature.geometry?.coordinates;let lng=p.label_lng,lat=p.label_lat;if((!Number.isFinite(lng)||!Number.isFinite(lat))&&r.item.feature.geometry?.type==='Point'){lng=c?.[0];lat=c?.[1]}
  if(Number.isFinite(lat)&&Number.isFinite(lng)){state.map.setCenter(new kakao.maps.LatLng(lat,lng));state.map.setLevel(3)}
  if(r.kind==='planned')showPlannedSchool(r.item);else if(r.kind==='scheduled')showScheduledSchool(r.item);else showPlannedKindergarten(r.item)
}
function buildSearchIndex(){const out=[];for(const x of state.districts){const p=x.properties||{},name=p.zoneName||p.displayName||'개발사업지구';out.push({kind:'district',name,sub:`${p.city||''} · 개발지구`,keys:[name,p.displayName,p.zoneCode],item:x})}for(const x of state.schoolOverlays){const s=x.school||{};out.push({kind:'school',name:s.name||'',sub:`${s.city||''} · ${s.kindergarten_type||s.type||'학교'} · 개교`,keys:[s.name,s.address],item:x})}for(const s of state.closedSchoolRecords){const x=state.closedSchoolOverlays.find(o=>o.school.name===s.name);out.push({kind:'closed',name:s.name||'',sub:`${s.city||''} · 폐교${x?'':' · 위치 미확인'}`,keys:[s.name,s.address],item:x||{city:s.city,type:'폐교',school:s}})}for(const x of state.plannedSchoolOverlays){const p=x.feature.properties||{};out.push({kind:'planned',name:p.school_name||p.label||'',sub:`${p.district||''} · 미설립학교`,keys:[p.school_name,p.label,p.district],item:x})}for(const x of state.scheduledSchoolOverlays){const p=x.feature.properties||{};out.push({kind:'scheduled',name:p.official_name||p.school_name||p.label||'',sub:`${p.district||''} · 개교예정${p.school_name&&p.official_name?` · 가칭 ${p.school_name}`:''}`,keys:[p.official_name,p.school_name,p.label,p.district,p.address],item:x})}for(const x of state.plannedKindergartenOverlays){const p=x.feature.properties||{};out.push({kind:'kinder',name:p.kindergarten_name||p.label||'',sub:`${p.district||''} · ${p.status==='공사중'?'공사중 유치원':'미설립유치원'}${p.establishment?` · ${p.establishment}`:''}`,keys:[p.kindergarten_name,p.label,p.district,p.establishment],item:x})}state.searchItems=out.filter(x=>x.name)}
function runMapSearch(raw){
  const q=normSearch(raw);
  if(!q){panel('검색',`<div class="search-empty">개발지구명이나 학교·유치원·폐교명을 입력하세요.</div>`);return}
  // 이름으로 찾은 결과가 하나라도 있으면 주소에만 걸린 결과는 제외합니다.
  // 이름 검색 결과가 없을 때는 기존처럼 주소와 기타 검색 키도 검색합니다.
  const named=state.searchItems.filter(x=>normSearch(x.name).includes(q));
  const candidates=named.length?named:state.searchItems;
  let hits=candidates.map(x=>{
    const name=normSearch(x.name);
    const vals=x.keys.filter(Boolean).map(normSearch);
    const exactName=name===q;
    const exact=vals.some(v=>v===q);
    const prefix=vals.some(v=>v.startsWith(q));
    const contains=vals.some(v=>v.includes(q));
    const score=exactName&&x.kind==='district'?-2:exactName?-1:exact?0:prefix?1:contains?2:99;
    return {...x,score};
  }).filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.name.localeCompare(b.name,'ko'));
  const seen=new Set();
  hits=hits.filter(x=>{const k=`${x.kind}|${x.name}|${x.sub}`;if(seen.has(k))return false;seen.add(k);return true}).slice(0,30);
  if(hits.length===1){focusSearchItem(hits[0]);return}
  if(!hits.length){panel(`검색: ${esc(raw)}`,`<div class="search-empty">일치하는 개발지구·학교·유치원·폐교를 찾지 못했습니다.</div>`);return}
  panel(`검색 결과 ${hits.length}건`,`<div class="search-results"></div>`);
  const box=document.querySelector('#panel .search-results');
  hits.forEach(h=>{const b=document.createElement('button');b.type='button';b.className='search-result';b.innerHTML=`<b>${esc(h.name)}</b><span>${esc(h.sub)}</span>`;b.onclick=()=>focusSearchItem(h);box.appendChild(b)});
}
function initMapSearch(){buildSearchIndex();const form=document.getElementById('mapSearch'),input=document.getElementById('mapSearchInput');form?.addEventListener('submit',e=>{e.preventDefault();runMapSearch(input?.value||'')})}

function geocodeKindergartenFeature(feature){return new Promise(resolve=>{const p=feature?.properties||{};if(feature?.geometry||!p.needs_geocode||!window.kakao?.maps?.services){resolve(feature);return}const g=new kakao.maps.services.Geocoder(),places=new kakao.maps.services.Places();const candidates=[...(p.geocode_candidates||[]),p.address].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);const done=(lng,lat,basis)=>{if(Number.isFinite(lng)&&Number.isFinite(lat)){feature.geometry={type:'Point',coordinates:[lng,lat]};p.label_lng=lng;p.label_lat=lat;p.geometry_basis=basis}resolve(feature)};const tryKeyword=(i=0)=>{if(i>=candidates.length){resolve(feature);return}places.keywordSearch(candidates[i],(r,status)=>{if(status===kakao.maps.services.Status.OK&&r?.[0])done(Number(r[0].x),Number(r[0].y),'카카오 장소검색으로 지번 위치 표시(정확한 용지 폴리곤 아님)');else tryKeyword(i+1)})};const tryAddress=(i=0)=>{if(i>=candidates.length){tryKeyword();return}g.addressSearch(candidates[i],(r,status)=>{if(status===kakao.maps.services.Status.OK&&r?.[0])done(Number(r[0].x),Number(r[0].y),'카카오 주소검색으로 지번 위치 표시(정확한 용지 폴리곤 아님)');else tryAddress(i+1)})};tryAddress()})}
async function geocodeMissingKindergartens(features){await Promise.all((features||[]).map(geocodeKindergartenFeature))}
(async()=>{try{await loadKakao();state.map=new kakao.maps.Map(document.getElementById('map'),{center:new kakao.maps.LatLng(37.16,127.02),level:9});for(const c of ['전체','화성','오산'])state.boundsByCity[c]=new kakao.maps.LatLngBounds();const [geo,schools,kinderZones,plannedSchoolsSongshan,plannedSchoolsDongtan2,plannedSchoolsBongdam3,plannedKindergartensSongshan,plannedKindergartensBongdam3,plannedKindergartensBibong,plannedSchoolsAdditional,plannedKindergartensAdditional,scheduledSchoolsDongtan2,scheduledSchoolsBongdam2,scheduledSchoolsOsan]=await Promise.all([fetch('./data/development.geojson').then(r=>r.json()),fetch('./data/schools.json').then(r=>r.json()),fetch('./data/kindergarten-zones.geojson').then(r=>r.json()),fetch('./data/planned-schools-songshan.geojson').then(r=>r.json()),fetch('./data/planned-schools-dongtan2.geojson').then(r=>r.json()),fetch('./data/planned-schools-bongdam3.geojson').then(r=>r.json()),fetch('./data/planned-kindergartens-songshan.geojson').then(r=>r.json()),fetch('./data/planned-kindergartens-bongdam3.geojson').then(r=>r.json()),fetch('./data/planned-kindergartens-bibong.geojson').then(r=>r.json()),fetch('./data/planned-schools-additional.geojson').then(r=>r.json()),fetch('./data/planned-kindergartens-additional.geojson').then(r=>r.json()),fetch('./data/scheduled-schools-dongtan2.geojson').then(r=>r.json()),fetch('./data/scheduled-schools-bongdam2.geojson').then(r=>r.json()),fetch('./data/scheduled-schools-osan.geojson').then(r=>r.json())]);const scheduledSchools={features:[...scheduledSchoolsDongtan2.features,...scheduledSchoolsBongdam2.features,...scheduledSchoolsOsan.features]};const plannedSchools={features:[...plannedSchoolsSongshan.features,...plannedSchoolsDongtan2.features,...plannedSchoolsBongdam3.features,...plannedSchoolsAdditional.features]};const plannedKindergartens={features:[...plannedKindergartensSongshan.features,...plannedKindergartensBongdam3.features,...plannedKindergartensBibong.features,...plannedKindergartensAdditional.features]};await geocodeMissingKindergartens(plannedKindergartens.features);geo.features.filter(f=>f.properties.featureType==='district').forEach(addPolygon);geo.features.filter(f=>f.properties.featureType==='block').forEach(addPolygon);const elementaryByName=new Map(schools.schools.filter(s=>s.type==='초등학교'&&Number.isFinite(s.lat)&&Number.isFinite(s.lng)).map(s=>[String(s.name||'').replace(/\s+/g,''),s]));for(const s of schools.schools){if(s.type==='유치원'&&/병설유치원$/.test(String(s.name||'').replace(/\s+/g,''))){const key=String(s.name||'').replace(/\s+/g,'').replace(/병설유치원$/,'');const elementary=elementaryByName.get(key);if(elementary)s._displayAnchor={lat:elementary.lat,lng:elementary.lng}}addSchool(s)}const closedSchoolsData=await fetch('./data/closed-schools.json').then(r=>{if(!r.ok)throw new Error('폐교 데이터 로드 실패');return r.json()});const closedResolved=await Promise.all(closedSchoolsData.schools.map(closedSchoolGeocode));state.closedSchoolRecords=closedSchoolsData.schools.map((s,i)=>closedResolved[i]||s);closedResolved.filter(Boolean).forEach(addClosedSchool);if(closedResolved.some(x=>!x))console.warn('주소 좌표 검색에 실패한 폐교:',closedSchoolsData.schools.filter((x,i)=>!closedResolved[i]).map(x=>x.name));kinderZones.features.forEach(addKindergartenZone);plannedSchools.features.forEach(addPlannedSchool);plannedKindergartens.features.forEach(addPlannedKindergarten);scheduledSchools.features.forEach(addScheduledSchool);initMapSearch();initDistrictLayerMenu();applyFilters();state.map.setBounds(state.boundsByCity.전체);initMeasure();const districtCount=geo.features.filter(f=>f.properties.featureType==='district').length,blockCount=geo.features.filter(f=>f.properties.featureType==='block').length;const statusEl=document.getElementById('status');if(statusEl)statusEl.textContent=`공식 지구 ${districtCount}개 · 공동주택 블록 ${blockCount}개 · 학교/유치원 ${schools.count}곳 · 유치원 취학권역 ${kinderZones.features.length}개 · 미설립학교 ${plannedSchools.features.length}곳 · 계획유치원 ${plannedKindergartens.features.length}곳 · 개교예정 ${scheduledSchools.features.length}곳(동탄2 3·봉담2 1) · 폐교 ${state.closedSchoolOverlays.length}/${closedSchoolsData.schools.length}곳(주소검색 성공)`;document.querySelectorAll('[data-filter]').forEach(x=>x.onchange=applyFilters);document.getElementById('kindergartenZones').onchange=applyFilters;document.getElementById('closedSchools').onchange=applyFilters;document.getElementById('blockLabels').onchange=applyFilters;document.getElementById('plannedSchools').onchange=applyFilters;document.getElementById('scheduledSchools').onchange=applyFilters;document.getElementById('plannedKindergartens').onchange=applyFilters;document.querySelectorAll('[data-city]').forEach(x=>x.onclick=()=>setCity(x.dataset.city));document.getElementById('fit').onclick=()=>{state.focusDistrict=null;state.focusTarget=null;applyFilters();state.map.setBounds(state.boundsByCity[state.city])};}catch(e){const statusEl=document.getElementById('status');if(statusEl)statusEl.textContent=e.message;panel('지도 로드 오류',esc(e.message));console.error(e)}})();