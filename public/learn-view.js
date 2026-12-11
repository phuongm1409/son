let selectedOnset = null;
let allRimes = false;

function chartButton(text,style,description,activate){
  const button=document.createElement('button');
  button.type='button';
  button.className='learn-box '+style;
  button.lang='vi';
  if(style.includes('no-onset'))button.textContent=text;
  else setGlyph(button,text);
  button.setAttribute('aria-label',description);
  button.onclick=activate;
  return button;
}
function readChart({word,phrase,detail}){
  const feedback=$('#learn-feedback');
  feedback.textContent=word+' · '+detail;
  stopAudio();
  if(!('speechSynthesis' in window)){
    feedback.textContent+=' · Vietnamese audio is unavailable on this device.';
    return;
  }
  const audio=new SpeechSynthesisUtterance(phrase);
  const voice=speechSynthesis.getVoices().find(candidate=>/^vi([-_]|$)/i.test(candidate.lang));
  if(voice)audio.voice=voice;
  audio.lang='vi-VN';
  audio.rate=.83;
  audio.onerror=event=>{
    if(event.error!=='canceled'&&event.error!=='interrupted'&&!$('#learn').hidden)
      feedback.textContent=word+' · '+detail+' · Vietnamese audio is unavailable on this device.';
  };
  speechSynthesis.speak(audio);
}

function showLearn(){
  screen($('#learn'));
  selectedOnset=null;
  allRimes=false;
  $('#learn-pick').hidden=false;
  $('#learn-chart').hidden=true;
  $('#learn-feedback').textContent='';
  const picker=$('#onset-picker');
  const open=onset=>{
    selectedOnset=onset;
    $('#learn-pick').hidden=true;
    $('#learn-chart').hidden=false;
    drawLearnChart();
    $('#learn-chart-back').focus();
  };
  picker.replaceChildren(...SpellChart.onsets.filter(Boolean).map((onset,index)=>chartButton(
    onset.toLocaleUpperCase('vi'),index%2?'alt':'',onset,()=>open(onset)
  )));
  $('#onset-extra').replaceChildren(chartButton('Không có phụ âm đầu','gold no-onset','Không có phụ âm đầu',()=>open('')));
  picker.firstElementChild.focus();
}

function drawLearnChart(){
  $('#learn-feedback').textContent='';
  const onset=selectedOnset;
  const name=onset||'Không có phụ âm đầu';
  $('#learn-current').textContent=onset?onset.toLocaleUpperCase('vi'):name;
  const heading=chartButton(onset?onset.toLocaleUpperCase('vi'):name,onset?'gold':'gold no-onset',name,()=>{
    const sound=SpellChart.sounds[onset]||name;
    readChart({word:name,phrase:sound,detail:sound});
  });
  $('#learn-onset').replaceChildren(heading);
  $('#learn-simple').setAttribute('aria-pressed',!allRimes);
  $('#learn-all').setAttribute('aria-pressed',allRimes);
  const grid=$('#learn-grid');
  grid.replaceChildren(...SpellChart.rows(onset,allRimes).map(row=>{
    const line=document.createElement('div');
    line.className='learn-row';
    const vowel=chartButton(row.rime,'vowel','Vần '+row.rime,()=>readChart(SpellChart.script('',{...row,base:row.rime})));
    const base=chartButton(row.base,'gold','Ghép '+row.base,()=>readChart(SpellChart.script(onset,row)));
    const forms=document.createElement('div');
    forms.className='learn-tones';
    forms.append(...row.forms.map((form,index)=>chartButton(form.word,
      (index%2?'alt ':'')+(form.word.length>=5?'long':''),
      form.word+', thanh '+form.name,()=>readChart(SpellChart.script(onset,row,form)))));
    line.append(vowel,base,forms);
    return line;
  }));
  requestAnimationFrame(drawLearnEdges);
}

function drawLearnEdges(){
  const graph=$('#learn-graph');
  const bounds=graph.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const svg=$('#learn-links');
  svg.setAttribute('viewBox','0 0 '+bounds.width+' '+bounds.height);
  const root=$('#learn-onset').firstElementChild;
  if(!root)return;
  const edges=document.createDocumentFragment();
  function connect(from,to,branch=false){
    const a=from.getBoundingClientRect();
    const b=to.getBoundingClientRect();
    const x=a.right-bounds.left+1;
    const y=a.top+a.height/2-bounds.top;
    const end=b.left-bounds.left-2;
    const target=b.top+b.height/2-bounds.top;
    const bend=x+(end-x)*.52;
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',branch?'M'+x+' '+y+' L'+bend+' '+target+' H'+end:'M'+x+' '+y+' L'+end+' '+target);
    path.setAttribute('marker-end','url(#learn-arrow)');
    edges.append(path);
  }
  for(const row of $('#learn-grid').children){
    const [vowel,syllable,tones]=row.children;
    connect(root,vowel,true);
    connect(vowel,syllable);
    connect(syllable,tones);
  }
  $('#learn-edges').replaceChildren(edges);
}

const chartObserver=new ResizeObserver(drawLearnEdges);
chartObserver.observe($('#learn-graph'));

$('#learn-back').onclick=showMenu;
$('#learn-chart-back').onclick=showLearn;
$('#learn-simple').onclick=()=>{allRimes=false;drawLearnChart();};
$('#learn-all').onclick=()=>{allRimes=true;drawLearnChart();};
$('#challenge-back').onclick=showMenu;
