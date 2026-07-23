(() => {
  'use strict';

  const DATA = window.TOURNAMENT_DATA || [];
  const ZONES = window.ZONE_DEFS || [];
  const BY_ID = Object.fromEntries(DATA.map(item => [item.id, item]));
  const STORAGE_KEY = 'urban_beauty_tournament_minimal_v2';
  const VERSION = 2;

  const CITY_EN = {
    'Вена':'Vienna','Баку':'Baku','Мариехамн':'Mariehamn','Тирана':'Tirana','Лондон':'London',
    'Андорра-ла-Велья':'Andorra la Vella','Ереван':'Yerevan','Минск':'Minsk','Брюссель':'Brussels',
    'София':'Sofia','Сараево':'Sarajevo','Ватикан':'Vatican City','Будапешт':'Budapest','Берлин':'Berlin',
    'Гибралтар':'Gibraltar','Нуук':'Nuuk','Афины':'Athens','Тбилиси':'Tbilisi','Копенгаген':'Copenhagen',
    'Тель-Авив':'Tel Aviv','Дублин':'Dublin','Рейкьявик':'Reykjavík','Севилья':'Seville','Рим':'Rome',
    'Алматы':'Almaty','Никосия':'Nicosia','Приштина':'Pristina','Рига':'Riga','Вильнюс':'Vilnius',
    'Вадуц':'Vaduz','Люксембург':'Luxembourg City','Валлетта':'Valletta','Кишинев':'Chișinău',
    'Монте-Карло':'Monte Carlo','Амстердам':'Amsterdam','Осло':'Oslo','Дуглас':'Douglas','Краков':'Kraków',
    'Лиссабон':'Lisbon','Санкт-Петербург':'Saint Petersburg','Брашов':'Brașov','Сан-Марино':'San Marino',
    'Белфаст':'Belfast','Скопье':'Skopje','Белград':'Belgrade','Братислава':'Bratislava','Любляна':'Ljubljana',
    'Стамбул':'Istanbul','Киев':'Kyiv','Кардифф':'Cardiff','Торсхавн':'Tórshavn','Хельсинки':'Helsinki',
    'Париж':'Paris','Дубровник':'Dubrovnik','Котор':'Kotor','Прага':'Prague','Цюрих':'Zürich',
    'Стокгольм':'Stockholm','Эдинбург':'Edinburgh','Таллин':'Tallinn'
  };

  const ZONE_COLORS = { Z1:'blue', Z2:'green', Z3:'yellow', Z4:'red', Z5:'slate' };

  const CORE_CRITERIA = [
    criterion('architecture','Architecture','duel',25,'Compare architectural strength.'),
    criterion('identity','Distinct Identity','rank',20,'Order the entries from most distinctive to least distinctive.'),
    criterion('atmosphere','Atmosphere','duel',20,'Compare atmosphere and local character.'),
    criterion('experience','Urban Experience','rate',15,'Rate walkability, comfort and quality of stay.'),
    criterion('travel','Travel Appeal','rank',20,'Order the entries by real travel appeal.')
  ];

  const FINAL1_CRITERIA = [
    criterion('architecture','Architecture','duel',35,'Compare architectural force.'),
    criterion('harmony','Visual Harmony','rank',25,'Order the entries by visual coherence.'),
    criterion('identity','Distinct Identity','rank',20,'Order the entries by uniqueness.'),
    criterion('scenic','Scenic Impact','duel',20,'Compare the strength of views and perspectives.')
  ];

  const FINAL2_CRITERIA = [
    criterion('atmosphere','Atmosphere','duel',30,'Compare atmosphere and authenticity.'),
    criterion('walkability','Walkability','rate',20,'Rate pedestrian quality and accessibility.'),
    criterion('urbanLife','Urban Life','rank',20,'Order the entries by vitality and diversity of use.'),
    criterion('preservation','Preservation','rate',15,'Rate cleanliness, preservation and visual order.'),
    criterion('travel','Travel Appeal','rank',15,'Order the entries by travel appeal.')
  ];

  const FINAL3_CRITERIA = [
    criterion('heritage','Heritage','rate',30,'Rate historical importance and continuity.'),
    criterion('culturalIdentity','Cultural Identity','rank',25,'Order the entries by cultural significance.'),
    criterion('iconic','Iconic Status','duel',25,'Compare symbolic and iconic strength.'),
    criterion('emotion','Emotional Impact','duel',20,'Compare the strength of the emotional response.')
  ];

  const STAGE_META = {
    qr1:{title:'Qualification Round 1',short:'QR1',subtitle:'Five geographic zones'},
    q2:{title:'Qualification Round 2',short:'QR2',subtitle:'Second-chance field'},
    main:{title:'Main Groups',short:'Groups',subtitle:'Groups A–D'},
    sf:{title:'Semifinal Pools',short:'SF',subtitle:'Two pools'},
    f1:{title:'Final Round 1',short:'Final 1',subtitle:'Visual Form'},
    f2:{title:'Final Round 2',short:'Final 2',subtitle:'Urban Experience'},
    f3:{title:'Final Round 3',short:'Final 3',subtitle:'Legacy & Icon Status'}
  };

  const app = document.getElementById('app');
  const importFile = document.getElementById('importFile');
  let ui = {
    view:'addresses',
    addressQuery:'',
    addressZone:'ALL',
    scoringGroup:null,
    scoringCriterion:null,
    advancementStage:null,
    advancementGroup:null,
    resultOpen:{},
    dragId:null,
    confirm:null
  };
  let state = loadState();

  function criterion(id,name,type,weight,prompt){ return {id,name,type,weight,prompt}; }
  function freshState(){
    return {
      version:VERSION,
      seed:`${Date.now()}_${Math.random().toString(36).slice(2)}`,
      started:false,
      workflow:'setup',
      currentStage:null,
      stages:{},
      draws:{main:null,sf:null,playoff:null},
      resultsRevealed:{},
      playoff:null,
      champion:null,
      completed:false,
      createdAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
  }
  function loadState(){
    try{
      const raw=localStorage.getItem(STORAGE_KEY);
      if(!raw) return freshState();
      const parsed=JSON.parse(raw);
      if(parsed.version!==VERSION) return freshState();
      parsed.resultsRevealed ||= {};
      parsed.draws ||= {main:null,sf:null,playoff:null};
      return parsed;
    }catch(error){ console.warn(error); return freshState(); }
  }
  function saveState(message){
    state.updatedAt=new Date().toISOString();
    localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
    if(message) toast(message);
  }
  function deepClone(value){ return JSON.parse(JSON.stringify(value)); }
  function hashString(str){
    let h=2166136261>>>0;
    for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
    return h>>>0;
  }
  function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
  function rngFor(label){ return mulberry32(hashString(`${state.seed}|${label}`)); }
  function shuffle(items,rng=Math.random){
    const arr=[...items];
    for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
    return arr;
  }
  function round1(n){ return Math.round(n*10)/10; }
  function clamp(n,min,max){ return Math.max(min,Math.min(max,n)); }
  function stageMeta(key){ return STAGE_META[key] || {title:key,short:key,subtitle:''}; }
  function cityName(p){ return CITY_EN[p.city] || p.city || ''; }
  function streetName(p){ return p.localName || p.street || ''; }
  function flagKey(p){
    const overrides={ENG:'gb-eng',SCO:'gb-sct',WAL:'gb-wls',NIR:'gb-nir'};
    return overrides[p.id] || String(p.iso2 || '').toLowerCase();
  }
  function flagEmoji(p){
    const regional={ENG:'🏴',SCO:'🏴',WAL:'🏴',NIR:'🇬🇧'};
    if(regional[p.id]) return regional[p.id];
    const code=String(p.iso2||'').toUpperCase();
    if(code.length!==2) return '◼';
    return String.fromCodePoint(...[...code].map(ch=>127397+ch.charCodeAt(0)));
  }
  function flagMarkup(p,large=false){
    return `<span class="flag fi fi-${flagKey(p)}${large?' flag-lg':''}" data-fallback="${flagEmoji(p)}" role="img" aria-label="${escapeHtml(p.country)} flag"></span>`;
  }
  function participantLine(id,options={}){
    const p=BY_ID[id]; if(!p) return '';
    const main=options.noStreet?escapeHtml(p.country):escapeHtml(streetName(p));
    const sub=options.country&&!options.noStreet?`<div class="country-full">${escapeHtml(p.country)}</div>`:'';
    return `<div class="country-line">${flagMarkup(p,options.large)}<span class="code">${p.id}</span><div style="min-width:0"><div class="street">${main}</div>${sub}</div></div>`;
  }
  function escapeHtml(value){
    return String(value ?? '').replace(/[&<>'"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
  }

  function circleRounds(ids,label){
    const rng=rngFor(label);
    let list=shuffle(ids,rng);
    if(list.length%2) list.push(null);
    const rounds=[];
    for(let r=0;r<list.length-1;r++){
      const pairs=[];
      for(let i=0;i<list.length/2;i++){
        const a=list[i],b=list[list.length-1-i];
        if(a&&b) pairs.push(rng()<.5?[a,b]:[b,a]);
      }
      rounds.push(pairs);
      list=[list[0],list[list.length-1],...list.slice(1,list.length-1)];
    }
    return rounds;
  }

  function roundsForStage(key,participantCount){
    if(key==='f3' && participantCount<=6) return 2;
    return 2;
  }

  function createSheet(stageKey,group,criterionConfig){
    const rng=rngFor(`${stageKey}|${group.id}|${criterionConfig.id}`);
    if(criterionConfig.type==='duel'){
      const roundCount=roundsForStage(stageKey,group.participantIds.length);
      const pairs=circleRounds(group.participantIds,`${stageKey}|${group.id}|${criterionConfig.id}|pairs`).slice(0,roundCount).flat();
      return {type:'duel',saved:false,pairs:pairs.map((pair,index)=>({id:`P${index+1}`,a:pair[0],b:pair[1],value:5}))};
    }
    if(criterionConfig.type==='rank'){
      return {type:'rank',saved:false,order:shuffle(group.participantIds,rng)};
    }
    return {type:'rate',saved:false,ratings:Object.fromEntries(group.participantIds.map(id=>[id,5]))};
  }

  function createStage(key,groups,criteria){
    const stage={
      key,
      title:stageMeta(key).title,
      groups:deepClone(groups),
      participants:[...new Set(groups.flatMap(g=>g.participantIds))],
      criteria:deepClone(criteria),
      sheets:{},
      status:'scoring',
      results:null,
      advancement:null,
      announcement:{},
      createdAt:new Date().toISOString(),
      lockedAt:null
    };
    for(const group of stage.groups){
      stage.sheets[group.id]={};
      for(const item of stage.criteria) stage.sheets[group.id][item.id]=createSheet(key,group,item);
    }
    return stage;
  }

  function fixedZoneGroups(){
    return ZONES.map(zone=>({
      id:zone.id,
      name:zone.name,
      accent:zone.id,
      participantIds:zone.countries.map(country=>DATA.find(p=>p.country===country)?.id).filter(Boolean)
    }));
  }

  function startTournament(){
    state=freshState();
    state.started=true;
    state.workflow='qr1_scoring';
    state.currentStage='qr1';
    state.stages.qr1=createStage('qr1',fixedZoneGroups(),CORE_CRITERIA);
    ui.view='scoring';
    ui.scoringGroup='Z1';
    ui.scoringCriterion='architecture';
    saveState('Tournament started');
    render();
  }

  function getCurrentStage(){ return state.currentStage ? state.stages[state.currentStage] : null; }
  function stageSheet(stage,groupId,criterionId){ return stage?.sheets?.[groupId]?.[criterionId]; }
  function stageComplete(stage){
    return stage.groups.every(group=>stage.criteria.every(item=>stageSheet(stage,group.id,item.id)?.saved));
  }
  function groupCompletion(stage,groupId){
    const done=stage.criteria.filter(item=>stageSheet(stage,groupId,item.id)?.saved).length;
    return {done,total:stage.criteria.length,percent:stage.criteria.length?done/stage.criteria.length*100:0};
  }
  function stageCompletion(stage){
    const total=stage.groups.length*stage.criteria.length;
    const done=stage.groups.reduce((sum,g)=>sum+stage.criteria.filter(c=>stageSheet(stage,g.id,c.id)?.saved).length,0);
    return {done,total,percent:total?done/total*100:0};
  }

  function criterionScoresForGroup(stage,group,criterionConfig){
    const sheet=stageSheet(stage,group.id,criterionConfig.id);
    const scores=Object.fromEntries(group.participantIds.map(id=>[id,0]));
    if(!sheet) return scores;
    if(sheet.type==='duel'){
      const totals=Object.fromEntries(group.participantIds.map(id=>[id,0]));
      const counts=Object.fromEntries(group.participantIds.map(id=>[id,0]));
      for(const pair of sheet.pairs){
        totals[pair.a]+=Number(pair.value)*10;
        totals[pair.b]+=(10-Number(pair.value))*10;
        counts[pair.a]++;counts[pair.b]++;
      }
      for(const id of group.participantIds) scores[id]=counts[id]?totals[id]/counts[id]:50;
    }else if(sheet.type==='rank'){
      const n=sheet.order.length;
      sheet.order.forEach((id,index)=>{scores[id]=n<=1?100:100*(n-1-index)/(n-1);});
    }else{
      for(const id of group.participantIds) scores[id]=Number(sheet.ratings[id]??5)*10;
    }
    return scores;
  }

  function sourceScoreFor(key,id){
    if(key==='q2') return scoreFromStage('qr1',id,'total');
    if(key==='sf') return scoreFromStage('main',id,'total');
    return 0;
  }
  function scoreFromStage(stageKey,id,field='total'){
    const results=state.stages[stageKey]?.results;
    return results?.byId?.[id]?.[field] ?? 0;
  }

  function calculateStageResults(stage){
    const byId={};
    const rankingByGroup={};
    for(const group of stage.groups){
      const criterionMap={};
      for(const c of stage.criteria) criterionMap[c.id]=criterionScoresForGroup(stage,group,c);
      for(const id of group.participantIds){
        const criteria={};
        let roundScore=0;
        for(const c of stage.criteria){
          const value=criterionMap[c.id][id];
          criteria[c.id]=round1(value);
          roundScore+=value*c.weight/100;
        }
        roundScore=round1(roundScore);
        let total=roundScore;
        if(stage.key==='q2') total=round1(roundScore*.9+sourceScoreFor(stage.key,id)*.1);
        if(stage.key==='sf') total=round1(roundScore*.85+sourceScoreFor(stage.key,id)*.15);
        if(stage.key==='f2') total=round1(scoreFromStage('f1',id,'roundScore')*.55+roundScore*.45);
        if(stage.key==='f3') total=round1(scoreFromStage('f1',id,'roundScore')*.4+scoreFromStage('f2',id,'roundScore')*.3+roundScore*.3);
        byId[id]={id,groupId:group.id,criteria,roundScore,total};
      }
      rankingByGroup[group.id]=sortIds(group.participantIds,(id)=>byId[id]);
      rankingByGroup[group.id].forEach((id,index)=>{byId[id].place=index+1;});
    }
    return {byId,rankingByGroup,calculatedAt:new Date().toISOString()};
  }

  function sortIds(ids,getRecord){
    return [...ids].sort((a,b)=>{
      const A=getRecord(a),B=getRecord(b);
      const diff=(B?.total??0)-(A?.total??0);
      if(Math.abs(diff)>.001) return diff;
      const ar=(B?.roundScore??0)-(A?.roundScore??0);
      if(Math.abs(ar)>.001) return ar;
      return hashString(`${state.seed}|tie|${a}`)-hashString(`${state.seed}|tie|${b}`);
    });
  }

  function advancementConfig(stage){
    if(stage.key==='qr1') return [
      {key:'direct',label:'Main Round',count:5,tone:'direct'},
      {key:'second',label:'Qualification Round 2',count:3,tone:'second'}
    ];
    if(stage.key==='q2') return [{key:'direct',label:'Main Round',count:7,tone:'direct'}];
    if(stage.key==='main') return [
      {key:'directFinal',label:'Final Stage',count:2,tone:'direct'},
      {key:'semifinal',label:'Semifinal Pools',count:4,tone:'semifinal'}
    ];
    if(stage.key==='sf') return [{key:'final',label:'Final Stage',count:4,tone:'direct'}];
    if(stage.key==='f1') return [{key:'continue',label:'Final Round 2',count:10,tone:'direct'}];
    if(stage.key==='f2') return [{key:'continue',label:'Final Round 3',count:6,tone:'direct'}];
    if(stage.key==='f3') return [{key:'playoff',label:'Final Four',count:4,tone:'playoff'}];
    return [];
  }

  function createAdvancement(stage){
    const config=advancementConfig(stage);
    const advancement={};
    const announcement={};
    for(const group of stage.groups){
      const ranking=stage.results.rankingByGroup[group.id];
      let cursor=0;
      advancement[group.id]={};
      announcement[group.id]={};
      for(const category of config){
        const ids=ranking.slice(cursor,cursor+category.count);
        cursor+=category.count;
        advancement[group.id][category.key]=ids;
        announcement[group.id][category.key]={
          order:shuffle(ids,rngFor(`${stage.key}|${group.id}|${category.key}|announcement`)),
          revealed:[]
        };
      }
      advancement[group.id].eliminated=ranking.slice(cursor);
    }
    stage.advancement=advancement;
    stage.announcement=announcement;
  }

  function lockStage(){
    const stage=getCurrentStage();
    if(!stage || !stageComplete(stage)) return;
    stage.results=calculateStageResults(stage);
    createAdvancement(stage);
    stage.status='locked';
    stage.lockedAt=new Date().toISOString();
    state.workflow=`${stage.key}_advancement`;
    ui.view='advancement';
    ui.advancementStage=stage.key;
    ui.advancementGroup=stage.groups[0].id;
    saveState('Stage locked');
    render();
  }

  function categoryConfig(stage,key){ return advancementConfig(stage).find(item=>item.key===key); }
  function revealedCategoryFor(stage,groupId,id){
    const groupAnn=stage.announcement?.[groupId]||{};
    for(const [key,value] of Object.entries(groupAnn)) if(value.revealed.includes(id)) return key;
    return null;
  }
  function allSlotsRevealed(stage,groupId){
    return advancementConfig(stage).every(category=>{
      const record=stage.announcement[groupId]?.[category.key];
      return record && record.revealed.length===record.order.length;
    });
  }
  function allAnnouncementsComplete(stage){ return stage.groups.every(group=>allSlotsRevealed(stage,group.id)); }
  function revealSlot(stageKey,groupId,categoryKey){
    const stage=state.stages[stageKey];
    const record=stage?.announcement?.[groupId]?.[categoryKey];
    if(!record || record.revealed.length>=record.order.length) return;
    record.revealed.push(record.order[record.revealed.length]);
    saveState();
    render();
  }

  function idsFromAdvancement(stageKey,categoryKey){
    const stage=state.stages[stageKey]; if(!stage?.advancement) return [];
    return stage.groups.flatMap(group=>stage.advancement[group.id]?.[categoryKey]||[]);
  }

  function continueAfterAdvancement(){
    const stage=getCurrentStage();
    if(!stage || !allAnnouncementsComplete(stage)) return;
    if(stage.key==='qr1'){
      const participants=idsFromAdvancement('qr1','second');
      const groups=[{id:'Q2',name:'Qualification Round 2',accent:'Z5',participantIds:participants}];
      state.stages.q2=createStage('q2',groups,CORE_CRITERIA);
      state.currentStage='q2';state.workflow='q2_scoring';ui.view='scoring';resetScoringUi('q2');
    }else if(stage.key==='q2'){
      state.workflow='main_draw';ui.view='draw';
    }else if(stage.key==='main'){
      state.workflow='sf_draw';ui.view='draw';
    }else if(stage.key==='sf'){
      const direct=idsFromAdvancement('main','directFinal');
      const viaSf=idsFromAdvancement('sf','final');
      const participants=[...direct,...viaSf];
      state.stages.f1=createStage('f1',[{id:'FINAL',name:'Final Stage',accent:'Z1',participantIds:shuffle(participants,rngFor('f1|order'))}],FINAL1_CRITERIA);
      state.currentStage='f1';state.workflow='f1_scoring';ui.view='final';resetScoringUi('f1');
    }else if(stage.key==='f1'){
      const participants=idsFromAdvancement('f1','continue');
      state.stages.f2=createStage('f2',[{id:'FINAL',name:'Final Stage',accent:'Z2',participantIds:shuffle(participants,rngFor('f2|order'))}],FINAL2_CRITERIA);
      state.currentStage='f2';state.workflow='f2_scoring';ui.view='final';resetScoringUi('f2');
    }else if(stage.key==='f2'){
      const participants=idsFromAdvancement('f2','continue');
      state.stages.f3=createStage('f3',[{id:'FINAL',name:'Final Stage',accent:'Z4',participantIds:shuffle(participants,rngFor('f3|order'))}],FINAL3_CRITERIA);
      state.currentStage='f3';state.workflow='f3_scoring';ui.view='final';resetScoringUi('f3');
    }else if(stage.key==='f3'){
      state.workflow='playoff_draw';ui.view='draw';
    }
    saveState();render();
  }

  function resetScoringUi(stageKey){
    const stage=state.stages[stageKey];
    ui.scoringGroup=stage?.groups[0]?.id||null;
    ui.scoringCriterion=stage?.criteria[0]?.id||null;
  }

  function qualificationField(){ return [...idsFromAdvancement('qr1','direct'),...idsFromAdvancement('q2','direct')]; }

  function generateMainDraw(){
    const participants=qualificationField();
    if(participants.length!==32) return;
    const sorted=[...participants].sort((a,b)=>qualificationSeed(b)-qualificationSeed(a));
    const pots=[];
    for(let i=0;i<8;i++) pots.push(sorted.slice(i*4,i*4+4));
    const groups=['A','B','C','D'].map(id=>({id,name:`Group ${id}`,accent:`Z${((id.charCodeAt(0)-65)%5)+1}`,participantIds:[]}));
    pots.forEach((pot,index)=>{
      const candidates=shuffle(pot,rngFor(`main|pot|${index}`));
      const available=shuffle(groups,rngFor(`main|groups|${index}`));
      candidates.forEach(candidate=>{
        available.sort((g1,g2)=>zoneCount(g1,candidate)-zoneCount(g2,candidate));
        available.shift().participantIds.push(candidate);
      });
    });
    state.draws.main={groups:deepClone(groups),createdAt:new Date().toISOString()};
    state.stages.main=createStage('main',groups,CORE_CRITERIA);
    state.currentStage='main';state.workflow='main_scoring';resetScoringUi('main');
    saveState('Main groups drawn');render();
  }
  function qualificationSeed(id){
    return scoreFromStage('q2',id,'total') || scoreFromStage('qr1',id,'total') || 0;
  }
  function zoneCount(group,candidateId){
    const zone=BY_ID[candidateId]?.zone;
    return group.participantIds.filter(id=>BY_ID[id]?.zone===zone).length;
  }

  function generateSfDraw(){
    const pools={SF1:[],SF2:[]};
    const main=state.stages.main;
    for(const group of main.groups){
      const ids=shuffle(main.advancement[group.id].semifinal,rngFor(`sf|${group.id}`));
      pools.SF1.push(...ids.slice(0,2));pools.SF2.push(...ids.slice(2,4));
    }
    pools.SF1=shuffle(pools.SF1,rngFor('sf|pool1'));
    pools.SF2=shuffle(pools.SF2,rngFor('sf|pool2'));
    const groups=[
      {id:'SF1',name:'Semifinal Pool 1',accent:'Z1',participantIds:pools.SF1},
      {id:'SF2',name:'Semifinal Pool 2',accent:'Z4',participantIds:pools.SF2}
    ];
    state.draws.sf={groups:deepClone(groups),createdAt:new Date().toISOString()};
    state.stages.sf=createStage('sf',groups,CORE_CRITERIA);
    state.currentStage='sf';state.workflow='sf_scoring';resetScoringUi('sf');
    saveState('Semifinal pools drawn');render();
  }

  function generatePlayoffDraw(){
    const ids=idsFromAdvancement('f3','playoff');
    if(ids.length!==4) return;
    const shuffled=shuffle(ids,rngFor(`playoff|${Date.now()}`));
    state.draws.playoff={pairs:[[shuffled[0],shuffled[1]],[shuffled[2],shuffled[3]]],createdAt:new Date().toISOString()};
    state.playoff={pairs:deepClone(state.draws.playoff.pairs),phase:'drawn',semis:[],final:null,third:null,champion:null};
    state.currentStage='playoff';state.workflow='playoff';ui.view='final';
    saveState('Final Four drawn');render();
  }

  function finalIndexes(id){
    const visual=scoreFromStage('f1',id,'roundScore');
    const experience=scoreFromStage('f2',id,'roundScore');
    const legacy=scoreFromStage('f3',id,'roundScore');
    const overall=scoreFromStage('f3',id,'total');
    return {visual,experience,legacy,overall};
  }
  function compareIndex(a,b,formula){
    const A=finalIndexes(a),B=finalIndexes(b);
    const av=formula(A),bv=formula(B);
    if(Math.abs(av-bv)<.001) return hashString(`${state.seed}|playoff|${a}`)>hashString(`${state.seed}|playoff|${b}`)?a:b;
    return av>bv?a:b;
  }
  function resolveSemifinals(){
    if(!state.playoff || state.playoff.phase!=='drawn') return;
    state.playoff.semis=state.playoff.pairs.map(pair=>{
      const winner=compareIndex(pair[0],pair[1],s=>s.overall*.5+s.visual*.3+s.experience*.2);
      return {pair,winner,loser:pair.find(id=>id!==winner)};
    });
    state.playoff.phase='semis';saveState('Semifinals resolved');render();
  }
  function resolveFinals(){
    if(!state.playoff || state.playoff.phase!=='semis') return;
    const finalists=state.playoff.semis.map(m=>m.winner);
    const thirdPlayers=state.playoff.semis.map(m=>m.loser);
    const champion=compareIndex(finalists[0],finalists[1],s=>s.overall*.45+s.visual*.25+s.legacy*.2+s.experience*.1);
    const third=compareIndex(thirdPlayers[0],thirdPlayers[1],s=>s.overall*.5+s.experience*.3+s.legacy*.2);
    state.playoff.final={pair:finalists,winner:champion,loser:finalists.find(id=>id!==champion)};
    state.playoff.third={pair:thirdPlayers,winner:third,loser:thirdPlayers.find(id=>id!==third)};
    state.playoff.champion=champion;state.champion=champion;state.playoff.phase='complete';state.workflow='complete';state.completed=true;
    saveState('Tournament complete');render();
  }

  function scoringStageKeys(){ return ['qr1','q2','main','sf','f1','f2','f3']; }
  function completedStages(){ return scoringStageKeys().filter(key=>state.stages[key]?.status==='locked'); }
  function isScoringWorkflow(){ return /_scoring$/.test(state.workflow); }
  function isAdvancementWorkflow(){ return /_advancement$/.test(state.workflow); }
  function drawNeeded(){ return ['main_draw','sf_draw','playoff_draw'].includes(state.workflow); }

  function render(){
    app.innerHTML=`<div class="app">${renderHeader()}<main class="main">${renderView()}</main>${renderConfirm()}</div>`;
    bindEvents();
    ensureFlagFallback();
  }


  function ensureFlagFallback(){
    if(typeof window==='undefined' || typeof getComputedStyle!=='function') return;
    window.setTimeout(()=>{
      const sample=document.querySelector('.flag');
      if(sample && getComputedStyle(sample).backgroundImage==='none') document.body.classList.add('flags-fallback');
      else document.body.classList.remove('flags-fallback');
    },700);
  }

  function renderHeader(){
    const views=[
      ['addresses','Addresses'],['draw','Draw'],['scoring','Scoring'],['advancement','Advancement'],['final','Final'],['results','Results']
    ];
    return `<header class="header"><div class="header-inner">
      <div class="brand-row">
        <div class="brand"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><span class="brand-copy"><strong>Urban Beauty Tournament</strong><span>60 streets & squares</span></span></div>
        <div class="header-tools">
          <button class="small-btn" data-action="export">Export</button>
          <button class="small-btn" data-action="import">Import</button>
          <button class="small-btn" data-action="reset">Reset</button>
        </div>
      </div>
      <nav class="nav">${views.map(([id,label])=>`<button class="${ui.view===id?'active':''}" data-view="${id}">${label}${viewHasAction(id)?'<span class="nav-dot"></span>':''}</button>`).join('')}</nav>
    </div></header>`;
  }
  function viewHasAction(view){
    if(view==='draw') return !state.started || drawNeeded();
    if(view==='scoring') return isScoringWorkflow() && !['f1','f2','f3'].includes(state.currentStage);
    if(view==='advancement') return isAdvancementWorkflow();
    if(view==='final') return ['f1','f2','f3','playoff'].includes(state.currentStage);
    return false;
  }
  function renderView(){
    if(ui.view==='addresses') return renderAddresses();
    if(ui.view==='draw') return renderDraw();
    if(ui.view==='scoring') return renderScoring(false);
    if(ui.view==='advancement') return renderAdvancement();
    if(ui.view==='final') return renderFinal();
    return renderResults();
  }

  function renderPageHead(title,subtitle='',actions=''){
    return `<div class="page-head"><div><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div><div class="page-actions">${actions}</div></div>`;
  }

  function renderAddresses(){
    const filtered=DATA.filter(p=>{
      const q=ui.addressQuery.trim().toLowerCase();
      const matchZone=ui.addressZone==='ALL'||p.zone===ui.addressZone;
      const matchQ=!q||[p.country,p.id,streetName(p),cityName(p)].join(' ').toLowerCase().includes(q);
      return matchZone&&matchQ;
    });
    return `${renderPageHead('Addresses','The only section with photography.')}
      <div class="filter-row">
        <input class="search" data-input="address-search" value="${escapeHtml(ui.addressQuery)}" placeholder="Search country, code or address" />
        <div class="zone-tabs"><button class="tab-pill ${ui.addressZone==='ALL'?'active':''}" data-zone-filter="ALL">All</button>${ZONES.map(z=>`<button class="tab-pill zone-${z.id} ${ui.addressZone===z.id?'active':''}" data-zone-filter="${z.id}">${z.name}</button>`).join('')}</div>
      </div>
      <div class="address-grid">${filtered.map(renderAddressCard).join('')}</div>`;
  }
  function renderAddressCard(p){
    return `<article class="address-card">
      <img class="address-photo" src="${p.image}" alt="${escapeHtml(streetName(p))}" loading="lazy">
      <div class="address-body">
        <div class="address-top">${participantLine(p.id,{noStreet:true})}<span class="address-index">${String(p.guideIndex).padStart(2,'0')}</span></div>
        <h3>${escapeHtml(streetName(p))}</h3>
        <div class="city">${escapeHtml(cityName(p))} · ${escapeHtml(p.coordinates)}</div>
        <div class="desc">${escapeHtml(p.description)}</div>
        <div class="address-meta"><div>DON'T MISS<b>${escapeHtml(p.notMiss)}</b></div><div>BEST TIME<b>${escapeHtml(p.bestTime)}</b></div></div>
      </div>
    </article>`;
  }

  function renderDraw(){
    if(!state.started){
      return `${renderPageHead('Draw','Fixed qualification zones. Random draws begin after Qualification Round 2.','<button class="btn btn-primary btn-lg" data-action="start">Start tournament</button>')}${renderZoneDraw(fixedZoneGroups())}`;
    }
    if(state.workflow==='main_draw'){
      return `${renderPageHead('Main Group Draw','32 entries · four groups of eight','<button class="btn btn-blue btn-lg" data-action="draw-main">Generate draw</button>')}${state.draws.main?renderDrawGroups(state.draws.main.groups):renderEmpty('Draw not generated','The draw creates balanced random groups without publishing qualification positions.')}`;
    }
    if(state.workflow==='sf_draw'){
      return `${renderPageHead('Semifinal Pool Draw','16 entries · two pools of eight','<button class="btn btn-blue btn-lg" data-action="draw-sf">Generate draw</button>')}${state.draws.sf?renderDrawGroups(state.draws.sf.groups):renderEmpty('Draw not generated','Each pool receives two entries from every main group in random order.')}`;
    }
    if(state.workflow==='playoff_draw'){
      return `${renderPageHead('Final Four Draw','Four entries · random semifinal pairings','<button class="btn btn-blue btn-lg" data-action="draw-playoff">Generate bracket</button>')}${renderEmpty('Bracket not generated','All four semifinal positions are assigned randomly.')}`;
    }
    if(state.draws.playoff && ['playoff','complete'].includes(state.workflow)){
      return `${renderPageHead('Final Four Draw','Random semifinal pairings','<button class="btn btn-quiet" data-view="final">Open bracket</button>')}${renderPlayoffPairDraw()}`;
    }
    if(state.draws.sf && ['sf_scoring','sf_advancement','f1_scoring','f1_advancement','f2_scoring','f2_advancement','f3_scoring','f3_advancement'].includes(state.workflow)){
      return `${renderPageHead('Semifinal Pool Draw','Locked')}${renderDrawGroups(state.draws.sf.groups)}`;
    }
    if(state.draws.main && !['qr1_scoring','qr1_advancement','q2_scoring','q2_advancement'].includes(state.workflow)){
      return `${renderPageHead('Main Group Draw','Locked')}${renderDrawGroups(state.draws.main.groups)}`;
    }
    return `${renderPageHead('Qualification Zones','Fixed geographic allocation')}${renderZoneDraw(fixedZoneGroups())}`;
  }
  function renderZoneDraw(groups){
    return `<div class="draw-grid">${groups.map(group=>`<section class="draw-group"><div class="zone-accent ${group.id}"></div><div class="draw-group-head"><b>${escapeHtml(group.name)}</b><span class="draw-note">${group.participantIds.length}</span></div><div class="draw-group-list">${group.participantIds.map(id=>`<div class="draw-entry">${participantLine(id)}</div>`).join('')}</div></section>`).join('')}</div>`;
  }
  function renderDrawGroups(groups){
    return `<div class="draw-grid">${groups.map(group=>`<section class="draw-group"><div class="draw-group-head"><b>${escapeHtml(group.name)}</b><span class="draw-note">${group.participantIds.length}</span></div><div class="draw-group-list">${group.participantIds.map(id=>`<div class="draw-entry">${participantLine(id)}</div>`).join('')}</div></section>`).join('')}</div>`;
  }
  function renderPlayoffPairDraw(){
    return `<div class="draw-grid">${state.draws.playoff.pairs.map((pair,index)=>`<section class="draw-group"><div class="draw-group-head"><b>Semifinal ${index+1}</b></div><div class="draw-group-list">${pair.map(id=>`<div class="draw-entry">${participantLine(id)}</div>`).join('')}</div></section>`).join('')}</div>`;
  }
  function renderEmpty(title,text){ return `<div class="empty-state"><b>${title}</b><p>${text}</p></div>`; }

  function renderScoring(isFinal=false){
    const stage=getCurrentStage();
    const allowed=isFinal?['f1','f2','f3'].includes(state.currentStage):stage&&!['f1','f2','f3','playoff'].includes(state.currentStage);
    if(!stage || !allowed || stage.status!=='scoring'){
      const text=isFinal?'No final scorecard is active.':'No scorecard is active.';
      return `${renderPageHead(isFinal?'Final':'Scoring',text)}${renderEmpty('No active scoring stage',drawNeeded()?'Complete the draw first.':'Open the active tournament section.')}`;
    }
    const group=stage.groups.find(g=>g.id===ui.scoringGroup)||stage.groups[0];
    const criterionConfig=stage.criteria.find(c=>c.id===ui.scoringCriterion)||stage.criteria[0];
    ui.scoringGroup=group.id;ui.scoringCriterion=criterionConfig.id;
    const completion=stageCompletion(stage);
    const actions=stageComplete(stage)?'<button class="btn btn-green btn-lg" data-action="lock-stage">Lock stage</button>':'';
    return `${renderPageHead(stage.title,stageMeta(stage.key).subtitle,actions)}
      ${isFinal?`<div style="margin-bottom:22px">${renderFinalTable()}</div>`:''}
      <div class="kpi-strip"><div class="kpi"><b>${stage.participants.length}</b><span>Entries</span></div><div class="kpi"><b>${stage.groups.length}</b><span>Groups</span></div><div class="kpi"><b>${completion.done}/${completion.total}</b><span>Saved sheets</span></div><div class="kpi"><b>${Math.round(completion.percent)}%</b><span>Complete</span></div></div>
      <div class="group-tabs" style="margin-bottom:14px">${stage.groups.map(g=>{const c=groupCompletion(stage,g.id);return `<button class="tab-pill zone-${g.accent||''} ${g.id===group.id?'active':''} ${c.done===c.total?'complete':''}" data-scoring-group="${g.id}">${escapeHtml(g.name)}</button>`;}).join('')}</div>
      <div class="scoring-shell">
        <aside class="scoring-side"><div class="side-head"><b>${escapeHtml(group.name)}</b><span>${group.participantIds.length} entries</span></div><div class="criterion-nav">${stage.criteria.map(c=>{const sheet=stageSheet(stage,group.id,c.id);return `<button class="${criterionConfig.id===c.id?'active':''} ${sheet.saved?'saved':''}" data-scoring-criterion="${c.id}"><span>${escapeHtml(c.name)}</span><span>${c.weight}%</span></button>`;}).join('')}</div></aside>
        <section class="scoring-main">${renderScoreSheet(stage,group,criterionConfig)}</section>
      </div>`;
  }

  function renderScoreSheet(stage,group,c){
    const sheet=stageSheet(stage,group.id,c.id);
    return `<div class="score-head"><div><h2>${escapeHtml(c.name)}</h2><p>${escapeHtml(c.prompt)}</p></div><span class="weight-badge">${c.weight}%</span></div><div class="score-sheet">${sheet.type==='duel'?renderDuelSheet(stage,group,c,sheet):sheet.type==='rank'?renderRankSheet(stage,group,c,sheet):renderRateSheet(stage,group,c,sheet)}<div class="sheet-footer"><span>${sheet.saved?'Saved. Editing remains available until the stage is locked.':'Save this sheet to include it in the stage result.'}</span><button class="btn ${sheet.saved?'btn-quiet':'btn-primary'}" data-action="save-sheet" data-stage="${stage.key}" data-group="${group.id}" data-criterion="${c.id}">${sheet.saved?'Update sheet':'Save sheet'}</button></div></div>`;
  }
  function renderDuelSheet(stage,group,c,sheet){
    return `<div class="duel-table">${sheet.pairs.map((pair,index)=>`<div class="duel-row"><div>${participantLine(pair.a)}</div><div class="split-control"><span class="split-value" data-duel-left="${pair.id}">${pair.value}</span><input class="range" type="range" min="0" max="10" step="1" value="${pair.value}" data-duel="${pair.id}" data-stage="${stage.key}" data-group="${group.id}" data-criterion="${c.id}"><span class="split-value" data-duel-right="${pair.id}">${10-pair.value}</span></div><div>${participantLine(pair.b)}</div></div>`).join('')}</div>`;
  }
  function renderRankSheet(stage,group,c,sheet){
    return `<div class="rank-stack">${sheet.order.map((id,index)=>`<div class="rank-item" draggable="true" data-rank-id="${id}" data-stage="${stage.key}" data-group="${group.id}" data-criterion="${c.id}"><span class="rank-pos">${index+1}</span>${participantLine(id)}<span class="rank-moves"><button data-rank-move="up" data-rank-id="${id}" aria-label="Move up">↑</button><button data-rank-move="down" data-rank-id="${id}" aria-label="Move down">↓</button></span></div>`).join('')}</div>`;
  }
  function renderRateSheet(stage,group,c,sheet){
    return `<div class="rate-table">${group.participantIds.map(id=>`<div class="rate-row"><div>${participantLine(id)}</div><input class="range" type="range" min="1" max="10" step="0.5" value="${sheet.ratings[id]}" data-rate="${id}" data-stage="${stage.key}" data-group="${group.id}" data-criterion="${c.id}"><span class="rate-number" data-rate-value="${id}">${Number(sheet.ratings[id]).toFixed(1)}</span></div>`).join('')}</div>`;
  }

  function renderAdvancement(isFinal=false){
    const keys=completedStages();
    if(!keys.length) return `${renderPageHead('Advancement','Qualified entries are revealed in random order.')}${renderEmpty('No locked stage','Complete and lock a scoring stage first.')}`;
    let key=ui.advancementStage;
    if(!key || !state.stages[key]?.advancement) key=(isAdvancementWorkflow()?state.currentStage:keys[keys.length-1]);
    const stage=state.stages[key];ui.advancementStage=key;
    let group=stage.groups.find(g=>g.id===ui.advancementGroup)||stage.groups[0];ui.advancementGroup=group.id;
    const canContinue=key===state.currentStage&&isAdvancementWorkflow()&&allAnnouncementsComplete(stage);
    return `${renderPageHead(isFinal?'Final Advancement':'Advancement','No scores or positions are shown.',canContinue?'<button class="btn btn-green btn-lg" data-action="continue-stage">Continue tournament</button>':'')}
      ${isFinal?`<div style="margin-bottom:22px">${renderFinalTable()}</div>`:''}
      <div class="stage-tabs" style="margin-bottom:12px">${keys.map(stageKey=>`<button class="tab-pill ${key===stageKey?'active':''}" data-adv-stage="${stageKey}">${stageMeta(stageKey).short}</button>`).join('')}</div>
      <div class="group-tabs" style="margin-bottom:14px">${stage.groups.map(g=>`<button class="tab-pill zone-${g.accent||''} ${g.id===group.id?'active':''}" data-adv-group="${g.id}">${escapeHtml(g.name)}</button>`).join('')}</div>
      ${renderAdvancementGroup(stage,group)}`;
  }
  function renderAdvancementGroup(stage,group){
    const complete=allSlotsRevealed(stage,group.id);
    return `<div class="adv-layout">
      <section class="participant-board"><div class="zone-accent ${group.accent||''}"></div><div class="participant-board-head"><b>${escapeHtml(group.name)}</b><span class="draw-note">${group.participantIds.length} entries</span></div><div class="participant-grid">${group.participantIds.map(id=>renderParticipantTile(stage,group,id,complete)).join('')}</div></section>
      <aside class="slot-board">${advancementConfig(stage).map(category=>renderSlotSection(stage,group,category)).join('')}</aside>
    </div>`;
  }
  function renderParticipantTile(stage,group,id,complete){
    const categoryKey=revealedCategoryFor(stage,group.id,id);
    let className='';
    if(categoryKey) className=categoryConfig(stage,categoryKey)?.tone||'';
    else if(complete && stage.advancement[group.id].eliminated.includes(id)) className='eliminated';
    return `<div class="participant-tile ${className}">${participantLine(id)}</div>`;
  }
  function renderSlotSection(stage,group,category){
    const record=stage.announcement[group.id][category.key];
    return `<section class="slot-section"><h3>${escapeHtml(category.label)}</h3><div class="slots">${record.order.map((id,index)=>{
      const revealed=record.revealed[index];
      return `<button class="slot ${revealed?'filled '+category.tone:''}" data-reveal-slot="${category.key}" data-stage="${stage.key}" data-group="${group.id}" ${revealed?'disabled':''}>${revealed?participantLine(revealed):`Reveal ${index+1}`}</button>`;
    }).join('')}</div></section>`;
  }

  function renderFinal(){
    if(['f1','f2','f3'].includes(state.currentStage) && state.stages[state.currentStage]?.status==='scoring'){
      return renderScoring(true);
    }
    if(['f1_advancement','f2_advancement','f3_advancement'].includes(state.workflow)){
      ui.advancementStage=state.currentStage;ui.advancementGroup='FINAL';
      return renderAdvancement(true);
    }
    if(['playoff_draw'].includes(state.workflow)){
      return `${renderPageHead('Final Four','Random bracket draw pending','<button class="btn btn-blue btn-lg" data-view="draw">Open draw</button>')}${renderFinalTable()}${renderEmpty('Final Four draw required','Open Draw to generate random semifinal pairings.')}`;
    }
    if(state.playoff) return `${renderPageHead('Final Four','No new scoring is added in the knockout.',playoffActions())}${renderFinalTable()}${renderBracket()}`;
    return `${renderPageHead('Final','Final stage begins after the semifinal pools.')}${renderFinalTable()}`;
  }
  function allFinalParticipants(){ return state.stages.f1?.participants || []; }
  function finalStatus(id,stageKey){
    const stage=state.stages[stageKey];
    if(!stage) return {label:'—',class:''};
    if(!stage.participants.includes(id)) return {label:'—',class:''};
    if(stage.status==='scoring') return {label:'Active',class:'pending'};
    const group=stage.groups.find(item=>item.participantIds.includes(id));
    if(!group) return {label:'—',class:''};
    const revealed=revealedCategoryFor(stage,group.id,id);
    if(revealed) return {label:'Qualified',class:'complete'};
    if(allSlotsRevealed(stage,group.id) && stage.advancement[group.id].eliminated.includes(id)) return {label:'Out',class:'out'};
    return {label:'Pending',class:'pending'};
  }
  function renderFinalTable(){
    const ids=shuffle(allFinalParticipants(),rngFor('final|public-table'));
    if(!ids.length) return renderEmpty('Final table not available','Sixteen entries will appear here after the semifinal pools.');
    return `<div class="final-table"><div class="final-table-head"><div>Entry</div><div>Round 1</div><div>Round 2</div><div>Round 3</div><div>Final Four</div></div>${ids.map(id=>{
      const f1=finalStatus(id,'f1'),f2=finalStatus(id,'f2'),f3=finalStatus(id,'f3');
      const playoff=state.playoff?.pairs?.flat().includes(id)?(state.playoff.phase==='complete'?(id===state.champion?'Champion':'Complete'):'Final Four'):'—';
      return `<div class="final-row"><div>${participantLine(id)}</div><div>${roundState(f1)}</div><div>${roundState(f2)}</div><div>${roundState(f3)}</div><div>${playoff==='—'?'—':`<span class="round-state ${id===state.champion?'complete':'pending'}"><i></i>${playoff}</span>`}</div></div>`;
    }).join('')}</div>`;
  }
  function roundState(status){ return status.label==='—'?'—':`<span class="round-state ${status.class}"><i></i>${status.label}</span>`; }
  function playoffActions(){
    if(state.playoff.phase==='drawn') return '<button class="btn btn-blue btn-lg" data-action="resolve-semis">Resolve semifinals</button>';
    if(state.playoff.phase==='semis') return '<button class="btn btn-green btn-lg" data-action="resolve-finals">Resolve final</button>';
    return '<button class="btn btn-quiet" data-view="results">Open final ranking</button>';
  }
  function renderBracket(){
    const p=state.playoff;
    const semiCards=p.pairs.map((pair,index)=>renderMatch(`Semifinal ${index+1}`,pair,p.semis[index]?.winner));
    const finalPair=p.semis.length?p.semis.map(m=>m.winner):[null,null];
    const champion=p.final?.winner||null;
    return `<div class="bracket"><div class="bracket-col">${semiCards.join('')}</div><div class="bracket-link"></div><div class="bracket-col">${renderMatch('Final',finalPair,champion)}${p.semis.length?renderMatch('Third Place',p.semis.map(m=>m.loser),p.third?.winner):''}</div><div class="bracket-link"></div><div class="bracket-col">${champion?renderChampionCard(champion):'<div class="champion-card" style="background:#fff"><span class="label">Champion</span><h2>Pending</h2><p>The winning card appears after the final is resolved.</p></div>'}</div></div>`;
  }
  function renderMatch(label,pair,winner){
    return `<section class="bracket-match"><div class="bracket-match-head">${label}</div>${pair.map(id=>id?`<div class="bracket-team ${winner===id?'winner':''}">${participantLine(id)}</div>`:'<div class="bracket-team">TBD</div>').join('')}</section>`;
  }
  function renderChampionCard(id){
    const p=BY_ID[id];
    return `<div class="champion-card"><span class="label">Tournament Champion</span><div><div class="country-line">${flagMarkup(p,true)}<span class="code">${p.id}</span></div><h2>${escapeHtml(streetName(p))}</h2><p>${escapeHtml(p.country)} · ${escapeHtml(cityName(p))}</p></div></div>`;
  }

  function renderResults(){
    const keys=completedStages();
    const overall=state.completed?renderOverallRanking():'';
    return `${renderPageHead('Results','Scores and positions stay hidden until each stage is opened.')}${overall}<div class="results-list">${keys.map(renderResultStage).join('')}</div>`;
  }
  function renderResultStage(key){
    const stage=state.stages[key];
    const open=Boolean(state.resultsRevealed[key]);
    return `<section class="result-stage"><div class="result-stage-head"><div><h3>${stageMeta(key).title}</h3><p>${stage.groups.length} ${stage.groups.length===1?'group':'groups'} · ${stage.participants.length} entries</p></div><button class="btn btn-sm ${open?'btn-quiet':'btn-primary'}" data-action="toggle-results" data-stage="${key}">${open?'Hide':'Reveal scores'}</button></div>${open?`<div class="result-body">${stage.groups.map(group=>renderStageTable(stage,group)).join('')}</div>`:''}</section>`;
  }
  function renderStageTable(stage,group){
    const ranking=stage.results.rankingByGroup[group.id];
    return `<h3 style="margin:4px 0 10px;font-size:13px">${escapeHtml(group.name)}</h3><div class="table-wrap" style="margin-bottom:14px"><table><thead><tr><th>Place</th><th>Entry</th>${stage.criteria.map(c=>`<th>${escapeHtml(c.name)}</th>`).join('')}<th>Round</th><th>Total</th></tr></thead><tbody>${ranking.map((id,index)=>{const row=stage.results.byId[id];return `<tr><td><span class="place-rank">${index+1}</span></td><td>${participantLine(id)}</td>${stage.criteria.map(c=>`<td class="num">${row.criteria[c.id].toFixed(1)}</td>`).join('')}<td class="num">${row.roundScore.toFixed(1)}</td><td class="num">${row.total.toFixed(1)}</td></tr>`;}).join('')}</tbody></table></div>`;
  }

  function renderOverallRanking(){
    const ranking=buildOverallRanking();
    const champion=BY_ID[state.champion];
    const avg=round1(ranking.reduce((sum,row)=>sum+row.score,0)/ranking.length);
    const topZone=bestZone(ranking);
    return `<div class="overall-hero"><div>${renderChampionCard(champion.id)}</div><div class="overall-stats"><div class="overall-stat"><b>60</b><span>Final ranking</span></div><div class="overall-stat"><b>${avg}</b><span>Average exit score</span></div><div class="overall-stat"><b>${escapeHtml(topZone)}</b><span>Strongest zone</span></div><div class="overall-stat"><b>7</b><span>Scoring stages</span></div></div></div>
      <div class="panel" style="margin-bottom:18px"><div class="panel-title"><h2>Complete Ranking</h2><small>All 60 entries</small></div><div style="padding:14px"><div class="table-wrap"><table><thead><tr><th>Rank</th><th>Entry</th><th>Country</th><th>Exit stage</th><th>Last score</th><th>Duel wins</th></tr></thead><tbody>${ranking.map(row=>`<tr><td><span class="place-rank">${row.rank}</span></td><td>${participantLine(row.id)}</td><td>${escapeHtml(BY_ID[row.id].country)}</td><td>${escapeHtml(row.exit)}</td><td class="num">${row.score.toFixed(1)}</td><td class="num">${row.duelWins}</td></tr>`).join('')}</tbody></table></div></div></div>`;
  }

  function buildOverallRanking(){
    if(!state.completed) return [];
    const playoffIds={
      [state.playoff.final.winner]:1,
      [state.playoff.final.loser]:2,
      [state.playoff.third.winner]:3,
      [state.playoff.third.loser]:4
    };
    const rows=[];
    Object.entries(playoffIds).forEach(([id,rank])=>rows.push({id,rank,exit:rank===1?'Champion':rank===2?'Final':rank===3?'Third Place':'Final Four',score:scoreFromStage('f3',id,'total')}));
    appendEliminated(rows,'f3',5,'Final Round 3');
    appendEliminated(rows,'f2',7,'Final Round 2');
    appendEliminated(rows,'f1',11,'Final Round 1');
    appendEliminated(rows,'sf',17,'Semifinal Pools');
    appendEliminated(rows,'main',25,'Main Groups');
    appendEliminated(rows,'q2',33,'Qualification Round 2');
    appendEliminated(rows,'qr1',41,'Qualification Round 1');
    rows.forEach(row=>row.duelWins=countDuelWins(row.id));
    return rows.sort((a,b)=>a.rank-b.rank);
  }
  function appendEliminated(rows,stageKey,startRank,exit){
    const stage=state.stages[stageKey]; if(!stage) return;
    const ids=stage.groups.flatMap(g=>stage.advancement[g.id]?.eliminated||[]);
    const sorted=sortIds(ids,id=>stage.results.byId[id]);
    sorted.forEach((id,index)=>rows.push({id,rank:startRank+index,exit,score:stage.results.byId[id].total}));
  }
  function countDuelWins(id){
    let wins=0;
    for(const key of scoringStageKeys()){
      const stage=state.stages[key]; if(!stage) continue;
      for(const group of stage.groups){
        for(const c of stage.criteria.filter(x=>x.type==='duel')){
          const sheet=stageSheet(stage,group.id,c.id);
          for(const pair of sheet.pairs){
            if(pair.a===id&&pair.value>5) wins++;
            if(pair.b===id&&pair.value<5) wins++;
          }
        }
      }
    }
    return wins;
  }
  function bestZone(ranking){
    const top20=ranking.slice(0,20);
    const scores={};
    top20.forEach(row=>{const z=BY_ID[row.id].zone;scores[z]=(scores[z]||0)+(21-row.rank);});
    const best=Object.entries(scores).sort((a,b)=>b[1]-a[1])[0]?.[0];
    return ZONES.find(z=>z.id===best)?.name||'—';
  }

  function renderConfirm(){
    if(!ui.confirm) return '';
    return `<div class="modal-backdrop"><div class="modal"><h3>${escapeHtml(ui.confirm.title)}</h3><p>${escapeHtml(ui.confirm.text)}</p><div class="modal-actions"><button class="btn btn-quiet" data-action="cancel-confirm">Cancel</button><button class="btn btn-red" data-action="confirm-reset">Reset</button></div></div></div>`;
  }

  function bindEvents(){
    app.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{ui.view=button.dataset.view;render();}));
    app.querySelector('[data-input="address-search"]')?.addEventListener('input',event=>{ui.addressQuery=event.target.value;render();});
    app.querySelectorAll('[data-zone-filter]').forEach(button=>button.addEventListener('click',()=>{ui.addressZone=button.dataset.zoneFilter;render();}));
    app.querySelectorAll('[data-scoring-group]').forEach(button=>button.addEventListener('click',()=>{ui.scoringGroup=button.dataset.scoringGroup;const stage=getCurrentStage();ui.scoringCriterion=stage.criteria[0].id;render();}));
    app.querySelectorAll('[data-scoring-criterion]').forEach(button=>button.addEventListener('click',()=>{ui.scoringCriterion=button.dataset.scoringCriterion;render();}));
    app.querySelectorAll('[data-adv-stage]').forEach(button=>button.addEventListener('click',()=>{ui.advancementStage=button.dataset.advStage;ui.advancementGroup=state.stages[ui.advancementStage].groups[0].id;render();}));
    app.querySelectorAll('[data-adv-group]').forEach(button=>button.addEventListener('click',()=>{ui.advancementGroup=button.dataset.advGroup;render();}));

    app.querySelectorAll('[data-duel]').forEach(input=>input.addEventListener('input',event=>{
      const sheet=stageSheet(state.stages[event.target.dataset.stage],event.target.dataset.group,event.target.dataset.criterion);
      const pair=sheet.pairs.find(item=>item.id===event.target.dataset.duel);
      pair.value=Number(event.target.value);
      app.querySelector(`[data-duel-left="${pair.id}"]`).textContent=pair.value;
      app.querySelector(`[data-duel-right="${pair.id}"]`).textContent=10-pair.value;
      const pct=pair.value*10;event.target.style.background=`linear-gradient(90deg,var(--blue) 0 ${pct}%,var(--gray-200) ${pct}% 100%)`;
    }));
    app.querySelectorAll('[data-rate]').forEach(input=>input.addEventListener('input',event=>{
      const sheet=stageSheet(state.stages[event.target.dataset.stage],event.target.dataset.group,event.target.dataset.criterion);
      sheet.ratings[event.target.dataset.rate]=Number(event.target.value);
      app.querySelector(`[data-rate-value="${event.target.dataset.rate}"]`).textContent=Number(event.target.value).toFixed(1);
      const pct=(Number(event.target.value)-1)/9*100;event.target.style.background=`linear-gradient(90deg,var(--blue) 0 ${pct}%,var(--gray-200) ${pct}% 100%)`;
    }));
    app.querySelectorAll('[data-rank-move]').forEach(button=>button.addEventListener('click',()=>moveRank(button.dataset.rankId,button.dataset.rankMove)));
    app.querySelectorAll('.rank-item[draggable="true"]').forEach(item=>{
      item.addEventListener('dragstart',()=>{ui.dragId=item.dataset.rankId;item.classList.add('dragging');});
      item.addEventListener('dragend',()=>{ui.dragId=null;item.classList.remove('dragging');});
      item.addEventListener('dragover',event=>event.preventDefault());
      item.addEventListener('drop',event=>{event.preventDefault();dropRank(item.dataset.rankId);});
    });

    app.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>handleAction(button)));
    app.querySelectorAll('[data-reveal-slot]').forEach(button=>button.addEventListener('click',()=>revealSlot(button.dataset.stage,button.dataset.group,button.dataset.revealSlot)));
  }

  function moveRank(id,direction){
    const stage=getCurrentStage();const groupId=ui.scoringGroup;const criterionId=ui.scoringCriterion;
    const order=stageSheet(stage,groupId,criterionId).order;
    const index=order.indexOf(id);const next=direction==='up'?index-1:index+1;
    if(next<0||next>=order.length) return;
    [order[index],order[next]]=[order[next],order[index]];render();
  }
  function dropRank(targetId){
    if(!ui.dragId||ui.dragId===targetId) return;
    const stage=getCurrentStage();const sheet=stageSheet(stage,ui.scoringGroup,ui.scoringCriterion);
    const from=sheet.order.indexOf(ui.dragId),to=sheet.order.indexOf(targetId);
    const [moved]=sheet.order.splice(from,1);sheet.order.splice(to,0,moved);ui.dragId=null;render();
  }

  function handleAction(button){
    const action=button.dataset.action;
    if(action==='start') return startTournament();
    if(action==='save-sheet'){
      const sheet=stageSheet(state.stages[button.dataset.stage],button.dataset.group,button.dataset.criterion);sheet.saved=true;saveState('Sheet saved');return render();
    }
    if(action==='lock-stage') return lockStage();
    if(action==='continue-stage') return continueAfterAdvancement();
    if(action==='draw-main') return generateMainDraw();
    if(action==='draw-sf') return generateSfDraw();
    if(action==='draw-playoff') return generatePlayoffDraw();
    if(action==='resolve-semis') return resolveSemifinals();
    if(action==='resolve-finals') return resolveFinals();
    if(action==='toggle-results'){state.resultsRevealed[button.dataset.stage]=!state.resultsRevealed[button.dataset.stage];saveState();return render();}
    if(action==='export') return exportState();
    if(action==='import') return importFile.click();
    if(action==='reset'){ui.confirm={title:'Reset tournament?',text:'All local progress, draws and scores will be removed.'};return render();}
    if(action==='cancel-confirm'){ui.confirm=null;return render();}
    if(action==='confirm-reset'){localStorage.removeItem(STORAGE_KEY);state=freshState();ui={...ui,view:'addresses',confirm:null,resultOpen:{}};return render();}
  }

  function exportState(){
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`urban-beauty-tournament-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);
  }
  importFile.addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file) return;
    try{
      const parsed=JSON.parse(await file.text());
      if(parsed.version!==VERSION) throw new Error('Unsupported file version');
      state=parsed;saveState('State imported');render();
    }catch(error){toast(error.message||'Import failed');}
    event.target.value='';
  });
  function toast(message){
    document.querySelector('.toast')?.remove();
    const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.appendChild(el);setTimeout(()=>el.remove(),1800);
  }

  function testAutoFillCurrentStage(){
    const stage=getCurrentStage(); if(!stage || stage.status!=='scoring') return false;
    for(const group of stage.groups){
      for(const c of stage.criteria){
        const sheet=stageSheet(stage,group.id,c.id);
        const rng=rngFor(`test|${stage.key}|${group.id}|${c.id}`);
        if(sheet.type==='duel') sheet.pairs.forEach(pair=>pair.value=2+Math.floor(rng()*7));
        if(sheet.type==='rank') sheet.order=shuffle(sheet.order,rng);
        if(sheet.type==='rate') Object.keys(sheet.ratings).forEach(id=>sheet.ratings[id]=4+Math.round(rng()*12)/2);
        sheet.saved=true;
      }
    }
    lockStage(); return true;
  }
  function testRevealAll(){
    const stage=getCurrentStage(); if(!stage?.announcement) return false;
    for(const group of stage.groups) for(const record of Object.values(stage.announcement[group.id])) record.revealed=[...record.order];
    saveState();render();return true;
  }
  window.__URBAN_TEST__={
    getState:()=>state, startTournament, testAutoFillCurrentStage, testRevealAll, continueAfterAdvancement,
    generateMainDraw, generateSfDraw, generatePlayoffDraw, resolveSemifinals, resolveFinals, buildOverallRanking
  };

  render();
})();
