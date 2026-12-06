import pg from 'npm:pg@8.16.3';
import {createHandler} from '../../../supabase/functions/practice-workplace-portal/handler.ts';
const client=new pg.Client({host:'127.0.0.1',port:55439,user:'nobody',database:'postgres',ssl:false});await client.connect();await client.query('BEGIN');
await client.query(await Deno.readTextFile(new URL('./test-fixtures.sql',import.meta.url)));
await client.query(await Deno.readTextFile(new URL('./schema.sql',import.meta.url)));
await client.query('SAVEPOINT browser_start');
const handler=createHandler({pepper:'local-test-only-not-a-real-key-0123456789',command:async(action,data)=>{const r=await client.query('SELECT public.practice_portal_command($1,$2::jsonb) AS result',[action,JSON.stringify(data)]);return r.rows[0].result;},authorize:async(jwt,workplace)=>jwt==='local-test-school'&&workplace==='00000000-0000-4000-8000-000000000011'?'00000000-0000-4000-8000-000000000099':null});
const server=Deno.serve({hostname:'127.0.0.1',port:8094},async req=>{
 const path=new URL(req.url).pathname;
 if(path==='/reset'){await client.query('ROLLBACK TO SAVEPOINT browser_start');return new Response('ok');}
 if(path==='/stop'){await client.query('ROLLBACK');await client.end();setTimeout(()=>server.shutdown(),10);return new Response('rolled back');}
 return await handler(req);
});
