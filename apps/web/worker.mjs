export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.hostname==="www.miracalle.mx"||(url.hostname==="miracalle.mx"&&url.protocol==="http:")){
      url.host="miracalle.mx";
      url.protocol="https:";
      return Response.redirect(url,308);
    }
    if(url.pathname.startsWith("/v1/")){
      const headers={"Cache-Control":"no-store","X-Robots-Tag":"noindex","X-Content-Type-Options":"nosniff"};
      if(request.method==="GET"){
        if(url.pathname==="/v1/estado")return Response.json({accepting:false},{headers});
        if(url.pathname==="/v1/public/casos")return Response.json({items:[],more:false},{headers});
      }
      return Response.json({error:"No disponible."},{status:request.method==="POST"?503:404,headers});
    }
    const asset=await env.ASSETS.fetch(request);
    if(!asset.headers.get("Content-Type")?.startsWith("text/html"))return asset;
    const response=new Response(asset.body,asset);
    // Prevent automatic analytics injection while retaining negotiated HTML compression.
    response.headers.set("Cache-Control","public, max-age=0, must-revalidate, no-transform");
    response.headers.append("Vary","Accept-Encoding");
    const accepted=(request.cf?.clientAcceptEncoding??request.headers.get("Accept-Encoding")??"")
      .toLowerCase().split(",").map(value=>value.trim());
    const coding=["br","gzip"].find(name=>accepted.includes(name));
    if(coding && !asset.headers.has("Content-Encoding") && !asset.headers.has("Content-Range") && response.body){
      response.headers.delete("Content-Length");
      response.headers.set("Content-Encoding",coding);
    }
    return response;
  }
};
