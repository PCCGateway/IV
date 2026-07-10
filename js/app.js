
const diceFaces = ["⚀","⚁","⚂","⚃","⚄","⚅"];
let CONFIG={}, BOARD={}, CHANCE=[], COMMUNITY=[], SPOTLIGHT=[], REENTRY=[], REFLECTIONS=[];
let players=[], currentPlayerIndex=0, round=1, hasRolled=false, gameLog=[];

const classProfiles = [
 {status:"Elite",cash:2500,salary:400,home:"Elite Neighborhood",insurance:"Private PPO",transport:"Vehicle",social:5,color:"#2563eb"},
 {status:"Upper Middle",cash:1800,salary:325,home:"Suburbs",insurance:"Private Insurance",transport:"Reliable Vehicle",social:4,color:"#0891b2"},
 {status:"Middle Class",cash:1200,salary:250,home:"Starter Home",insurance:"Employer Insurance",transport:"Used Vehicle",social:3,color:"#16a34a"},
 {status:"Working Class",cash:700,salary:175,home:"Apartment",insurance:"Limited Insurance",transport:"Car + Transit",social:2,color:"#f97316"},
 {status:"Poverty",cash:300,salary:100,home:"Public Housing",insurance:"Medicaid",transport:"Transit Dependent",social:1,color:"#dc2626"}
];

const path = [
 "A1","A2","A3","A4","A5","A6","A7","A8","A9","A10",
 "B10","C10","D10","E10","F10","G10","H10","I10","J10",
 "J9","J8","J7","J6","J5","J4","J3","J2","J1",
 "I1","H1","G1","F1","E1","D1","C1","B1"
];

const featureRules = {
 "Industrial Area":{money:-100,health:-8,msg:"Industrial zoning creates health and environmental costs."},
 "Landfill":{money:-150,health:-12,msg:"Environmental racism creates higher health burdens."},
 "Highway":{money:-75,health:-4,msg:"Highways can divide neighborhoods and reduce quality of life."},
 "Low-Income Housing":{money:-35,housing:-4,msg:"Disinvestment limits opportunity."},
 "Middle-Class Housing":{money:75,housing:6,msg:"Stable housing can preserve wealth and opportunity."},
 "Elite Housing":{money:175,housing:8,msg:"Elite neighborhoods build wealth through property value."},
 "Public School":{money:50,education:5,msg:"Public education supports mobility."},
 "Private School":{money:125,education:8,msg:"Private education increases opportunity for those with access."},
 "Public Park":{money:50,health:5,community:5,msg:"Green space supports health and community well-being."},
 "Recreation Center":{money:60,health:4,community:6,msg:"Recreation centers strengthen community support."},
 "Grocery Store":{money:70,health:5,msg:"Food access improves health and stability."},
 "Hospital":{money:-50,health:10,msg:"Healthcare access matters, but costs are unequal."},
 "Transit Stop":{money:40,mobility:5,msg:"Transit improves access to school, work, and services."},
 "Community Garden":{money:40,health:3,community:8,msg:"Community gardens build mutual aid and food access."},
 "Business District":{money:150,mobility:4,msg:"Economic opportunity increases earnings."},
 "City Hall":{tax:true,msg:"Government policy redistributes costs and benefits."},
 "Police Station":{money:-75,msg:"Policing affects communities differently."},
 "Jail":{jail:true,msg:"Incarceration has long-term consequences."},
 "Country Club":{money:125,social:1,msg:"Elite networking creates social capital."},
 "Golf Course":{money:100,social:1,msg:"Exclusive leisure spaces reinforce class privilege."}
};

async function loadData(){
 const files = [
  ["CONFIG","data/semester_config.json"],["BOARD","data/board_spaces.json"],["CHANCE","data/chance_cards.json"],
  ["COMMUNITY","data/community_chest_cards.json"],["SPOTLIGHT","data/sociology_spotlight_cards.json"],
  ["REENTRY","data/reentry_cards.json"],["REFLECTIONS","data/reflection_questions.json"]
 ];
 for(const [key,url] of files){
   const res = await fetch(url);
   window[key] = await res.json();
 }
 renderBoard();
}
loadData();

function showScreen(id){document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));document.getElementById(id).classList.add("active");}
function addPlayer(){
 const name=document.getElementById("playerName").value.trim();
 if(!name) return alert("Enter a player name.");
 if(players.length>=6) return alert("Maximum 6 players.");
 const prof = structuredClone(classProfiles[Math.floor(Math.random()*classProfiles.length)]);
 const p={id:crypto.randomUUID(),name,status:prof.status,color:prof.color,money:prof.cash,startMoney:prof.cash,salary:prof.salary,startSalary:prof.salary,home:prof.home,insurance:prof.insurance,transport:prof.transport,social:prof.social,position:0,health:75,education:0,housing:50,community:0,mobility:0,skipTurns:0,skipSalary:false,halfSalary:false,oneDie:0,blockPurchase:false,inJail:false,jailTurns:0,ignoreMedical:false,educationPenalty:0,history:[]};
 players.push(p); document.getElementById("playerName").value="";
 document.getElementById("birthReveal").innerHTML = `<h3>${p.name} has entered Sociologopoly™</h3><p><strong>Status:</strong> ${p.status}</p><p><strong>Starting Cash:</strong> $${p.money} | <strong>Payday Salary:</strong> $${p.salary}</p><p><strong>Home:</strong> ${p.home} | <strong>Insurance:</strong> ${p.insurance}</p><p><strong>Transportation:</strong> ${p.transport} | <strong>Social Capital:</strong> ${p.social}</p>`;
 renderSetup();
}
function renderSetup(){document.getElementById("setupPlayers").innerHTML=players.map(p=>`<div class="person-card"><h3 style="color:${p.color}">${p.name}</h3><p><b>${p.status}</b></p><p>Cash: $${p.money}</p><p>Payday: $${p.salary}</p><p>${p.home}</p></div>`).join("");}
function startGame(){if(players.length<2)return alert("Add at least 2 players.");showScreen("gameScreen");log("Game started. Players begin with unequal starting conditions.");renderAll();}
function rollDice(){
 if(hasRolled) return alert("You already rolled. End your turn.");
 const p=players[currentPlayerIndex];
 if(p.skipTurns>0){p.skipTurns--;log(`${p.name} misses this turn because of a previous event.`);hasRolled=true;renderAll();return;}
 if(p.inJail){handleJail(p);hasRolled=true;renderAll();return;}
 animateDice();
 setTimeout(()=>{
  const d1=randDie(), d2=p.oneDie>0?0:randDie(); if(p.oneDie>0)p.oneDie--;
  displayDice(d1,d2); const total=d1+d2;
  log(`${p.name} rolled ${d2?d1+" + "+d2+" = "+total:"one die: "+d1}.`);
  movePlayer(p,total);
  const coord=path[p.position], features=(BOARD[coord]?.features)||[];
  log(`${p.name} landed on ${coord}: ${features.join(", ")}.`);
  features.forEach(f=>applyFeature(p,f));
  if(Math.random()<.30) drawDeck(Math.random()<.5?"chance":"community");
  hasRolled=true; renderAll();
 },480);
}
function randDie(){return Math.floor(Math.random()*6)+1}
function animateDice(){document.querySelectorAll(".die").forEach(d=>d.classList.add("rolling"))}
function displayDice(d1,d2){const dice=document.querySelectorAll(".die");dice[0].textContent=diceFaces[d1-1];dice[1].textContent=d2?diceFaces[d2-1]:"—";dice.forEach(d=>d.classList.remove("rolling"))}
function movePlayer(p,spaces){
 p.position += spaces;
 if(p.position >= path.length){
  p.position = p.position % path.length;
  payday(p);
 }
}
function payday(p){
 let amount = p.salary;
 if(p.skipSalary){amount=0;p.skipSalary=false;log(`${p.name} passed Payday but lost this salary because of a structural barrier.`);}
 else if(p.halfSalary){amount=Math.round(amount/2);p.halfSalary=false;adjustMoney(p,amount);log(`${p.name} passed Payday and collected half salary: $${amount}.`);}
 else{adjustMoney(p,amount);log(`${p.name} completed one full lap and collected Payday salary: $${amount}.`);}
 p.history.push(`Payday $${amount}`);
}
function applyFeature(p,f){
 const r=featureRules[f]; if(!r)return;
 showCard("neutral",f,r.msg);
 if(r.jail){sendJail(p);return;}
 if(r.tax){tax(p);return;}
 let money=r.money||0;
 if(money<0 && p.status==="Elite")money=Math.round(money*.55);
 if(money<0 && p.status==="Poverty")money=Math.round(money*1.35);
 if(f==="Hospital" && p.ignoreMedical){money=0;p.ignoreMedical=false;log(`${p.name}'s medical support covered this expense.`);}
 adjustMoney(p,money); p.health+=(r.health||0); p.education+=(r.education||0); p.housing+=(r.housing||0); p.community+=(r.community||0); p.mobility+=(r.mobility||0); p.social+=(r.social||0);
 log(`${f}: ${r.msg} ${money?money>0?`Gained $${money}.`:`Lost $${Math.abs(money)}.`:""}`);
}
function tax(p){const rate={"Elite":.10,"Upper Middle":.08,"Middle Class":.06,"Working Class":.04,"Poverty":0}[p.status]||0;const tax=Math.round(Math.max(0,p.money)*rate);adjustMoney(p,-tax);log(`${p.name} paid $${tax} in taxes. Taxes fund public programs.`)}
function sendJail(p){p.position=path.indexOf("A10");p.inJail=true;p.jailTurns=({"Elite":1,"Upper Middle":1,"Middle Class":2,"Working Class":2,"Poverty":3}[p.status]||2);p.skipSalary=true;p.oneDie=2;p.history.push("Incarcerated");log(`${p.name} was sent to Jail. They lose next salary, cannot buy property, and must draw a Reentry Card after release.`)}
function handleJail(p){p.jailTurns--;if(p.status==="Elite"&&p.money>=200){adjustMoney(p,-200);releaseJail(p,"hired an attorney");return}if(p.status==="Upper Middle"&&p.money>=150&&p.jailTurns<=0){adjustMoney(p,-150);releaseJail(p,"paid legal costs");return}if(p.jailTurns<=0)releaseJail(p,"completed required jail time");else log(`${p.name} remains in jail. Turns remaining: ${p.jailTurns}.`)}
function releaseJail(p,reason){p.inJail=false;log(`${p.name} was released from jail because they ${reason}.`);drawDeck("reentry")}
function drawDeck(type){
 const p=players[currentPlayerIndex]; let deck,label,klass;
 if(type==="chance"){deck=CHANCE;label="Chance";klass="chance"}
 if(type==="community"){deck=COMMUNITY;label="Community Chest";klass="community"}
 if(type==="spotlight"){deck=SPOTLIGHT;label="Sociology Spotlight";klass="spotlight"}
 if(type==="reentry"){deck=REENTRY;label="Reentry";klass="reentry"}
 const card=deck[Math.floor(Math.random()*deck.length)];
 showCard(klass,`${label}: ${card.title}`,`<b>${card.topic||""}</b><br>${card.text}`);
 log(`${p.name} drew ${label}: ${card.title}. ${card.text}`);
 applyEffect(p,card.effect);
 renderAll();
}
function applyEffect(p,effect){
 if(!effect)return;
 const effects = effect.split("|");
 for(const e of effects){
  const [key,val]=e.split(":");
  if(key==="money")adjustMoney(p,Number(val));
  if(key==="medical"){ if(p.ignoreMedical){p.ignoreMedical=false;log(`${p.name}'s medical support covered this cost.`)} else adjustMoney(p,Number(val));}
  if(key==="salary"){p.salary+=Number(val);p.history.push(`Salary +${val}`)}
  if(key==="skip_salary")p.skipSalary=true;
  if(key==="half_salary")p.halfSalary=true;
  if(key==="skip_turn")p.skipTurns+=Number(val);
  if(key==="one_die")p.oneDie+=Number(val);
  if(key==="block_purchase")p.blockPurchase=true;
  if(key==="ignore_medical")p.ignoreMedical=true;
  if(key==="percent_money")adjustMoney(p,Math.round(p.money*(Number(val)/100)));
  if(key==="education_penalty")p.educationPenalty+=Number(val);
  if(key==="advance")moveToFeature(p,val);
  if(key==="everyone_pays")everyonePays(p,Number(val));
  if(key==="return_jail")sendJail(p);
  if(key==="low_income_bonus")lowIncomeBonus();
  if(key==="roll_again"){hasRolled=false;log(`${p.name} may roll again because social action created new opportunities.`)}
 }
}
function everyonePays(p,amt){players.forEach(o=>{if(o.id!==p.id){adjustMoney(o,-amt);adjustMoney(p,amt)}})}
function lowIncomeBonus(){players.forEach(p=>{const fs=BOARD[path[p.position]]?.features||[];if(fs.includes("Low-Income Housing")){adjustMoney(p,100);log(`${p.name} received $100 after discriminatory zoning was challenged.`)}})}
function moveToFeature(p,feature){for(let i=1;i<=path.length;i++){const idx=(p.position+i)%path.length;const fs=BOARD[path[idx]]?.features||[];if(fs.includes(feature)){p.position=idx;log(`${p.name} advanced to ${path[idx]} (${feature}).`);return}}}
function adjustMoney(p,amount){p.money+=amount;p.history.push(`Money ${amount>=0?"+":""}${amount}`)}
function nextTurn(){if(!players.length)return;hasRolled=false;currentPlayerIndex++;if(currentPlayerIndex>=players.length){currentPlayerIndex=0;round++;log(`Round ${round} begins.`)}renderAll()}
function showCard(klass,title,text){const box=document.getElementById("currentCard");box.className=`event-card ${klass}`;box.innerHTML=`<h3>${title}</h3><p>${text}</p>`}
function renderAll(){renderBoard();renderPlayers();renderAnalytics();document.getElementById("turnDisplay").textContent=`Turn: ${players[currentPlayerIndex]?.name||""}`;document.getElementById("roundDisplay").textContent=`Round ${round}`}
function renderBoard(){
 const letters=["A","B","C","D","E","F","G","H","I","J"], board=document.getElementById("board"); if(!board)return; board.innerHTML="";
 for(let row=1;row<=10;row++){for(let col=0;col<10;col++){const coord=letters[col]+row, data=BOARD[coord]||{features:[],studentInfluence:[]}, fs=data.features||[], here=players.filter(p=>path[p.position]===coord), isPath=path.includes(coord);board.innerHTML+=`<div class="space ${isPath?'path':''} ${spaceClass(fs)}"><span class="coord">${coord}</span><span class="features">${fs.join("<br>")||"Open Zone"}</span><span class="source">${(data.studentInfluence||[]).join("/")}</span><div class="tokens">${here.map(p=>`<span class="token" style="background:${p.color}">${p.name[0].toUpperCase()}</span>`).join("")}</div></div>`}}
}
function spaceClass(fs){if(fs.some(x=>["Landfill","Industrial Area","Highway"].includes(x)))return"harm";if(fs.includes("Low-Income Housing"))return"low";if(fs.includes("Middle-Class Housing"))return"middle";if(fs.includes("Elite Housing"))return"elite";if(fs.some(x=>["Jail","Police Station","City Hall"].includes(x)))return"civic";if(fs.includes("Transit Stop"))return"transit";if(fs.includes("Business District"))return"business";if(fs.some(x=>["Hospital","Grocery Store","Public Park","Public School","Recreation Center","Community Garden"].includes(x)))return"resource";return""}
function renderPlayers(){document.getElementById("playersPanel").innerHTML=players.map((p,i)=>`<div class="player-mini ${i===currentPlayerIndex?'active':''}"><b style="color:${p.color}">${i===currentPlayerIndex?'➡ ':''}${p.name}</b><div class="stat"><span>Status</span><b>${p.status}</b></div><div class="stat"><span>Money</span><b>$${p.money}</b></div><div class="stat"><span>Payday</span><b>$${p.salary}</b></div><div class="stat"><span>Social Capital</span><b>${p.social}</b></div><div class="stat"><span>Health</span><b>${p.health}</b></div><div class="stat"><span>Location</span><b>${path[p.position]}</b></div>${p.inJail?`<div class="stat"><span>Jail</span><b>${p.jailTurns} turns</b></div>`:""}</div>`).join("")}
function renderAnalytics(){if(!players.length){document.getElementById("analytics").innerHTML="<p>No data yet.</p>";return}const avg=Math.round(players.reduce((s,p)=>s+p.money,0)/players.length), rich=[...players].sort((a,b)=>b.money-a.money)[0], mob=[...players].sort((a,b)=>(b.salary-b.startSalary)-(a.salary-a.startSalary))[0];document.getElementById("analytics").innerHTML=`<div class="stat"><span>Average Wealth</span><b>$${avg}</b></div><div class="stat"><span>Highest Wealth</span><b>${rich.name}</b></div><div class="stat"><span>Most Salary Growth</span><b>${mob.name}</b></div><div class="stat"><span>Current Round</span><b>${round}</b></div>`}
function log(msg){gameLog.push({round,msg});const div=document.getElementById("gameLog");if(div){div.innerHTML=gameLog.slice(-80).map(x=>`<p><b>R${x.round}:</b> ${x.msg}</p>`).join("");div.scrollTop=div.scrollHeight}}
function showEndGame(){renderFinal();showScreen("endScreen")}
function renderFinal(){document.getElementById("reflectionList").innerHTML=REFLECTIONS.map(q=>`<li>${q}</li>`).join("");document.getElementById("finalStats").innerHTML=`<div class="final-grid">${players.map(p=>`<div class="final-card"><h3 style="color:${p.color}">${p.name}</h3><p><b>${p.status}</b></p><p>Started: $${p.startMoney}</p><p>Ended: $${p.money}</p><p>Starting Payday: $${p.startSalary}</p><p>Ending Payday: $${p.salary}</p><p>Health: ${p.health}</p><p>Social Capital: ${p.social}</p></div>`).join("")}</div>`}
function downloadReport(){
 const lines=[];lines.push("SOCIOLOGOPOLY™ SUMMER 2026 SOC 1001 EXPERIENCE SUMMARY");lines.push("Because Life Isn't Played on an Even Board.");lines.push("");lines.push("Created by the Summer 2026 SOC 1001 Class, Pueblo Community College");lines.push("");lines.push(`Rounds Played: ${round}`);lines.push("");
 players.forEach(p=>{lines.push(`${p.name}`);lines.push(`Status: ${p.status}`);lines.push(`Starting Cash: $${p.startMoney}`);lines.push(`Ending Cash: $${p.money}`);lines.push(`Starting Payday Salary: $${p.startSalary}`);lines.push(`Ending Payday Salary: $${p.salary}`);lines.push(`Home: ${p.home}`);lines.push(`Insurance: ${p.insurance}`);lines.push(`Transportation: ${p.transport}`);lines.push(`Health: ${p.health}`);lines.push(`Social Capital: ${p.social}`);lines.push(`Experience Log: ${p.history.join("; ")}`);lines.push("")});
 lines.push("Reflection Questions:"); REFLECTIONS.forEach((q,i)=>lines.push(`${i+1}. ${q}`));
 const blob=new Blob([lines.join("\n")],{type:"text/plain"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="sociologopoly_summer2026_experience_summary.txt";a.click();
}
function resetGame(){if(confirm("Reset game?")){players=[];currentPlayerIndex=0;round=1;hasRolled=false;gameLog=[];showScreen("titleScreen");}}
