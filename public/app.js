const $ = id => document.getElementById(id);
const messages = $("messages"), input = $("userInput"), micButton = $("micButton");
const micLabel = $("micLabel"), listening = $("listening"), reactor = $("reactor");
const STORAGE_KEY = "jarvis-chat-v3";
let recognition, wakeEnabled = false, waitingForCommand = false, restartTimer = null, isSpeaking = false;

function logActivity(text) {
  const p = document.createElement("p"), dot = document.createElement("i");
  p.append(dot, document.createTextNode(" " + text)); $("activityLog").prepend(p);
  while ($("activityLog").children.length > 8) $("activityLog").lastElementChild.remove();
}
function addMessage(role, text, save = true) {
  const item = document.createElement("div"); item.className = `message ${role}`;
  const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = role === "assistant" ? "J" : "YOU";
  const body = document.createElement("div"), meta = document.createElement("small"), p = document.createElement("p");
  meta.textContent = role === "assistant" ? "JARVIS · AI" : "YOU · USER"; p.textContent = text;
  body.append(meta,p); item.append(avatar,body); messages.append(item); messages.scrollTop = messages.scrollHeight;
  if (save) persistChat(); return p;
}
function persistChat() {
  if (!$("memoryToggle").checked) return;
  const history = [...messages.querySelectorAll(".message")].map(el => ({role:el.classList.contains("user")?"user":"assistant",text:el.querySelector("p")?.textContent||""}));
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-60))); } catch (_) {}
}
function loadChat() {
  if (!$("memoryToggle").checked) return;
  try { const history = JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");
    if (Array.isArray(history) && history.length) { messages.innerHTML=""; history.forEach(m=>{if(["user","assistant"].includes(m.role)&&typeof m.text==="string")addMessage(m.role,m.text,false);}); }
  } catch (_) {}
}
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate=.94; u.pitch=.86;
  const voices=speechSynthesis.getVoices(), selected=$("voiceSelect").value;
  const v=selected==="auto"?(voices.find(x=>/en-GB/i.test(x.lang))||voices.find(x=>/^en/i.test(x.lang))):voices.find(x=>x.name===selected);
  if(v)u.voice=v;
  u.onstart=()=>{isSpeaking=true;reactor.classList.add("listening");listening.textContent="JARVIS IS SPEAKING";$("voiceMetric").textContent="SPEAKING";};
  u.onend=()=>{isSpeaking=false;reactor.classList.remove("listening");$("voiceMetric").textContent=wakeEnabled?"LISTENING":"STANDBY";if(wakeEnabled)listening.textContent='SAY "HEY JARVIS"';};
  speechSynthesis.speak(u);
}
function startRecognition(){if(!wakeEnabled||!recognition||isSpeaking)return;try{recognition.start();}catch(_){}}
function stopRecognition(){if(restartTimer)clearTimeout(restartTimer);restartTimer=null;try{recognition?.stop();}catch(_){}}
async function sendMessage(text) {
  const clean=text.trim(); if(!clean)return;
  addMessage("user",clean);input.value="";logActivity("User command received.");
  const pending=addMessage("assistant","One moment, please...");
  try{
    const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:clean})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||"AI service could not respond.");
    pending.textContent=d.reply;persistChat();speak(d.reply);logActivity("JARVIS response generated.");
  }catch(e){pending.textContent=e.message.includes("fetch")?"Cannot reach the JARVIS server.":e.message;persistChat();logActivity("AI request needs attention.");}
}
$("chatForm").addEventListener("submit",e=>{e.preventDefault();sendMessage(input.value);});
$("clearButton").addEventListener("click",()=>{messages.innerHTML="";addMessage("assistant","Conversation cleared. How may I assist?");localStorage.removeItem(STORAGE_KEY);speechSynthesis?.cancel();logActivity("Conversation history cleared.");});
$("memoryToggle").addEventListener("change",()=>{if($("memoryToggle").checked)persistChat();else localStorage.removeItem(STORAGE_KEY);});
if(window.SpeechRecognition||window.webkitSpeechRecognition){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;recognition=new SR();recognition.lang="en-GB";recognition.interimResults=true;recognition.continuous=true;recognition.maxAlternatives=1;
  recognition.onstart=()=>{micButton.classList.add("active");micLabel.textContent="WAKE WORD ACTIVE";listening.textContent='LISTENING FOR "HEY JARVIS"';reactor.classList.add("listening");$("voiceMetric").textContent="LISTENING";};
  recognition.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){if(!e.results[i].isFinal)continue;const heard=e.results[i][0].transcript.trim(),low=heard.toLowerCase();if(waitingForCommand){waitingForCommand=false;if(heard)sendMessage(heard);continue;}const at=low.search(/\b(hey\s+jarvis|ok\s+jarvis|okay\s+jarvis)\b/i);if(at!==-1){const cmd=heard.slice(at).replace(/^(hey\s+jarvis|ok\s+jarvis|okay\s+jarvis)[,.\s]*/i,"").trim();logActivity("Wake phrase detected.");speak("Yes? How may I help?");if(cmd)setTimeout(()=>sendMessage(cmd),500);else{waitingForCommand=true;listening.textContent="WAKE WORD DETECTED — GO AHEAD";}}}};
  recognition.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){wakeEnabled=false;micLabel.textContent="ENABLE HEY JARVIS";listening.textContent="MICROPHONE PERMISSION NEEDED";$("voiceMetric").textContent="BLOCKED";}};
  recognition.onend=()=>{reactor.classList.remove("listening");if(wakeEnabled){listening.textContent='RECONNECTING WAKE WORD...';restartTimer=setTimeout(startRecognition,isSpeaking?1200:450);}else micButton.classList.remove("active");};
  micButton.addEventListener("click",()=>{if(!wakeEnabled){wakeEnabled=true;listening.textContent="REQUESTING MICROPHONE ACCESS...";startRecognition();}else{wakeEnabled=false;waitingForCommand=false;stopRecognition();micButton.classList.remove("active");reactor.classList.remove("listening");micLabel.textContent="ENABLE HEY JARVIS";listening.textContent="WAKE WORD PAUSED";$("voiceMetric").textContent="STANDBY";}});
}else{micButton.disabled=true;micLabel.textContent="VOICE NOT SUPPORTED";$("voiceHint").textContent="Speech recognition is not supported in this browser. Text chat still works.";}
function populateVoices(){if(!window.speechSynthesis)return;const s=$("voiceSelect"),old=s.value;s.innerHTML='<option value="auto">British English (automatic)</option>';speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)).forEach(v=>{const o=document.createElement("option");o.value=v.name;o.textContent=`${v.name} (${v.lang})`;s.append(o);});if([...s.options].some(o=>o.value===old))s.value=old;}
if(window.speechSynthesis){populateVoices();speechSynthesis.onvoiceschanged=populateVoices;}
loadChat();
$("clock").textContent=new Date().toLocaleTimeString("en-GB");setInterval(()=>$("clock").textContent=new Date().toLocaleTimeString("en-GB"),1000);

async function loadHomeDevices(){
  try{
    const r=await fetch("/api/home/devices");const d=await r.json();
    if(!r.ok)throw new Error(d.error||"Unavailable");
    $("homeStatus").textContent="CONNECTED";$("homeMetric").textContent=`${d.devices.length} DEVICES`;
    const host=$("homeDevices");host.innerHTML="";
    if(!d.devices.length){host.innerHTML='<div class="empty-device">Connected, but no entities are on the allowlist yet.</div>';return;}
    d.devices.forEach(device=>{
      const row=document.createElement("div");row.className="device-row";
      const info=document.createElement("div"),name=document.createElement("strong"),state=document.createElement("small"),btn=document.createElement("button");
      name.textContent=device.name;state.textContent=`${device.state} · ${device.entity_id}`;info.append(name,state);
      btn.textContent=device.state==="on"?"TURN OFF":"TURN ON";
      btn.addEventListener("click",async()=>{
        if(!window.confirm(`JARVIS: Confirm ${btn.textContent.toLowerCase()} for ${device.name}?`))return;
        btn.disabled=true;
        try{const rr=await fetch("/api/home/toggle",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({entity_id:device.entity_id})});const out=await rr.json();if(!rr.ok)throw new Error(out.error||"Action failed");logActivity(`Smart-home command sent for ${device.name}.`);await loadHomeDevices();}
        catch(err){alert(err.message);btn.disabled=false;}
      });
      row.append(info,btn);host.append(row);
    });
  }catch(_){$("homeStatus").textContent="NOT CONFIGURED";$("homeMetric").textContent="NOT CONNECTED";}
}
loadHomeDevices();
fetch("/api/health").then(r=>r.json()).then(d=>{$("assistantMetric").textContent=d.aiConfigured?"CONNECTED":"API KEY NEEDED";}).catch(()=>{$("assistantMetric").textContent="OFFLINE";});
