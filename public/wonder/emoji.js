import {partsOf} from '/calendar/assets/combinations.js';
const pictograph=/\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u,split=new Intl.Segmenter('en',{granularity:'grapheme'});
export const isEmoji=text=>{const parts=partsOf(text);return parts.length<=3&&parts.every(p=>pictograph.test(p)&&[...split.segment(p)].length===1)};
// Unnamed sets behind plain icons, so each emoji can mean anything. No face expressions or hand gestures.
const sections=[
 ['circle','<circle cx="12" cy="12" r="7.5"/>',
  '👃 🌬️ 🫁 🧠 🫀 👀 👁️ 👂 👄 🦷 🦴 🧬 🦵 🦶 💪 🛌 💤 🚿 🧼 🪥 🪒 💧 🧊 ⚡ 🔋 🩺 💊 🌡️ 🩹 🩸 ⚖️ 🏋️ 🤸 🚶 🏃 🧖 💆 🍃 🎈 🪶 🧯 🛡️ 👅 🧎 🧍 🤾 🤽 🚣 🧗 🚴 🏊 🛀 💅 💇 💈 🧻 🧪 💉 🏥 🚑 ♿ 🔬 😷 🤧 🥱 🍼 🧂 🥦 🥕 🍋 🫚 🌿 ☀️ 🌙 ⏰ 🕙 🥇 📈 ✅ 🆗 🔄 🫗 🚰 🏃‍♀️ 🧘‍♂️ 👟 🎽 🥋 🏓 🚭 🚱 🪫 💦 🌫️ 🪷'],
 ['triangle','<path d="M12 4.5 20 19H4z"/>',
  '🧘 🪷 🛕 📿 🔔 🕯️ ⚓ 🫧 💡 ⏳ 🕊️ ♾️ ☯️ 🕉️ 🌀 🔮 🪞 🧿 🪬 🗿 🌌 🪐 🌠 🌫️ 🪨 🎐 🎋 🪔 🧭 🔭 🔬 🗝️ 🔓 ⛓️‍💥 🚦 🛑 🎯 🪜 🧶 🪢 📖 💭 🤍 ⚪ 🟣 ✴️ ✳️ ❇️ 🔱 ⚜️ 🔆 〰️ ➰ ➿ 🎴 🀄 🃏 🪄 🎇 🎆 🌑 🌘 🌗 🌖 🌔 🌒 🌞 🌝 ☄️ 💫 ⛲ ⛩️ 🕌 🕍 ⛪ 🗼 🌁 🌉 📜 🪧 🔖 🧩 ♟️ 🎲 🪡 🧵 🕸️ 🐚 🥚 🐣 🌱 🪺 🪹 🚪 🔄 ⏸️ ▶️ ⏹️ 🔁 ❓ ❗ 💠 🔷'],
 ['square','<rect x="5" y="5" width="14" height="14" rx="2"/>',
  '🏠 🏡 🏢 🔑 🛏️ 🛋️ 🪑 🪟 🚪 🛁 🚽 🪴 🧺 🧹 🧽 🪣 🧴 🤫 🔇 🔥 ❄️ 🪭 💨 🛒 🍳 🫖 🔌 📶 📱 ⏰ 🧸 🖼️ 📦 🔧 🔨 🪛 💰 🪙 💳 🧾 📬 🔒 🌇 🏘️ 🏚️ 🏗️ 🧱 🪵 🛖 🏙️ 🌃 🌆 🏬 🏪 🏫 🏦 🏤 📺 📻 🖥️ 💻 ⌨️ 🖱️ 🖨️ 📷 💡 🔦 🏮 🕰️ ⌚ 📅 🗓️ 📌 📎 ✂️ 🗂️ 🗄️ 🗑️ 🧷 🧲 🪤 🪜 🧰 ⚙️ 🪚 🔩 💵 💶 💴 🏧 💼 📈 📉 🧮 🍽️ 🥄 🔪 🥣 🧊 🫙 🛍️ 👜 🌂 ☂️ 🪆 🎏'],
 ['diamond','<path d="M12 3.5 20 12l-8 8.5L4 12z"/>',
  '✈️ 🌍 🌏 🛂 🎫 🧳 🎒 🗺️ 🧭 🌴 🏝️ 🏖️ ⛺ 🏕️ 🏔️ 🌋 🏜️ 🗻 🛤️ 🚆 🚌 🛺 🚲 🛴 🛵 🏍️ 🚗 🚙 ⛴️ ⛵ 🛶 🚀 🎈 🪂 🪁 🕰️ 🗽 🗼 🏯 🕌 ⛩️ 🌉 🐘 🛫 🛬 🚁 🚂 🚄 🚅 🚇 🚊 🚉 🚕 🚐 🛻 🚚 🚜 🏎️ 🛳️ 🚢 🛥️ 🚤 🛸 🚠 🚡 🚟 🎢 🎡 🎠 🗿 🏰 🏟️ 🏛️ ⛪ 🕍 🛕 🕋 🌁 🌄 🌅 🌇 🎑 🏞️ 🌊 🐪 🐫 🦙 🧿 📸 ⛽ 🚏 🚥 🅿️ 🛣️ 🌐 🇮🇱 🇩🇪 🇹🇭 🇮🇳 🇱🇰 🇳🇵 🇻🇳 🇱🇦 🇬🇷 🇲🇾 🇨🇴 🇦🇱 🇯🇵'],
 ['star','<path d="m12 3.8 2.4 5.2 5.6.6-4.2 3.9 1.2 5.6-5-2.9-5 2.9 1.2-5.6L4 9.6 9.6 9z"/>',
  '🦊 🐻 🐻‍❄️ 🐼 🐨 🦁 🐯 🐺 🦝 🐴 🦄 🦌 🦒 🐘 🦘 🦥 🦦 🦫 🦔 🐇 🐿️ 🐈‍⬛ 🐩 🦉 🦅 🦜 🦩 🐧 🐢 🦎 🐍 🐸 🐙 🦑 🐬 🐳 🦈 🐠 🦀 🐝 🦋 🐞 🐌 🐉 🐶 🐕 🐱 🐈 🐭 🐹 🐰 🐮 🐷 🐗 🐵 🙈 🙉 🙊 🐒 🦍 🦧 🐔 🐓 🐤 🦆 🦢 🦚 🦤 🕊️ 🐦‍⬛ 🪿 🦇 🐅 🐆 🦓 🦛 🦏 🐃 🐂 🐄 🐖 🐏 🐑 🐐 🦬 🦣 🫎 🫏 🐁 🐀 🦨 🦡 🐊 🦕 🦖 🐋 🐟 🐡 🦐 🦞 🪼 🐚 🕷️ 🦂 🐜 🪲 🪳 🦗 🪰 🐛 🪱'],
 ['heart','<path d="M12 19.5C6 15.5 4 12.600 4 9.600a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 3-2 5.900-8 9.900z"/>',
  '❤️ 🧡 💚 💙 🤍 🖤 🫂 👨‍👩‍👦 👬 👶 🧔 👱 👩‍🦱 👩‍🦰 👨‍🦲 👵 👴 🥷 🧙 🧚 🧜 🦸 👓 🕶️ 🧢 🎩 👒 🪖 👑 💍 👕 🧥 👗 👖 👟 🥾 🩴 🎀 💈 💬 📞 💌 🎁 💛 💜 🤎 🩷 🩵 🩶 💗 💖 💞 💕 💘 💝 💔 ❤️‍🔥 ❤️‍🩹 👫 👭 👪 🧑 👨 👩 👧 👦 👨‍🦱 👨‍🦰 👱‍♀️ 👩‍🦳 👨‍🦳 👩‍🦲 🧔‍♀️ 👳 👲 🧕 🤵 👰 🤰 👮 🕵️ 💂 👷 🤴 👸 🧛 🧝 🧞 🦹 🎅 👼 🧑‍🎓 🧑‍🏫 🧑‍🍳 🧑‍🌾 🧑‍🔧 🧑‍💻 🧑‍🎨 🧑‍🚀 🧑‍⚕️ 👘 🥻 👔 👚 🩳 👙 🩱 🧣 🧤 🧦 👠 👡 👢 👞 🥿 👛 💄 🎓'],
 ['leaf','<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14zm0 0 8-8"/>',
  '☀️ 🌤️ 🌅 🌄 🌙 🌕 ✨ ⭐ 🌈 ☁️ 🌧️ ⛈️ ❄️ 🌊 🏞️ ⛰️ 🌲 🌳 🌴 🌵 🌿 🍀 🍂 🍁 🌱 🌾 🌷 🌸 🌹 🌺 🌻 🌼 💐 🍄 🐚 🪸 🪵 🐕 🐈 🐦 🌓 🔥 🌪️ 🌍 🌑 🌠 ⚡ 💧 💨 🌬️ 🌀 ☔ ⛄ ☃️ 🌨️ 🌩️ 🌦️ 🌥️ ⛅ 🌡️ 🪐 ☄️ 🌌 🌋 🏔️ 🗻 🏜️ 🏝️ 🏖️ 🌇 🪴 🎄 🎋 🎍 🌽 ☘️ 🍃 🪻 🪷 🥀 🏵️ 💮 🌰 🥜 🫘 🪨 🕸️ 🐾 🦋 🐝 🐞 🦎 🐢 🐇 🦌 🦢 🦩 🦜 🦉 🐠 🐬 🐙'],
 ['cup','<path d="M5 9h11v5a5.500 5.500 0 0 1-11 0zm11 1h1.500a2.500 2.500 0 0 1 0 5H16M8 3.500v2.500m4-2.500v2.500"/>',
  '☕ 🍵 🧉 🥤 🧃 🥛 🍷 🍺 🥂 🍞 🥐 🥯 🫓 🧀 🥚 🥞 🍲 🍜 🍝 🍛 🍚 🍣 🥟 🥙 🧆 🥗 🍕 🍔 🌮 🍎 🍌 🍉 🍇 🍓 🍒 🍑 🥭 🍍 🥥 🥑 🫒 🍅 🥕 🌶️ 🧄 🍯 🍫 🍪 🍰 🍦 🫖 🍶 🍸 🍹 🍾 🥃 🧋 🚰 🥖 🥨 🧇 🥓 🥩 🍗 🍖 🌭 🥪 🫔 🥘 🫕 🍱 🍘 🍙 🍢 🍡 🥠 🥡 🍤 🍥 🥮 🍧 🍨 🥧 🧁 🎂 🍮 🍭 🍬 🍩 🍿 🌰 🥜 🍏 🍐 🍊 🍋 🍈 🫐 🥝 🍆 🥔 🌽 🫑 🥒 🥬 🥦 🧅 🫘 🫛 🍠 🧈 🧂 🥫 🥣 🥢 🍴'],
 ['spark','<path d="M13 3 5.500 13.500H11L10 21l8.500-11.500H13z"/>',
  '🎓 📚 ✍️ ✏️ 📝 📐 📏 🧮 ♟️ 🧩 🎲 💻 ⌨️ 🤖 🛠️ 💼 📈 🏆 🥇 🎵 🎸 🎹 🥁 🎤 🎧 🎨 🖌️ 🎬 📷 🎭 🎪 💃 🕺 🎉 🪩 🏊 🏄 🤿 🧗 🚴 ⚽ 🏀 🏓 🥋 🛹 🎣 📖 📕 📗 📘 📙 📓 📒 🔖 🖊️ 🖋️ 🖍️ 📊 📋 🔢 ➗ ✖️ ➕ ➖ 🟰 🧠 💡 🔍 🧪 🧬 🔭 📡 🛰️ 💾 💿 🖥️ 📱 🎙️ 🎚️ 🎛️ 📻 🎷 🎺 🎻 🪕 🪘 🪇 🪈 🎼 🎶 🎞️ 📽️ 🎥 📹 📺 🎮 🕹️ 🎰 🎯 🎳 🏈 ⚾ 🥎 🏐 🏉 🎾 🥏 🏸 🏒 🏑 🥍 🏏 ⛳ 🏹 🥊 ⛸️ 🥌 🎿 ⛷️ 🏂 🪂 🏋️ 🤺 🏇 🏌️ 🥈 🥉 🏅 🎖️ 🎗️ 🎟️ 🤹 🛼 🛷'],
 ['count','<path d="M9.500 4 8 20m8-16-1.500 16M5 9h15M4 15h15"/>',
  '0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 #️⃣ *️⃣ 💯 🔢 ➕ ➖ ✖️ ➗ 🟰 ♾️ 🥇 🥈 🥉 🏅 🎖️ 🔺 🔻 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛 ⏱️ ⏲️ ⏰ 📅 📆 🗓️ 🔁 🔂 🔄 ⬆️ ⬇️ ⬅️ ➡️ ↗️ ↘️ ↕️ 📊 📈 📉 🧮 🎰 🎳 🎯 🪙 💲'],
 ['shape','<path d="M12 4a8 8 0 1 0 0 16M12 4v16"/>',
  '🔴 🟠 🟡 🟢 🔵 🟣 🟤 ⚫ ⚪ 🟥 🟧 🟨 🟩 🟦 🟪 🟫 ⬛ ⬜ 🔶 🔷 🔸 🔹 🔺 🔻 💠 🔘 🔳 🔲 ▪️ ▫️ ◾ ◽ ✔️ ✅ ❌ ❎ ⭕ 🚫 ⛔ 📛 💢 ♨️ ❗ ❓ ❕ ❔ ‼️ ⁉️ ⚠️ ☢️ ☣️ ⚛️ 🕉️ ✡️ ☸️ ☮️ ☯️ ✝️ ☪️ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ ⛎ 🆒 🆕 🆓 🆙 🔝 🔛 🔜 🔚 🔙 ©️ ®️ ™️ 🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈'],
];
export function startPicker(strip,bar,choose){
 const key='lookinwards-wonder-recent',tabKey='lookinwards-wonder-section';
 const known=new Set(sections.flatMap(s=>s[2].split(' ')));
 const clock='<circle cx="12" cy="12" r="7.5"/><path d="M12 8v4.500l3 1.500"/>';
 let recent=[],open='circle';try{recent=(JSON.parse(localStorage.getItem(key))||[]).filter(e=>known.has(e));open=localStorage.getItem(tabKey)||open}catch{}
 const all=()=>recent.length?[['recent',clock,recent.join(' ')],...sections]:sections;
 function tabs(){bar.replaceChildren(...all().map(([name,icon])=>{const b=document.createElement('button');b.type='button';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg>';b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(name===open));b.onclick=()=>show(name);return b}))}
 function show(name){
  const section=all().find(s=>s[0]===name)||sections[0];open=section[0];try{localStorage.setItem(tabKey,open)}catch{}
  tabs();
  strip.replaceChildren(...section[2].split(' ').map(emoji=>{
   const b=document.createElement('button');b.type='button';b.textContent=emoji;
   // The open set stays still after a tap; Recent updates the next time it opens.
   b.onclick=()=>{recent=[emoji,...recent.filter(e=>e!==emoji)].slice(0,24);try{localStorage.setItem(key,JSON.stringify(recent))}catch{}tabs();choose(emoji)};
   return b;
  }));strip.scrollLeft=0;
 }
 show(open);
}

