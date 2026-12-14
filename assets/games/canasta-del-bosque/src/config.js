export const CONFIG = Object.freeze({
  width:420, height:640, duration:60, playerSpeed:310, actorWidth:176,
  playerMinX:88, playerMaxX:332, catchY:556, openingHalf:52,
  objectSize:40, spawnMargin:36, maxObjects:9, maxHazards:2,
  tutorialSeconds:10, fallSpeedStart:133, fallSpeedMax:192,
  intervalStart:.94, intervalMin:.70, maxStep:1/120
});
export const OBJECTS = Object.freeze([
  {id:'apple',name:'Manzana',kind:'good'},
  {id:'pear',name:'Pera',kind:'good'},
  {id:'acorn',name:'Bellota',kind:'good'},
  {id:'honey',name:'Tarro de miel',kind:'good'},
  {id:'star',name:'Estrella',kind:'good'},
  {id:'rock',name:'Piedra',kind:'hazard'},
  {id:'branch',name:'Rama seca',kind:'hazard'}
]);
export const OBJECT_BY_ID=Object.fromEntries(OBJECTS.map(o=>[o.id,o]));
