/* One capital vowel per rime marks where the tone goes. */
const SpellChart = (() => {
  const onsets = ['b','c','ch','d','đ','g','gh','gi','h','k','kh','l','m','n','ng','ngh','nh','p','ph','qu','r','s','t','th','tr','v','x',''];
  const basic = 'A Ă Â E Ê I O Ô Ơ U Ư Y'.split(' ');
  const extended = [
    'Ai Ao Au Ay Âu Ây Eo Êu Ia Iu Oa Oe Oi Ôi Ơi Ua UÔi Ưa Ui Ưi ƯƠi ƯƠu Ưu Uy UYa UYu YÊu IÊu',
    'Am Ăm Âm Em Êm Im Om Ôm Ơm Um Ưm OAm OĂm UÔm ƯƠm IÊm YÊm',
    'An Ăn Ân En Ên In On Ôn Ơn Un Ưn OAn OĂn OEn UÂn UÔn UYn ƯƠn IÊn YÊn UYÊn',
    'Ang Ăng Âng Eng Ong Ông Ung Ưng OAng OĂng OEng UÔng ƯƠng IÊng YÊng',
    'Anh Ênh Inh OAnh UÊnh UYnh',
    'Ac Ăc Âc Ec Oc Ôc Uc Ưc OAc OĂc UÔc ƯƠc IÊc',
    'Ach Êch Ich OAch UÊch UYch',
    'At Ăt Ât Et Êt It Ot Ôt Ơt Ut Ưt OAt OĂt OEt UÂt UÔt ƯƠt IÊt YÊt UYÊt',
    'Ap Ăp Âp Ep Êp Ip Op Ôp Ơp Up Ưp OAp UÔp ƯƠp IÊp',
    'OAi OAo OAy OAu UÂy UYÊu UƠ UÊ UYp UYt'
  ].flatMap(line=>line.split(' ').map(marked=>{
    const first=Array.from(marked).findIndex(letter=>letter!==letter.toLocaleLowerCase('vi'));
    const doubleStart=/^(IÊ|YÊ|UÔ|ƯƠ|OA|OĂ|OE|UÂ|UÊ|UY|UƠ)/.test(marked);
    const toneAt=marked.startsWith('UYÊ')?2:doubleStart?1:first;
    return {text:marked.toLocaleLowerCase('vi'),toneAt};
  }));
  const rimes = [...basic.map(letter=>({text:letter.toLocaleLowerCase('vi'),toneAt:0})),...extended];
  const beginnerBoards = {"b":["a","o","ô","ơ","e","ê","i","u","ư"],"c":["a","o","ô","ơ","u","ư"],"d":["a","o","ô","ơ","e","ê","i","u","ư"],"đ":["a","o","ô","ơ","e","ê","i","u","ư"],"g":["a","o","ô","ơ","u","ư"],"h":["a","o","ô","ơ","e","ê","i","u","ư"],"k":["e","ê","i","y"],"l":["a","o","ô","ơ","e","ê","i","u","ư","y"],"m":["a","o","ô","ơ","e","ê","i","u","ư","y"],"n":["a","o","ô","ơ","e","ê","i","u","ư"],"r":["a","o","ô","ơ","e","ê","i","u","ư","y"],"s":["a","o","ô","ơ","e","ê","i","u","ư","y"],"t":["a","o","ô","ơ","e","ê","i","u","ư","y"],"v":["a","o","ô","ơ","e","ê","i","u","ư","y"],"x":["a","o","ô","ơ","e","ê","i","u","ư"],"ch":["a","o","ô","ơ","e","ê","i","u","ư"],"gh":["e","ê","i"],"gi":["a","o","ô","ơ","e","ê","u","ư"],"kh":["a","o","ô","ơ","e","ê","i","u","ư"],"ng":["a","o","ô","ơ","u","ư"],"nh":["a","o","ô","ơ","e","ê","i","u","ư"],"ngh":["e","ê","i"],"ph":["a","o","ô","ơ","e","ê","i","u","ư"],"qu":["a","ơ","e","ê","y"],"th":["a","o","ô","ơ","e","ê","i","u","ư"]};
  const tones = [
    {name:'ngang',mark:''},{name:'sắc',mark:'\u0301'},{name:'huyền',mark:'\u0300'},
    {name:'hỏi',mark:'\u0309'},{name:'ngã',mark:'\u0303'},{name:'nặng',mark:'\u0323'}
  ];
  const sounds={b:'bờ',c:'cờ',ch:'chờ',d:'dờ',đ:'đờ',g:'gờ',gh:'gờ',gi:'giờ',h:'hờ',k:'cờ',kh:'khờ',l:'lờ',m:'mờ',n:'nờ',ng:'ngờ',ngh:'ngờ',nh:'nhờ',p:'pờ',ph:'phờ',qu:'quờ',r:'rờ',s:'sờ',t:'tờ',th:'thờ',tr:'trờ',v:'vờ',x:'xờ'};
  const allowed=(onset,vowel)=>{
    if(vowel==='ă'||vowel==='â')return false;
    const front=/^[eiêy]/.test(vowel);
    if(['k','gh','ngh'].includes(onset))return front && !((onset==='gh'||onset==='ngh')&&vowel.startsWith('y'));
    if(['c','g','ng'].includes(onset)&&front)return false;
    if(onset==='qu'&&/^[ouư]/.test(vowel))return false;
    return true;
  };
  function combine(onset,rime){
    return onset+(onset==='gi'&&rime.startsWith('i')?rime.slice(1):rime);
  }
  function marked(rime,index,mark) {
    return (rime.slice(0,index+1)+mark+rime.slice(index+1)).normalize('NFC');
  }
  function rows(onset,all){
    const source=all?rimes:beginnerBoards[onset]?.map(text=>({text,toneAt:0}))??rimes.slice(0,basic.length);
    return source.filter(({text})=>allowed(onset,text)).map(({text,toneAt})=>{
      const base=combine(onset,text);
      const allowedTones=/(ch|[cpt])$/.test(text)?tones.filter(t=>t.name==='sắc'||t.name==='nặng'):tones;
      return {rime:text,base,forms:allowedTones.map(tone=>({...tone,word:combine(onset,marked(text,toneAt,tone.mark))}))};
    });
  }
  const spellRime = rime => {
    const coda=rime.match(/(ch|ng|nh|[cmnpt])$/)?.[0]??'';
    const nucleus=coda?rime.slice(0,-coda.length):rime;
    return [...nucleus, ...(coda?[sounds[coda]??coda]:[])].join(', ');
  };
  function script(onset,row,form) {
    const word=form?.word??row.base;
    const parts=[...(row.rime.length>1?[spellRime(row.rime),row.rime]:[]),
      ...(onset?[sounds[onset],row.rime,row.base]:row.rime.length===1?[row.rime]:[]),
      ...(form?.mark?[form.name,word]:[])];
    return {word, phrase:[word+'!',parts.join(', '),word+'!'].filter(Boolean).join('. '), detail:parts.join(' · ')||word};
  }
  return {onsets,rows,sounds,spellRime,script};
})();
