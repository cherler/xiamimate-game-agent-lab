import {StrategyRoomStore} from './src/strategy-rooms.mjs';
import {rules as cards} from './src/card-room-rules.mjs';
import {rules as chess} from './src/chess-room-rules.mjs';

export class RoomStore extends StrategyRoomStore {
 constructor(){super({cards,chess});}
}
