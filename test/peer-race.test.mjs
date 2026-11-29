import test from 'node:test';
import assert from 'node:assert/strict';
import {raceWinner,raceProgress} from '../src/peer-race-rules.mjs';
const progress=(overrides={})=>({seq:10,time:5,distance:200,score:100,done:true,finishTime:null,...overrides});

test('好友竞赛等双方完成，赛车按完赛时间，跑酷按距离，音乐按得分',()=>{
 assert.equal(raceWinner('kart',[progress({finishTime:90}),progress({finishTime:88})]),1);
 assert.equal(raceWinner('kart',[progress({finishTime:90}),progress({done:false})]),null);
 assert.equal(raceWinner('kart',[progress(),progress({finishTime:179})]),1);
 assert.equal(raceWinner('kart',[progress({distance:800}),progress({distance:700})]),0);
 assert.equal(raceWinner('runner',[progress({distance:800,score:1}),progress({distance:700,score:1000})]),0);
 assert.equal(raceWinner('dance',[progress({score:800}),progress({score:900})]),1);
 assert.equal(raceWinner('dance',[progress(),progress()]),-1);
});

test('好友竞赛拒绝非法分数，乱序消息与结算后的迟到消息不能改写结果',()=>{
 const before=raceProgress(progress({done:false}));
 assert.equal(raceProgress(progress({seq:9,score:999}),before),before);
 const finished=raceProgress(progress({seq:11,score:200}));
 assert.equal(raceProgress(progress({seq:12,score:999}),finished),finished);
 for(const input of [progress({score:NaN}),progress({distance:-1}),progress({seq:1.5}),progress({done:'yes'}),progress({finishTime:-10})])assert.throws(()=>raceProgress(input));
});
