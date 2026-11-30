// Zero-spend gateway prototype. Node 20+, no dependencies.
import http from 'node:http';
const rates={turbo:7,pro:11.2,hd:23.5};
export function quote(input){
 if(!input||!Object.hasOwn(rates,input.engine)||![5,10].includes(input.seconds))throw Error('Invalid engine or duration');
 return {engine:input.engine,seconds:input.seconds,estimatedCents:Math.ceil(rates[input.engine]*input.seconds),currency:'USD',generationEnabled:false};
}
export function handle(method,path,input){
 if(method==='GET'&&path==='/health')return [200,{ok:true,generationEnabled:false}];
 if(method==='POST'&&path==='/quote'){try{return [200,quote(input)]}catch{return [400,{error:'Invalid quote request'}]}}
 if(method==='POST'&&path==='/generate')return [403,{error:'Generation disabled: provider, authentication and explicit spending approval required'}];
 return [404,{error:'Not found'}];
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 http.createServer(async(req,res)=>{
 let body='';try{for await(const chunk of req){body+=chunk;if(body.length>8192){res.writeHead(413);res.end();return}}
 const [status,data]=handle(req.method,req.url,body?JSON.parse(body):null);res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));
 }catch{res.writeHead(400);res.end('Invalid request')}
 }).listen(8787,'127.0.0.1');
}
