import * as strategy from './strategy-cards.mjs';
import {cardView,validateDeck,STARTERS} from './cards.mjs';
import {cardPresentation} from './card-events.mjs';

export const rules={
 strategy,view:cardView,
 configure(value){
  const faction=value?.faction||'W',deck=value?.deck||STARTERS[faction];
  if(!validateDeck(faction,deck))throw Error('卡组无效');
  return {faction,deck};
 },
 recordPresentation(room,state){
  const cue=cardPresentation(state);
  if(cue){
   room.recent.push({cue,views:[cardView(state,0),cardView(state,1)]});
   room.recent=room.recent.slice(-24);
  }
 }
};
