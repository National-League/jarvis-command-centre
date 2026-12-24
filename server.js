require("dotenv").config();
const express = require("express");
const path = require("path");
const app = express();
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname,"public")));

const haUrl = (process.env.HA_URL || "").replace(/\/+$/,"");
const haToken = process.env.HA_TOKEN || "";
const allowedEntities = (process.env.HA_ENTITY_IDS || "").split(",").map(x=>x.trim()).filter(Boolean);
const allowedSet = new Set(allowedEntities);

app.get("/api/health",(_req,res)=>res.json({aiConfigured:!!process.env.OPENAI_API_KEY,homeConfigured:!!(haUrl&&haToken&&allowedEntities.length)}));

async function haFetch(endpoint, options={}) {
  return fetch(`${haUrl}/api/${endpoint}`, {
    ...options,
    headers: {Authorization:`Bearer ${haToken}`,"Content-Type":"application/json",...(options.headers||{})}
  });
}
app.get("/api/home/devices",async(_req,res)=>{
  if(!haUrl||!haToken||!allowedEntities.length)return res.status(503).json({error:"Home Assistant is not configured."});
  try{
    const r=await haFetch("states");if(!r.ok)return res.status(502).json({error:"Home Assistant could not provide device states."});
    const states=await r.json();
    const devices=states.filter(s=>allowedSet.has(s.entity_id)).map(s=>({
      entity_id:s.entity_id,
      name:s.attributes?.friendly_name||s.entity_id,
      state:s.state
    }));
    res.json({devices});
  }catch(e){res.status(502).json({error:"Could not connect to Home Assistant."});}
});
app.post("/api/home/toggle",async(req,res)=>{
  const entity=req.body?.entity_id;
  if(typeof entity!=="string"||!allowedSet.has(entity))return res.status(403).json({error:"That entity is not on JARVIS's approved allowlist."});
  if(!haUrl||!haToken)return res.status(503).json({error:"Home Assistant is not configured."});
  const domain=entity.split(".")[0];
  if(!["light","switch"].includes(domain))return res.status(403).json({error:"Only allowlisted lights and switches can be toggled."});
  try{
    const stateRes=await haFetch(`states/${encodeURIComponent(entity)}`);
    if(!stateRes.ok)return res.status(404).json({error:"Device state could not be read."});
    const state=await stateRes.json();
    const service=state.state==="on"?"turn_off":"turn_on";
    const action=await haFetch(`services/${domain}/${service}`,{method:"POST",body:JSON.stringify({entity_id:entity})});
    if(!action.ok)return res.status(502).json({error:"Home Assistant rejected the device command."});
    res.json({ok:true,entity_id:entity,service});
  }catch(e){res.status(502).json({error:"Device command failed."});}
});
app.post("/api/chat",async(req,res)=>{
  try{
    const message=typeof req.body.message==="string"?req.body.message.trim():"";
    if(!message)return res.status(400).json({error:"Please enter a message."});
    if(message.length>4000)return res.status(400).json({error:"Please keep messages under 4,000 characters."});
    if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:"JARVIS needs an API key. Add OPENAI_API_KEY to your private .env file."});
    const upstream=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",instructions:"You are JARVIS, a helpful, composed personal AI assistant. You may explain how to use the dashboard, but never claim to have performed computer or smart-home actions unless the relevant integration confirms success. Ask for confirmation before consequential actions.",input:message})});
    const data=await upstream.json();if(!upstream.ok)return res.status(upstream.status).json({error:data.error?.message||"AI provider request failed."});
    const reply=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n").trim();
    res.json({reply:reply||"I wasn't able to form a response. Please try again."});
  }catch(e){console.error(e);res.status(500).json({error:"Something went wrong on the JARVIS server."});}
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`JARVIS Command Centre running at http://localhost:${port}`));
