import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../src/worker.js';
import { cleanProgress, mergeProgress } from '../src/progress.js';

test('progress merges milestones, keeps the first reward and validates values', () => {
  assert.deepEqual(cleanProgress({completed:['bogus'],outfit:{head:'peg'},reward:40000}), {
    mode:'Practice',completed:[],next:{},outfit:{},reward:null
  });
  const previous = {completed:['animals'],next:{food:4}};
  const incoming = {completed:['clothes'],next:{food:2},outfit:{head:'hat'}};
  assert.deepEqual(mergeProgress(previous,incoming),{
    mode:'Practice',completed:['animals','clothes'],next:{food:4},outfit:{head:'hat'},reward:null
  });
  const done={completed:['animals','clothes','food'],reward:12000};
  assert.equal(mergeProgress(done,{...done,reward:41000}).reward,12000);
});

test('Google callback, session, authenticated progress and logout', async t => {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_accounts.sql',import.meta.url),'utf8'));
  t.after(()=>db.close());
  const origin='https://spell-ahoy.example';
  const env={
    APP_ORIGIN:origin, GOOGLE_CLIENT_ID:'test-client', GOOGLE_CLIENT_SECRET:'test-secret',
    ASSETS:{ fetch:() => new Response('game') },
    DB:{
      prepare(sql){
        return {bind(...values){
          return {
            first: async()=>db.prepare(sql).get(...values)??null,
            run: async()=>({meta:{changes:db.prepare(sql).run(...values).changes}})
          };
        }};
      },
      batch:operations=>Promise.all(operations.map(operation=>operation.run()))
    }
  };
  const invoke=(path,options)=>worker.fetch(new Request(origin+path,options),env);
  const auth=await invoke('/auth/login');
  const redirect=new URL(auth.headers.get('Location'));
  assert.equal(redirect.hostname,'accounts.google.com');
  assert.equal(redirect.searchParams.get('scope'),'openid');
  assert.equal(redirect.searchParams.get('code_challenge_method'),'S256');
  const oauthCookie=auth.headers.getSetCookie()[0].split(';')[0];
  const mismatch=await invoke('/auth/callback?state=wrong&code=test',{headers:{Cookie:oauthCookie}});
  assert.equal(mismatch.headers.get('Location'),'/?sign-in=failed');
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.includes('oauth2.googleapis.com')){
      assert.equal(options.body.get('redirect_uri'),origin+'/auth/callback');
      assert.ok(options.body.get('code_verifier'));
      return Response.json({access_token:'test-token'});
    }
    assert.equal(options.headers.Authorization,'Bearer test-token');
    return Response.json({sub:'test-subject'});
  });
  const callback=await invoke('/auth/callback?code=test&state='+redirect.searchParams.get('state'),{headers:{Cookie:oauthCookie}});
  assert.equal(callback.headers.get('Location'),'/');
  const sessionHeader=callback.headers.getSetCookie().find(value=>value.startsWith('__Host-spell-session='));
  assert.match(sessionHeader,/HttpOnly.*SameSite=Lax.*Secure/);
  const session=sessionHeader.split(';')[0];
  assert.equal((await (await invoke('/api/session',{headers:{Cookie:session}})).json()).signedIn,true);
  const body=JSON.stringify({completed:['food'],next:{animals:2}});
  const request = originValue=>({method:'PUT',headers:{Cookie:session,Origin:originValue,'Content-Type':'application/json'},body});
  assert.equal((await invoke('/api/progress',request('https://unrelated.example'))).status,403);
  assert.equal((await invoke('/api/progress',request(origin))).status,200);
  const state=await (await invoke('/api/session',{headers:{Cookie:session}})).json();
  assert.deepEqual(state.progress.completed,['food']);
  const logout=await invoke('/auth/logout',{method:'POST',headers:{Cookie:session,Origin:origin}});
  assert.equal(logout.status,200);
  assert.equal((await (await invoke('/api/session',{headers:{Cookie:session}})).json()).signedIn,false);
});
