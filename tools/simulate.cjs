// Deterministic balance checks. Uses the same fixed tick and input surface as the browser.
const {Match, STEP, dist}=require('../src/match.js');
function run({level=1, first=0, seed, power=.65, runner='route', keeper='idle', log=false}){
  const g=new Match({level,first,seed});
  const event=[];
  let hold=0;
  if(!first)g.press();
  let prev=-1, ready=0, jump=0;
  for(let n=0;n<120*45&&!g.result;n++){
    if(g.charge>=power&&g.held)g.release();
    if(g.live&&!first){
      if(runner!=='idle'){
        if(g.input.route!==undefined)g.input.route=true;
        else g.input.destination=g.objective;
        const w=g.weapon;
        if(w&&!w.pass&&w.to===g.control&&runner==='dodge'&&w.time>w.duration-.14&&g.human.cool===0){g.press();jump++}
      }
    }
    if(g.live&&first&&g.holder){
      if(g.ball.owner!==prev)ready=g.clock+.32;
      if(keeper!=='idle'&&g.clock>ready&&!g.weapon){
        if(keeper==='pass'&&!g.stats[0].passes)g.pass();
        else g.press();
      }
    }
    prev=g.ball.owner;
    g.tick(STEP);
    if(log)for(const e of g.events){
      if(['bounce','stone','control'].includes(e.type))continue;
      const w=g.weapon;
      event.push([e.clock.toFixed(2),e.type+' '+(g.players[e.id]?.name||''),g.holder?.name||' ',g.count,
      (g.human.x).toFixed(2),g.human.z.toFixed(2),g.human.action,w?[w.x,w.z].map(x=>x.toFixed(1)).join(','):''].join(' '));
    }
    g.events.length=0;
  }
  if(log)console.log(event.join('\n'));
  return {reason:g.result?.reason||'timeout',time:g.clock,team:g.result?.winner,jump,stats:g.stats,g};
}
module.exports=run;
if(require.main===module){
  const n=+process.argv[2]||60;
  for(const level of (process.argv[3]?process.argv[3].split(',').map(Number):[0,1,2])){
    for(const [first,runner,keeper] of [[0,'idle'],[0,'route'],[0,'dodge'],[1,null,'idle'],[1,null,'tag'],[1,null,'pass']]){
      const stats={},stuck=[];
      let inPlay=0,ended=0,dodged=0,passes=0;
      for(let i=0;i<n;i++){
        const r=run({level,first,seed:42007+257*i,runner,keeper});
        stats[r.reason]=(stats[r.reason]||0)+1;
        if(r.team>=0){inPlay++;ended+=r.time;dodged+=r.stats[0].dodges;passes+=r.stats[1].passes}
        if(r.reason==='timeout')stuck.push(r.g.options.seed);
      }
      console.log(level,first?'defend':'attack',first?keeper:runner,JSON.stringify(stats),'avg',(ended/(inPlay||1)).toFixed(2),'dodges',dodged,'AI passes',passes,stuck.slice(0,8));
    }
  }
}
