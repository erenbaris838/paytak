// Who says which line of the story (13.0).
const SPEAK = { hero: 'p6 p11 p12 b3 l4 g2 e2 e9', blue: 'p2 p5 p10 b2 b4 light1 l1 e5', yellow: 'p3 selfie1 y1 y3 e6', green: 'p4 pirate1 g1 g3 e7', count: 'p8 p9 train2 l2 l6 gauntlet1 clock1 e1 e3 e8' };
const WHO = {}; for (const [w, k] of Object.entries(SPEAK)) for (const q of k.split(' ')) WHO[q] = w;
export const whoSays = k => WHO[k] || 'klik';
