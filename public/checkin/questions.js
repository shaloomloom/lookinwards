// Plain, non-clinical questions. On every scale, 5 is the better end.
const S=(id,t,lo,hi,h)=>({id,t,h,k:'scale',lo,hi});
const O=(id,t,o,h)=>({id,t,h,k:'one',o});
const M=(id,t,o,none,h)=>({id,t,h,k:'multi',o,none});
export const CORE=[
 S('mood','How is your mood today?','Very low','Very good'),
 S('calm','How calm has your body felt?','Very tense','Very calm'),
 S('energy','How much energy do you have?','None','Plenty'),
 S('rest','How rested do you feel after last night?','Not at all','Fully'),
 S('mind','How quiet has your mind been?','Very loud','Quiet','Worry, loops, intrusive thoughts.'),
 S('kind','How kind were you to yourself today?','Harsh','Kind')
];
export const SAFE=O('safe','Any thoughts of harming yourself, or of not wanting to be alive, today?',[['no','No'],['pass','Passing thoughts'],['strong','Strong thoughts'],['now','I might act on them']]);
export const POOL_A=[
 O('meds','Did you take your medication as planned?',[['y','Yes'],['p','Partly'],['n','No'],['x',"I don't take any"]]),
 M('subs','Did you use anything today?',[['alc','Alcohol'],['can','Cannabis'],['caf','A lot of caffeine'],['nic','Nicotine'],['oth','Something else']],'Nothing'),
 M('people','Who did you talk to today?',[['in','Someone in person'],['call','A phone call'],['msg','Messages'],['web','Online only']],'No one'),
 O('move','Did you move your body today?',[['y','Yes, properly'],['s','A little'],['n','No']]),
 O('out','Time outdoors today?',[['l','30 minutes or more'],['s','Some'],['n','None']]),
 O('eat','How did eating go today?',[['reg','Regular meals'],['some','Some meals'],['low','Barely ate'],['over','Ate far too much']])
];
export const POOL_B=[
 S('focus','How well could you concentrate?','Not at all','Well'),
 S('ease','How at ease were you around other people?','Very uneasy','At ease','Or how did it feel to think about them.'),
 S('body','How comfortable has your body felt?','Very uncomfortable','Comfortable','Pain, aches, tightness.'),
 S('control','How much in control of your day did you feel?','None','A lot'),
 S('hope','How hopeful do you feel about the next few days?','Not at all','Very'),
 S('present','How present did you feel?','Foggy or unreal','Here','Not numb, not detached.'),
 O('joy','Did anything feel good today, even briefly?',[['c','Clearly'],['a','A little'],['r','Hardly'],['n','No']]),
 O('did','Did you do one thing you meant to?',[['y','Yes'],['p','Part of it'],['n','No']])
];
export const HELP=M('help','What helped today?',[['rest','Rest or sleep'],['move','Moving'],['sun','Sun or outdoors'],['food','Food'],['ppl',"Someone's company"],['quiet','Quiet'],['make','Making something'],['med','Medication']],'Nothing really');
export const HARD=M('hard','What made it harder?',[['sleep','Poor sleep'],['race','Racing thoughts'],['body','Body pain or tension'],['lone','Loneliness'],['conf','Conflict'],['work','Pressure'],['noise','Noise or crowds'],['low','Low energy']],'Nothing in particular');
export const TRENDS=[['mood','Mood'],['calm','Calm'],['energy','Energy'],['rest','Rest'],['mind','Quiet mind'],['kind','Kindness to self']];
export const plan=dayNum=>[...CORE,POOL_A[dayNum%POOL_A.length],POOL_B[dayNum%POOL_B.length],SAFE,HELP,HARD];
export const ALL=[...CORE,SAFE,...POOL_A,...POOL_B,HELP,HARD];
