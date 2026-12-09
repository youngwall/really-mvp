const app=document.querySelector('#app');
const state={user:null,route:'login',questions:[],answers:{},startedAt:null,qStartedAt:null,current:0,visitedQuestions:new Set(),attempts:[],result:null,resultFresh:false,filter:'all',gaze:{enabled:false,ready:false,calibrated:false,status:'off',lastSampleAt:0,timer:null}};
const api=async(url,opt={})=>{const r=await fetch(url,{headers:{'Content-Type':'application/json'},...opt});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'요청을 처리하지 못했어요.');return data};
const fmt=s=>`${Math.floor(s/60)}분 ${s%60}초`;
function layout(inner){return `<div class="shell"><header class="topbar"><div class="brand"><span class="brandmark">✓</span>정말로</div><div class="clock" id="clock"></div><div class="user">${state.user?state.user.name+' 님':''}${state.route==='quiz'?'<button class="quiz-home" id="quizHome">홈으로</button>':''}</div></header><section class="content">${inner}</section></div>`}
function clock(){const el=document.querySelector('#clock');if(el)el.textContent=new Date().toLocaleString('ko-KR',{month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'})}
function render(){document.body.classList.toggle('gaze-calibrating',state.route==='calibration');if(state.route==='home'||state.route==='login')shutdownWebGazer();({login:renderLogin,home:renderHome,target:renderTarget,calibration:renderCalibration,quiz:renderQuiz,results:renderResults,saved:renderSaved,feedback:renderFeedback}[state.route]||renderLogin)();document.querySelector('#quizHome')?.addEventListener('click',confirmQuizHome);clock()}
function confirmQuizHome(){
  const shell=document.querySelector('.shell');
  if(!shell||shell.querySelector('.abandon-modal'))return;
  shell.insertAdjacentHTML('beforeend',`<div class="modal abandon-modal"><div class="panel"><h2>홈으로 돌아갈까요?</h2><p>현재 하고 있는 풀이 기록은 저장되지 않고 모두 없어집니다.</p><div class="nav"><button class="btn ghost" id="keepQuiz">아니요</button><button class="btn warn" id="abandonQuiz">예</button></div></div></div>`);
  document.querySelector('#keepQuiz').onclick=()=>document.querySelector('.abandon-modal')?.remove();
  document.querySelector('#abandonQuiz').onclick=()=>{
    shutdownWebGazer();
    state.questions=[];state.answers={};state.current=0;state.startedAt=null;state.qStartedAt=null;state.visitedQuestions=new Set();
    state.route='home';render();
  };
}
function renderLogin(){app.innerHTML=`<div class="shell login-wrap"><section class="login-art"><div><div class="eyebrow">ARE YOU SURE?</div><h1>맞힌 문제에도<br>이유는 있어.</h1><p>점수 너머의 풀이 습관을 발견하고,<br>다음 시험에서 바꿀 한 가지를 찾아보세요.</p></div><small>시선 처리는 이 기기에서만 진행하며 카메라 영상·얼굴 이미지·원시 좌표는 서버에 저장하지 않습니다.</small></section><section class="login-card"><div class="panel login-panel"><div class="tabs"><button class="tab active" data-mode="login">로그인</button><button class="tab" data-mode="register">회원가입</button></div><h2 id="formTitle">다시 만나서 반가워요</h2><label class="field nameField" hidden>이름<input id="name" placeholder="민준"></label><label class="field">아이디<input id="username" value="demo" autocomplete="username"></label><label class="field">비밀번호<input id="password" value="demo1234" type="password"></label><div class="error" id="error"></div><button class="btn wide" id="submit">로그인</button><div class="helper">처음이라면 회원가입 후 같은 정보로 로그인하세요.</div></div></section>`;let mode='login';document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelector('.nameField').hidden=mode==='login';document.querySelector('#formTitle').textContent=mode==='login'?'다시 만나서 반가워요':'나만의 기록을 시작해요';document.querySelector('#submit').textContent=mode==='login'?'로그인':'계정 만들기'});document.querySelector('#submit').onclick=async()=>{const error=document.querySelector('#error');error.textContent='';try{const body={username:document.querySelector('#username').value,password:document.querySelector('#password').value,name:document.querySelector('#name')?.value};await api('/api/'+mode,{method:'POST',body:JSON.stringify(body)});if(mode==='register'){error.style.color='var(--green)';error.textContent='계정을 만들었어요. 이제 로그인해 주세요.';document.querySelector('[data-mode=login]').click()}else{await boot()}}catch(e){error.style.color='var(--red)';error.textContent=e.message}}}
async function boot(){try{state.user=await api('/api/me');state.attempts=await api('/api/attempts');state.route='home';render()}catch{state.route='login';render()}}
function dday(){if(!state.user?.target_date)return '-';return Math.ceil((new Date(state.user.target_date+'T00:00:00')-new Date())/86400000)}
function renderHome(){const recent=state.attempts[0];app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">오늘의 정말로</div><h1 class="title">${state.user.name}님의 풀이 습관을<br>한 걸음씩 바꿔가요.</h1></div><button class="btn ghost" id="logout">로그아웃</button></div><div class="home-grid"><article class="hero-card"><div><div class="meta" style="color:#dcebe3">목표일까지</div><div class="dday">D-${Math.max(0,dday())}</div><p>${state.user.target_date||'목표 날짜를 설정해 주세요'}</p></div><button class="btn secondary" data-go="target">목표 날짜 바꾸기</button></article><article class="panel"><div class="eyebrow">NEXT STEP</div><h2>영어 미니 모의고사</h2><p class="subtitle">5문항으로 핵심 흐름을 체험해 보세요. 답과 확신도, 책갈피가 기록됩니다.</p><button class="btn wide" id="start">문제 풀러 가기 →</button></article></div><div class="cards"><article class="card"><div class="meta">가장 최근 결과</div>${recent?`<div class="big-number">${recent.score}점</div><div>${recent.correct_count}/${recent.total}문항 정답</div><button class="btn ghost wide" data-result="${recent.id}">결과 다시 보기</button>`:`<h3>아직 결과가 없어요</h3><p class="meta">첫 문제를 풀어 기록을 만들어 보세요.</p>`}</article><article class="card"><div class="meta">지난 결과</div><h3>${state.attempts.length}회의 변화 기록</h3><p class="meta">나와의 비교에만 집중해요.</p><button class="btn ghost wide" data-go="results">전체 결과 보기</button></article><article class="card"><div class="meta">저장 문제</div><h3>책갈피와 피드백</h3><p class="meta">다시 볼 문제와 고칠 습관을 모았어요.</p><button class="btn ghost wide" data-go="saved">저장함 열기</button></article></div>`);bindNav();document.querySelector('#logout').onclick=async()=>{await api('/api/logout',{method:'POST'});state.user=null;state.route='login';render()};document.querySelector('#start').onclick=startQuiz;document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>openResult(+b.dataset.result))}
function bindNav(){document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{if(b.dataset.go==='results')state.resultFresh=false;state.route=b.dataset.go;render()})}
function renderTarget(){app.innerHTML=layout(`<div class="panel" style="max-width:620px;margin:60px auto"><div class="eyebrow">GOAL DATE</div><h1 class="title">목표 날짜를 정해요</h1><p class="subtitle">수능이나 다음 모의고사 날짜를 등록하면 홈에서 남은 날을 확인할 수 있어요.</p><label class="field">목표 날짜<input id="date" type="date" value="${state.user.target_date||''}"></label><div class="nav"><button class="btn ghost" data-go="home">취소</button><button class="btn" id="saveDate">저장하기</button></div></div>`);bindNav();document.querySelector('#saveDate').onclick=async()=>{const target_date=document.querySelector('#date').value;await api('/api/target-date',{method:'PUT',body:JSON.stringify({target_date})});state.user.target_date=target_date;state.route='home';render()}}
async function startQuiz(){state.questions=await api('/api/questions');state.answers={};state.current=0;state.startedAt=Date.now();state.qStartedAt=Date.now();state.route='quiz';render()}
function saveTime(){if(!state.questions.length)return;const no=state.questions[state.current].no;const a=state.answers[no]||{};const seconds=Math.round((Date.now()-state.qStartedAt)/1000);const visit=Math.min(2,Math.max(0,a.current_visit_index||0));a.visit_durations=a.visit_durations||[];a.visit_durations[visit]=(a.visit_durations[visit]||0)+seconds;a.elapsed_seconds=a.visit_durations.reduce((sum,value)=>sum+(value||0),0);state.answers[no]=a;state.qStartedAt=Date.now()}
function renderQuiz(){const q=state.questions[state.current],a=state.answers[q.no]||{};app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">MINI MOCK TEST</div><h2>${q.type} · ${q.no}번</h2></div><div class="question-tools"><button class="btn ghost" id="bookmark">${a.bookmarked?'★ 저장됨':'☆ 책갈피'}</button><button class="btn warn" id="submitQuiz">제출</button></div></div><div class="progress">${state.questions.map((x,i)=>`<button data-q="${i}" class="${i===state.current?'current':''} ${state.answers[x.no]?.selected?'done':''} ${state.answers[x.no]?.bookmarked?'bookmarked':''}">${x.no}</button>`).join('')}</div><div class="quiz-grid"><article class="panel"><h2>${q.title}</h2><div class="passage">${q.passage}</div></article><aside class="panel"><div class="meta">답을 고르세요</div><div class="choices">${q.choices.map((c,i)=>`<button class="choice ${a.selected===i+1?'selected':''}" data-choice="${i+1}">${['①','②','③','④','⑤'][i]} ${c}</button>`).join('')}</div><h3>얼마나 확신하나요?</h3><div class="confidence">${[1,2,3,4,5].map(n=>`<button data-conf="${n}" class="${a.confidence===n?'selected':''}" ${!a.selected?'disabled':''}>${n}</button>`).join('')}</div><div class="meta" style="margin-top:9px">1 낮음 · 5 높음</div><div class="nav"><button class="btn ghost" id="prev" ${state.current===0?'disabled':''}>이전</button><button class="btn" id="next">${state.current===state.questions.length-1?'제출하기':'다음 문제'}</button></div></aside></div>`);document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{const x=state.answers[q.no]||{};if(x.selected&&x.selected!==+b.dataset.choice)x.confidence=null;x.selected=+b.dataset.choice;state.answers[q.no]=x;render()});document.querySelectorAll('[data-conf]').forEach(b=>b.onclick=()=>{state.answers[q.no]={...(state.answers[q.no]||{}),confidence:+b.dataset.conf};render()});document.querySelector('#bookmark').onclick=()=>{state.answers[q.no]={...(state.answers[q.no]||{}),bookmarked:!a.bookmarked};render()};document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>move(+b.dataset.q));document.querySelector('#prev').onclick=()=>move(state.current-1);document.querySelector('#next').onclick=()=>state.current===state.questions.length-1?confirmSubmit():move(state.current+1);document.querySelector('#submitQuiz').onclick=confirmSubmit}
function move(i){
  if(i<0||i>=state.questions.length||i===state.current)return;
  saveTime();
  const no=state.questions[i].no;
  if(state.visitedQuestions.has(no)){
    const answer=state.answers[no]||(state.answers[no]={});
    answer.revisit_count=(answer.revisit_count||0)+1;
    answer.current_visit_index=Math.min(2,answer.revisit_count);
  }else state.visitedQuestions.add(no);
  state.current=i;render();
}
function confirmSubmit(){saveTime();const unanswered=state.questions.filter(q=>!state.answers[q.no]?.selected).map(q=>q.no);const noConf=state.questions.filter(q=>state.answers[q.no]?.selected&&!state.answers[q.no]?.confidence).map(q=>q.no);const shell=document.querySelector('.shell');shell.insertAdjacentHTML('beforeend',`<div class="modal"><div class="panel"><h2>이대로 제출할까요?</h2><p>미응답: ${unanswered.join(', ')||'없음'}<br>확신도 미표기: ${noConf.join(', ')||'없음'}</p><div class="nav"><button class="btn ghost" id="cancelSubmit">돌아가기</button><button class="btn" id="doSubmit">그대로 제출</button></div></div></div>`);document.querySelector('#cancelSubmit').onclick=()=>document.querySelector('.modal').remove();document.querySelector('#doSubmit').onclick=submitQuiz}
async function submitQuiz(){const answers=state.questions.map(q=>({question_no:q.no,...(state.answers[q.no]||{})}));const elapsed_seconds=Math.round((Date.now()-state.startedAt)/1000);const r=await api('/api/attempts',{method:'POST',body:JSON.stringify({answers,elapsed_seconds})});state.attempts=await api('/api/attempts');await openResult(r.attempt_id)}
async function openResult(id,fresh=false){state.result=await api('/api/attempts/'+id);state.resultFresh=fresh;state.route='results';state.filter='all';render()}
function renderResults(){if(!state.result&&state.attempts.length){openResult(state.attempts[0].id);return}const r=state.result;if(!r){app.innerHTML=layout(`<div class="empty"><h2>아직 결과가 없어요</h2><button class="btn" data-go="home">홈으로</button></div>`);bindNav();return}const rows=r.answers.filter(a=>state.filter==='all'||state.filter==='wrong'&&!a.correct||state.filter==='attention'&&a.attention||state.filter==='bookmark'&&a.bookmarked);app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">RESULT CHECK</div><h1 class="title">지난 결과</h1></div><button class="btn ghost" data-go="home">홈으로</button></div><div class="results"><aside class="panel"><div class="meta">${r.exam_name}</div><div class="score">${r.score}<small style="font-size:22px">점</small></div><p>${r.correct_count}/${r.total}문항 정답 · ${fmt(r.elapsed_seconds)}</p><hr style="border:0;border-top:1px solid var(--line)"><p class="meta">정답이어도 확신도가 낮거나 오래 머문 문항은 ‘주의’로 표시됩니다.</p><button class="btn wide" id="toFeedback">전체 해석 보기 →</button></aside><article class="panel"><div class="filterbar">${[['all','전체'],['wrong','오답'],['attention','정답이지만 주의'],['bookmark','책갈피']].map(x=>`<button class="tab ${state.filter===x[0]?'active':''}" data-filter="${x[0]}">${x[1]}</button>`).join('')}</div>${rows.length?rows.map(a=>`<div class="result-row"><strong>${a.question_no}번</strong><div><span class="badge ${a.correct?'':'bad'}">${a.correct?'정답':'오답'}</span> ${a.attention?'<span class="badge attn">주의</span>':''}<div class="meta">${a.type} · ${a.bookmarked?'★ 책갈피':''}</div></div><div>확신도 ${a.confidence||'—'}</div><div>${fmt(a.elapsed_seconds)}</div></div>`).join(''):'<div class="empty">해당하는 문항이 없어요.</div>'}</article></div>`);bindNav();document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;render()});document.querySelector('#toFeedback').onclick=()=>{state.route='feedback';render()}}
function renderFeedback(){const r=state.result;const attn=r.answers.filter(a=>a.attention);const opts=['근거 문장에 표시하고 추가 확인은 1회만 하기','확신도 2 이하 문항은 풀이 근거를 한 문장으로 말하기','한 문제에 2분 이상 머물면 책갈피 후 넘어가기'];app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">MY PATTERN</div><h1 class="title">전체 해석과 피드백</h1></div><button class="btn ghost" data-go="results">결과로</button></div><div class="results"><article class="panel"><div class="eyebrow">나의 풀이 유형</div><h2>${attn.length?'낮은 확신 반복 검토형':'안정적인 판단형'}</h2><p class="subtitle">${attn.length?`${attn.map(x=>x.question_no+'번').join(', ')}에서 정답을 맞혔지만 확신이 낮거나 오래 머물렀어요. 꼼꼼한 검토였을 가능성도 있으니 다음 시험에서 확인 횟수를 정해 보세요.`:'답과 확신도가 비교적 안정적으로 일치했어요. 지금의 판단 리듬을 유지해 보세요.'}</p><h3>영향이 컸던 문제</h3>${attn.length?attn.map(x=>`<span class="badge attn" style="margin-right:6px">${x.question_no}번 · 확신 ${x.confidence||'—'}</span>`).join(''):'<span class="meta">주의 문항 없음</span>'}</article><aside class="panel"><h2>저장할 피드백</h2><p class="meta">다음 시험에서 실천할 한 가지를 골라요.</p>${opts.map((x,i)=>`<label class="feedback-option"><input type="radio" name="fb" value="${x}" ${r.feedback===x||(!r.feedback&&i===0)?'checked':''}> ${x}</label>`).join('')}<button class="btn wide" id="saveFeedback">선택한 피드백 저장</button></aside></div>`);bindNav();document.querySelector('#saveFeedback').onclick=async()=>{const feedback=document.querySelector('[name=fb]:checked').value;await api(`/api/attempts/${r.id}/feedback`,{method:'PUT',body:JSON.stringify({feedback})});r.feedback=feedback;state.attempts=await api('/api/attempts');toast('피드백을 저장했어요');}}
async function renderSaved(){app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">SAVED</div><h1 class="title">저장 문제와 피드백</h1></div><button class="btn ghost" data-go="home">홈으로</button></div><div id="savedBody" class="panel"><div class="empty">불러오는 중…</div></div>`);bindNav();const saved=await api('/api/saved');const attempts=await api('/api/attempts');document.querySelector('#savedBody').innerHTML=`<h2>책갈피 문제</h2>${saved.length?saved.map(x=>`<div class="result-row"><strong>${x.question_no}번</strong><div>${x.type}<div class="meta">${x.exam_name}</div></div><div>${x.correct?'정답':'오답'}</div><div>확신 ${x.confidence||'—'}</div></div>`).join(''):'<div class="empty">저장한 문제가 없어요.</div>'}<h2 style="margin-top:30px">저장한 피드백</h2>${attempts.filter(x=>x.feedback).length?attempts.filter(x=>x.feedback).map(x=>`<div class="feedback-option">${x.feedback}<div class="meta">${new Date(x.created_at).toLocaleDateString('ko-KR')} · ${x.score}점</div></div>`).join(''):'<div class="empty">저장한 피드백이 없어요.</div>'}`}
function toast(msg){document.querySelector('.shell').insertAdjacentHTML('beforeend',`<div class="toast">${msg}</div>`);setTimeout(()=>document.querySelector('.toast')?.remove(),1800)}
boot();setInterval(clock,60000);

// WebGazer MVP: 영상/얼굴/원시 좌표는 전송하지 않고 문항별 영역 집계만 보관한다.
const calibrationPoints=[[8,12],[50,10],[92,12],[90,82],[10,82]];
let calibrationClicks=0;

async function initWebGazer(){
  if(!window.webgazer)throw new Error('WebGazer를 불러오지 못했어요.');
  if(state.gaze.ready)return;
  state.gaze.status='starting';
  webgazer.params.faceMeshSolutionPath='/static/vendor/mediapipe/face_mesh';
  webgazer.setRegression('ridge').setTracker('TFFacemesh').saveDataAcrossSessions(true);
  webgazer.showVideoPreview(true).showPredictionPoints(false).applyKalmanFilter(true);
  webgazer.setGazeListener((data)=>{
    const now=performance.now();
    if(!state.gaze.enabled||state.route!=='quiz'||!state.questions.length)return;
    const no=state.questions[state.current].no;
    const answer=state.answers[no]||(state.answers[no]={});
    const gaze=answer.gaze||(answer.gaze={passage_ms:0,choices_ms:0,other_ms:0,valid_samples:0,missing_samples:0});
    if(!data||!Number.isFinite(data.x)||!Number.isFinite(data.y)){gaze.missing_samples++;return;}
    const dt=Math.min(250,Math.max(16,now-(state.gaze.lastSampleAt||now-50)));
    state.gaze.lastSampleAt=now; gaze.valid_samples++;
    const el=document.elementFromPoint(data.x,data.y);
    const zone=el?.closest?.('[data-gaze-zone]')?.dataset.gazeZone||'other';
    gaze[zone+'_ms']=(gaze[zone+'_ms']||0)+Math.round(dt);
    state.gaze.status='tracking';
  });
  await webgazer.begin();
  state.gaze.ready=true; state.gaze.enabled=true; state.gaze.status='tracking'; state.gaze.lastSampleAt=performance.now();
  clearInterval(state.gaze.timer);
  state.gaze.timer=setInterval(()=>{
    if(state.gaze.enabled&&state.route==='quiz'&&performance.now()-state.gaze.lastSampleAt>700){
      const no=state.questions[state.current]?.no;if(!no)return;
      const a=state.answers[no]||(state.answers[no]={});
      const g=a.gaze||(a.gaze={passage_ms:0,choices_ms:0,other_ms:0,valid_samples:0,missing_samples:0});
      g.missing_samples++;state.gaze.status='paused';updateGazeStatus();
    }
  },500);
}

function cameraTracks(){
  const stream=document.getElementById('webgazerVideoFeed')?.srcObject;
  return stream?.getVideoTracks?.()||[];
}

function pauseWebGazer(){
  if(!state.gaze.ready)return;
  try{webgazer.pause()}catch{}
  cameraTracks().forEach(track=>track.enabled=false);
  state.gaze.status='paused';updateGazeStatus();
}

async function resumeWebGazer(){
  if(!state.gaze.ready||!['calibration','quiz'].includes(state.route))return;
  cameraTracks().forEach(track=>track.enabled=true);
  try{await webgazer.resume()}catch{}
  state.gaze.lastSampleAt=performance.now();state.gaze.status='tracking';updateGazeStatus();
}

function shutdownWebGazer(){
  clearInterval(state.gaze.timer);state.gaze.timer=null;
  cameraTracks().forEach(track=>track.stop());
  if(window.webgazer&&state.gaze.ready){try{webgazer.end()}catch{}}
  document.getElementById('webgazerVideoContainer')?.remove();
  document.getElementById('webgazerGazeDot')?.remove();
  state.gaze={enabled:false,ready:false,calibrated:false,status:'off',lastSampleAt:0,timer:null};
}

async function startQuiz(){
  state.questions=await api('/api/questions');state.answers={};state.current=0;
  state.startedAt=null;state.qStartedAt=null;state.visitedQuestions=new Set();calibrationClicks=0;state.route='calibration';render();
}

function renderCalibration(){
  const ready=state.gaze.ready;
  const expected=Math.floor(calibrationClicks/3);
  const arrows=ready?`<svg class="cal-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="calArrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 Z"></path></marker></defs>${calibrationPoints.slice(0,-1).map((p,i)=>`<line x1="${p[0]}" y1="${p[1]}" x2="${calibrationPoints[i+1][0]}" y2="${calibrationPoints[i+1][1]}" marker-end="url(#calArrow)"></line>`).join('')}</svg>`:'';
  app.innerHTML=layout(`<div class="calibration">${arrows}<div class="cal-copy"><div><div class="eyebrow">GAZE CALIBRATION</div><h1 class="title">화살표 순서대로 점을 봐주세요</h1><p class="subtitle">태블릿을 편하게 세우고 얼굴을 화면 중앙에 맞춰 주세요.<br>영상은 저장하거나 서버로 전송하지 않습니다.</p>${ready?'<div class="cal-order"><b>1</b><span>→</span><b>2</b><span>→</span><b>3</b><span>→</span><b>4</b><span>→</span><b>5</b></div><p class="meta">현재 강조된 점을 바라보며 3번 눌러주세요.</p>':`<button class="btn" id="enableGaze">카메라 허용하고 시선 보정 시작</button><button class="btn ghost" id="skipGaze" style="margin-left:8px">시선 없이 시작</button><div class="error" id="gazeError"></div>`}</div></div>${ready?calibrationPoints.map((p,i)=>{const count=Math.min(3,Math.max(0,calibrationClicks-i*3));return `<button class="cal-dot ${i<expected?'done':''} ${i===expected?'current':''}" data-cal="${i}" style="left:${p[0]}%;top:${p[1]}%"><span>${i+1}</span><small>${count}/3</small></button>`}).join(''):''}</div>`);
  if(!ready){
    document.querySelector('#enableGaze').onclick=async()=>{const b=document.querySelector('#enableGaze');b.disabled=true;b.textContent='카메라 준비 중…';try{await initWebGazer();render()}catch(e){state.gaze.enabled=false;state.gaze.status='off';document.querySelector('#gazeError').textContent='카메라를 시작하지 못했어요. 권한과 조명을 확인하거나 시선 없이 시작해 주세요.';b.disabled=false;b.textContent='다시 시도'}};
    document.querySelector('#skipGaze').onclick=()=>beginQuestions(false);return;
  }
  document.querySelectorAll('[data-cal]').forEach((dot)=>dot.onclick=(ev)=>{
    const expected=Math.floor(calibrationClicks/3);if(+dot.dataset.cal!==expected)return;
    webgazer.recordScreenPosition(ev.clientX,ev.clientY,'click');calibrationClicks++;
    if(calibrationClicks>=calibrationPoints.length*3){state.gaze.calibrated=true;setTimeout(()=>beginQuestions(true),250)}else render();
  });
}

function beginQuestions(withGaze){state.gaze.enabled=withGaze;state.startedAt=Date.now();state.qStartedAt=Date.now();state.visitedQuestions.add(state.questions[0].no);state.answers[state.questions[0].no]={current_visit_index:0,visit_durations:[]};state.route='quiz';render()}
function gazeStatusHtml(){if(!state.gaze.enabled)return '<span class="gaze-status paused"><span class="gaze-dot"></span>시선 기록 꺼짐</span>';const paused=state.gaze.status==='paused';return `<span id="gazeStatus" class="gaze-status ${paused?'paused':''}"><span class="gaze-dot"></span>${paused?'시선 기록 일시 중지':'시선 기록 중'}</span>`}
function updateGazeStatus(){const el=document.querySelector('#gazeStatus');if(el){const paused=state.gaze.status==='paused';el.className='gaze-status '+(paused?'paused':'');el.innerHTML=`<span class="gaze-dot"></span>${paused?'시선 기록 일시 중지':'시선 기록 중'}`}}

function renderQuiz(){
  const q=state.questions[state.current],a=state.answers[q.no]||{};
  app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">MINI MOCK TEST</div><h2>${q.type} · ${q.no}번</h2></div><div class="question-tools">${gazeStatusHtml()}<button class="btn ghost" id="bookmark">${a.bookmarked?'★ 저장됨':'☆ 책갈피'}</button><button class="btn warn" id="submitQuiz">제출</button></div></div><div class="progress">${state.questions.map((x,i)=>`<button data-q="${i}" class="${i===state.current?'current':''} ${state.answers[x.no]?.selected?'done':''} ${state.answers[x.no]?.bookmarked?'bookmarked':''}">${x.no}</button>`).join('')}</div><div class="quiz-grid"><article class="panel" data-gaze-zone="passage"><h2>${q.title}</h2><div class="passage">${q.passage}</div></article><aside class="panel" data-gaze-zone="choices"><div class="meta">답을 고르세요</div><div class="choices">${q.choices.map((c,i)=>`<button class="choice ${a.selected===i+1?'selected':''}" data-choice="${i+1}">${['①','②','③','④','⑤'][i]} ${c}</button>`).join('')}</div><h3>얼마나 확신하나요?</h3><div class="confidence">${[1,2,3,4,5].map(n=>`<button data-conf="${n}" class="${a.confidence===n?'selected':''}" ${!a.selected?'disabled':''}>${n}</button>`).join('')}</div><div class="meta" style="margin-top:9px">1 낮음 · 5 높음</div><div class="nav"><button class="btn ghost" id="prev" ${state.current===0?'disabled':''}>이전</button><button class="btn" id="next">${state.current===state.questions.length-1?'제출하기':'다음 문제'}</button></div></aside></div>`);
  document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{const x=state.answers[q.no]||{};if(x.selected&&x.selected!==+b.dataset.choice)x.confidence=null;x.selected=+b.dataset.choice;state.answers[q.no]=x;render()});
  document.querySelectorAll('[data-conf]').forEach(b=>b.onclick=()=>{state.answers[q.no]={...(state.answers[q.no]||{}),confidence:+b.dataset.conf};render()});
  document.querySelector('#bookmark').onclick=()=>{state.answers[q.no]={...(state.answers[q.no]||{}),bookmarked:!a.bookmarked};render()};
  document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>move(+b.dataset.q));document.querySelector('#prev').onclick=()=>move(state.current-1);document.querySelector('#next').onclick=()=>state.current===state.questions.length-1?confirmSubmit():move(state.current+1);document.querySelector('#submitQuiz').onclick=confirmSubmit;
}

async function submitQuiz(){
  state.gaze.enabled=false;clearInterval(state.gaze.timer);if(window.webgazer&&state.gaze.ready)webgazer.pause();
  const answers=state.questions.map(q=>({question_no:q.no,...(state.answers[q.no]||{})}));const elapsed_seconds=Math.round((Date.now()-state.startedAt)/1000);
  const r=await api('/api/attempts',{method:'POST',body:JSON.stringify({answers,elapsed_seconds})});state.attempts=await api('/api/attempts');await openResult(r.attempt_id,true);
}

function gazeBars(g,elapsedSeconds){
  if(g?.passage_pct==null)return '<div class="meta">시선 정보 없음</div>';
  const gazeTime=ms=>`${Math.floor((ms||0)/60000)}분 ${Math.floor(((ms||0)%60000)/1000)}초`;
  const measured=[g.passage_ms,g.choices_ms,g.other_ms].map(ms=>Math.floor((ms||0)/1000));
  const measuredSeconds=measured.reduce((sum,seconds)=>sum+seconds,0);
  const totalSeconds=Math.max(0,Math.round(elapsedSeconds||0));
  const untrackedSeconds=Math.max(0,totalSeconds-measuredSeconds);
  const displayPct=seconds=>totalSeconds?Math.round(seconds/totalSeconds*1000)/10:0;
  const rows=[['지문',displayPct(measured[0]),measured[0]*1000,''],['선택지',displayPct(measured[1]),measured[1]*1000,''],['기타',displayPct(measured[2]),measured[2]*1000,''],['미측정',displayPct(untrackedSeconds),untrackedSeconds*1000,'untracked']];
  return `<div class="gaze-bars">${rows.map(x=>`<div class="gaze-bar"><span>${x[0]}</span><span class="gaze-track"><span class="gaze-fill ${x[3]}" style="display:block;width:${x[1]||0}%"></span></span><b>${x[1]??0}% · ${gazeTime(x[2])}</b></div>`).join('')}<div class="gaze-total"><span>총 체류</span><b>${gazeTime(totalSeconds*1000)}</b></div></div>`;
}

function visitTimes(answer){
  const durations=(Array.isArray(answer.visit_durations)&&answer.visit_durations.length?answer.visit_durations:[answer.elapsed_seconds||0]).slice(0,3);
  return `<span class="visit-times">${durations.map(seconds=>`<span>${fmt(seconds||0)}</span>`).join('<i aria-hidden="true">|</i>')}</span>`;
}

function renderResults(){
  if(!state.result&&state.attempts.length){openResult(state.attempts[0].id);return}const r=state.result;if(!r){app.innerHTML=layout(`<div class="empty"><h2>아직 결과가 없어요</h2><button class="btn" data-go="home">홈으로</button></div>`);bindNav();return}
  const rows=r.answers.filter(a=>state.filter==='all'||state.filter==='wrong'&&!a.correct||state.filter==='attention'&&a.attention||state.filter==='bookmark'&&a.bookmarked);
  app.innerHTML=layout(`<div class="row"><div><div class="eyebrow">RESULT CHECK</div><h1 class="title">지난 결과</h1></div><button class="btn ghost" data-go="home">홈으로</button></div><div class="results"><aside class="panel"><div class="meta">${r.exam_name}</div><div class="score">${r.score}<small style="font-size:22px">점</small></div><p>${r.correct_count}/${r.total}문항 정답 · ${fmt(r.elapsed_seconds)}</p><hr style="border:0;border-top:1px solid var(--line)"><p class="meta">각 문제를 떠난 뒤 다시 돌아와 확인한 횟수를 문항별로 표시합니다.</p><p class="meta">정답이어도 확신도가 낮거나 선택지 시선 40% 이상, 오래 머문 문항은 ‘주의’로 표시됩니다.</p><button class="btn wide" id="toFeedback">전체 해석 보기 →</button></aside><article class="panel"><div class="filterbar">${[['all','전체'],['wrong','오답'],['attention','정답이지만 주의'],['bookmark','책갈피']].map(x=>`<button class="tab ${state.filter===x[0]?'active':''}" data-filter="${x[0]}">${x[1]}</button>`).join('')}</div>${rows.length?rows.map(a=>`<div class="result-row gaze-row"><strong>${a.question_no}번</strong><div><span class="badge ${a.correct?'':'bad'}">${a.correct?'정답':'오답'}</span> ${a.attention?'<span class="badge attn">주의</span>':''}<div class="meta">${a.type} · 확신 ${a.confidence||'—'} · ${fmt(a.elapsed_seconds)} · <span class="revisit-count">다시 본 횟수 ${a.revisit_count||0}회</span></div></div>${gazeBars(a.gaze,a.elapsed_seconds)}<div>${a.bookmarked?'★ 저장':''}</div></div>`).join(''):'<div class="empty">해당하는 문항이 없어요.</div>'}</article></div>`);
  document.querySelector('.content>.row .title').textContent=state.resultFresh?'결과':'지난 결과';
  document.querySelectorAll('.result-row.gaze-row>div:nth-child(2)>.meta').forEach((el,index)=>{
    const answer=rows[index];
    el.innerHTML=el.innerHTML.replace(fmt(answer.elapsed_seconds),visitTimes(answer));
  });
  const history=document.createElement('div');
  history.className='attempt-history';
  history.innerHTML=`<h3>응시 기록</h3>${state.attempts.map((attempt,index)=>`<button class="attempt-item ${attempt.id===r.id?'active':''}" data-attempt-id="${attempt.id}"><span><b>${index===0?'최근 결과':new Date(attempt.created_at).toLocaleDateString('ko-KR')}</b><small>${attempt.exam_name}</small></span><strong>${attempt.score}점</strong></button>`).join('')}`;
  document.querySelector('.results aside').appendChild(history);
  bindNav();
  document.querySelector('.content>.row [data-go="home"]').onclick=()=>{
    shutdownWebGazer();state.resultFresh=false;state.route='home';render();
  };
  document.querySelectorAll('[data-attempt-id]').forEach(b=>b.onclick=()=>openResult(+b.dataset.attemptId));
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;render()});document.querySelector('#toFeedback').onclick=()=>{state.route='feedback';render()};
}

document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pauseWebGazer();else resumeWebGazer();
});
window.addEventListener('pagehide',shutdownWebGazer);
