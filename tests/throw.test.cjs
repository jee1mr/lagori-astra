// Run the actual animation rig without a browser or a WebGL context.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const L=require('../src/match.js'),T=require('../vendor/three.min.js');
for(const name of ['kit','athletes']){
  const file=path.resolve(__dirname,'../src/'+name+'.js');
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{THREE:T,LG:L},{filename:file});
}
L.kit=()=>[0,1].map(()=>[new T.BufferGeometry(),new T.MeshBasicMaterial()]);

test('the grip stays aligned with the forearm and meets the live ball on release',()=>{
  for(let id=0;id<14;id++){
    const team=Math.floor(id/7),game=new L.Match({first:team,duel:true});
    game.batter=id%7;
    game.setup();
    const p=game.thrower,actor=L.makePlayer(new T.Scene(),p),joint=i=>actor.bones[i].position;
    for(const hold of [0,12,93]){
      game.setup();
      game.press(team);
      let previous;
      for(let tick=-hold;tick<=60;tick++){
        if(tick===0)game.release(team);
        if(tick!==0)game.tick();
        actor.update(p,game,game.clock,L.STEP);
        const label=p.name+' at tick '+tick+' (hold '+hold+')';
        const upper=joint(13).clone().sub(joint(14));
        const fore=joint(15).clone().sub(joint(14));
        const fingers=new T.Vector3(0,-1,0).applyQuaternion(actor.bones[15].quaternion);
        const wrist=fore.angleTo(fingers)*180/Math.PI;
        const elbow=upper.angleTo(fore)*180/Math.PI;
        const socket=actor.hand.getWorldPosition(new T.Vector3());
        const launch=Math.round(L.OPEN_RELEASE/L.STEP);
        assert.ok(wrist<(tick<=0?2:tick<=launch?23:48),label+' wrist '+wrist);
        assert.ok(elbow>57&&elbow<168,label+' elbow '+elbow);
        if(previous)assert.ok(previous.distanceTo(socket)<.12,label+' discontinuous hand');
        if(tick<launch)assert.equal(game.ball.owner,id,label);
        if(tick===launch){
          assert.equal(game.ball.owner,-1,label);
          assert.ok(socket.distanceTo(game.ball)<.001,label+' missed release');
        }
        previous=socket;
      }
    }
  }
});
