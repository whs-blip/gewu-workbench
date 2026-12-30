// One world, in metres. Coordinates are X, Y (up), Z. The front edge is Z=+6.1.
export const MIRRORS=[[-4,1.58,-1.8],[3.95,1.58,-1.6],[-2.7,1.45,2.15]];
export const TARGET=[0,1.65,-.95], GATE=[0,0,-4.65], SUN_AZ=.58;
export const GUARDS=[[-4.65,2.2,-3.9],[4.65,2.2,-3.9]];
export const BLOCKS=[-1,1].flatMap(i=>[
 {x:i*2.55,z:-2.81,w:.8,d:.8,h:2.45},
 {x:i*4.86,z:.35,w:.9,d:.9,h:2.2}
]);
export const BRIDGE=[[-6.3,-3.46,.08],[-2.31,-.69,.23],[.59,2.24,.38],[3.66,6.3,.53]]
 .map(([a,b,h])=>({x:(a+b)/2,z:4.75,w:b-a,d:2.7,h}));
export const EMBERS=[[3.1,.45,1.65],[5.64,.45,1.65],[5.64,.45,-1.85],[-3.8,.45,1.25],[-5.64,.45,-1.85],[-.05,.45,-3.7]];
export const ALTAR=[0,0,1.45], RADIUS=.56, BUFFER_MS=100;

