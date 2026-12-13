const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,X-ElevenLabs-Key"
};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, {headers:cors});
    if (!url.pathname.startsWith("/api/")) return new Response("Not found", {status:404,headers:cors});
    const key = request.headers.get("x-elevenlabs-key");
    if (!key) return Response.json({error:"Add your ElevenLabs API key in Settings."},{status:401,headers:cors});
    let path, init={headers:{"xi-api-key":key}};
    if (url.pathname === "/api/voices") path="https://api.elevenlabs.io/v2/voices?page_size=100";
    else if (url.pathname === "/api/subscription") path="https://api.elevenlabs.io/v1/user/subscription";
    else if (url.pathname === "/api/speech" && request.method === "POST") {
      const b=await request.json();
      if(!b.text || !b.voice_id || !b.model_id) return Response.json({error:"Text, voice and model are required."},{status:400,headers:cors});
      path=`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(b.voice_id)}?output_format=pcm_24000`;
      init={method:"POST",headers:{"xi-api-key":key,"Content-Type":"application/json"},body:JSON.stringify({text:b.text,model_id:b.model_id,voice_settings:b.voice_settings||{stability:.5,similarity_boost:.75,style:0,use_speaker_boost:true,speed:1}})};
    } else return Response.json({error:"Unknown API route."},{status:404,headers:cors});
    const upstream=await fetch(path,init);
    const headers=new Headers(cors);headers.set("Content-Type",upstream.headers.get("Content-Type")||"application/octet-stream");
    return new Response(await upstream.arrayBuffer(),{status:upstream.status,headers});
  }
};
