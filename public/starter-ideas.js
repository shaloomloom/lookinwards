// Owner-approved starter entries. Scores, events, account IDs and history are excluded.
const stacks=[{"text":"💲💲💲💲💲💲","emoji":"✨"},{"text":"💲💲💲💲💲","emoji":"✨"},{"text":"💲💲💲💲","emoji":"✨"},{"text":"💲💲💲","emoji":"✨"},{"text":"💲💲","emoji":"✨"},{"text":"💲","emoji":"✨"},{"text":"🚫💲","emoji":"✨"},{"text":"🚫💲💲","emoji":"✨"},{"text":"🚫💲💲💲","emoji":"✨"},{"text":"🚫💲💲💲💲","emoji":"✨"},{"text":"🚫💲💲💲💲💲","emoji":"✨"},{"text":"🚫💲💲💲💲💲💲","emoji":"✨"}];
const ratings=[{"text":"Went to Sleep? (+9)","emoji":"✨"},{"text":"Want to live?","emoji":"✨"},{"text":"Happy?","emoji":"✨"},{"text":"Tired","emoji":"✨"},{"text":"Hungry","emoji":"✨"},{"text":"Lonely","emoji":"✨"}];
const buttons=[{"text":"","emoji":"👨‍🍼"},{"text":"","emoji":"🐦‍⬛🪱"},{"text":"","emoji":"🧘"},{"text":"","emoji":"❤️"},{"text":"","emoji":"🫂"}];
export const stackStarters=()=>stacks.map((x,i)=>({...x,id:"stack-template-"+i}));
export const ratingStarters=()=>ratings.map((x,i)=>({...x,id:"rating-template-"+i,rating:null}));
export const buttonStarters=()=>buttons.map((x,i)=>({...x,id:"button-template-"+i}));
