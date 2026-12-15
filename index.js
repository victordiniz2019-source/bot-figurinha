const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const sharp = require('sharp');
const yts = require('yt-search');
const ytdl = require('@distube/ytdl-core');
const axios = require('axios');
const piadas = ["Por que o pato caiu? Porque ele pisou no tomate!","O que o zero disse pro oito? Que cinto maneiro!","Por que o computador foi ao médico? Porque tava com vírus!","Qual é o peixe que cai do céu? A chuva!","Por que a vaca foi pro espaço? Pra ver a Via Láctea!","O que o pão disse pra manteiga? Você derrete meu coração!"];
const r8 = ["Sim, com certeza!","Pode apostar!","Hmm, acho que não...","Talvez, tenta de novo","Com certeza não!","Os sinais dizem que sim!"];
function rand(a){ return a[Math.floor(Math.random()*a.length)]; }
let antilink = {};
let bemvindo = {};
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    const phone = (process.env.PHONE_NUMBER || '').replace(/\D/g, '');
    setTimeout(async () => { try { const code = await sock.requestPairingCode(phone); console.log('🔥 SEU CODIGO DE PAREAMENTO:', code); } catch (e) { console.log('Erro pareamento:', e.message); } }, 3000);
  }
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'close') { const r = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut; if (r) startBot(); }
    else if (connection === 'open') console.log('✅ BOT ONLINE NA NUVEM!');
  });
  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    if (bemvindo[id] && action === 'add') {
      for (const p of participants) await sock.sendMessage(id, { text: `👋 Bem-vindo(a) ao grupo, @${p.split('@')[0]}!\n\nDigita !menu pra ver os comandos! 🔥`, mentions: [p] });
    }
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const jid = msg.key.remoteJid;
        const isGroup = jid.endsWith('@g.us');
        let m = msg.message;
        if (m.viewOnceMessage) m = m.viewOnceMessage.message;
        if (m.ephemeralMessage) m = m.ephemeralMessage.message;
        if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message;
        let imgMsg = m.imageMessage;
        let caption = imgMsg?.caption || m.conversation || m.extendedTextMessage?.text || '';
        if (!imgMsg && m.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage) imgMsg = m.extendedTextMessage.contextInfo.quotedMessage.imageMessage;
        const cmd = caption.toLowerCase().trim();
        const texto = caption;
        const nome = msg.pushName || 'Você';
        if (isGroup && antilink[jid] && (caption.includes('http') || caption.includes('wa.me') || caption.includes('chat.whatsapp'))) {
          await sock.sendMessage(jid, { delete: msg.key });
          await sock.sendMessage(jid, { text: `🚫 @${msg.key.participant.split('@')[0]} Link não permitido aqui!`, mentions: [msg.key.participant] });
          continue;
        }
        if (imgMsg && (cmd.includes('!figurinha') || cmd.includes('!sticker'))) {
          await sock.sendMessage(jid, { text: 'Fazendo sua figurinha... ⏳' });
          const stream = await downloadContentFromMessage(imgMsg, 'image');
          let buffer = Buffer.from([]); for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
          const webp = await sharp(buffer).resize(512, 512, { fit: 'cover' }).webp({ quality: 90 }).toBuffer();
          await sock.sendMessage(jid, { sticker: webp });
        }
        else if (imgMsg && cmd.includes('!figsemfundo')) {
          await sock.sendMessage(jid, { text: 'Tirando o fundo... ✂️' });
          const stream = await downloadContentFromMessage(imgMsg, 'image');
          let buffer = Buffer.from([]); for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
          const circle = Buffer.from('<svg><circle cx="256" cy="256" r="256"/></svg>');
          const webp = await sharp(buffer).resize(512, 512, { fit: 'cover' }).composite([{ input: circle, blend: 'dest-in' }]).webp().toBuffer();
          await sock.sendMessage(jid, { sticker: webp });
        }
        else if (cmd.startsWith('!play')) {
          const query = texto.slice(5).trim();
          if (!query) { await sock.sendMessage(jid, { text: 'Usa: !play nome da musica' }); continue; }
          await sock.sendMessage(jid, { text: 'Baixando: ' + query + ' 🎵' });
          try { const r = await yts(query); const video = r.videos[0]; if (!video) { await sock.sendMessage(jid, { text: 'Não achei!' }); continue; } const stream = ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' }); let buf = Buffer.from([]); for await (const c of stream) buf = Buffer.concat([buf, c]); await sock.sendMessage(jid, { audio: buf, mimetype: 'audio/mpeg', fileName: video.title + '.mp3' }); } catch (e) { await sock.sendMessage(jid, { text: 'Erro no play: ' + e.message }); }
        }
        else if (cmd.startsWith('!tiktok')) {
          const link = texto.split(' ')[1];
          if (!link) { await sock.sendMessage(jid, { text: 'Usa: !tiktok link do video' }); continue; }
          await sock.sendMessage(jid, { text: 'Baixando TikTok... 📥' });
          try { const r = await axios.get('https://www.tikwm.com/api/?url=' + encodeURIComponent(link)); const url = r.data.data.play; await sock.sendMessage(jid, { video: { url }, caption: '🎵 ' + (r.data.data.title || '') }); } catch (e) { await sock.sendMessage(jid, { text: 'Não consegui baixar esse TikTok!' }); }
        }
        else if (cmd.startsWith('!insta')) {
          const link = texto.split(' ')[1];
          if (!link) { await sock.sendMessage(jid, { text: 'Usa: !insta link do reels' }); continue; }
          await sock.sendMessage(jid, { text: 'Baixando Insta... 📥' });
          try { const r = await axios.get('https://www.tikwm.com/api/?url=' + encodeURIComponent(link)); await sock.sendMessage(jid, { video: { url: r.data.data.play }, caption: '📸 Insta' }); } catch (e) { await sock.sendMessage(jid, { text: 'Não consegui baixar esse Insta!' }); }
        }
        else if (cmd.startsWith('!pin') || cmd.startsWith('!pinterest')) {
          const q = texto.replace(/!pinterest|!pin/i, '').trim() || 'aesthetic';
          await sock.sendMessage(jid, { text: 'Buscando no Pinterest: ' + q + ' 📌' });
          try { const res = await axios.get('https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(q), { headers: { 'User-Agent': 'Mozilla/5.0' } }); const matches = [...res.data.matchAll(/https:\/\/i\.pinimg\.com\/[^\s"\\]+/g)].map(x=>x[0].replace(/\/236x\//, '/736x/')); const uniq = [...new Set(matches)].slice(0,3); if (!uniq.length) { await sock.sendMessage(jid, { text: 'Não achei, tenta outra palavra!' }); continue; } for (const url of uniq) await sock.sendMessage(jid, { image: { url }, caption: '📌 ' + q }); } catch (e) { await sock.sendMessage(jid, { text: 'Erro no Pinterest!' }); }
        }
        else if (cmd.startsWith('!filme') || cmd.startsWith('!cine')) {
          const q = texto.replace(/!filme|!cine/i, '').trim();
          if (!q) { await sock.sendMessage(jid, { text: 'Usa: !filme nome' }); continue; }
          try { const res = await axios.get('https://pt.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(q)); await sock.sendMessage(jid, { text: '🎬 ' + res.data.title + '\n\n' + (res.data.extract || '').slice(0, 800) }); } catch (e) { await sock.sendMessage(jid, { text: 'Não achei esse filme!' }); }
        }
        else if (cmd.startsWith('!ia') || cmd.startsWith('!conversar') || cmd.startsWith('!bot')) {
          const q = texto.replace(/!ia|!conversar|!bot/i, '').trim();
          if (!q) { await sock.sendMessage(jid, { text: 'Fala comigo! Usa: !ia qual é a boa hoje?' }); continue; }
          await sock.sendMessage(jid, { text: 'Pensando... 🧠' });
          try { const res = await axios.get('https://text.pollinations.ai/' + encodeURIComponent('Você é o bot do Vector, legal, jovem, fala gíria brasileira, responde curto. Pergunta: ' + q)); await sock.sendMessage(jid, { text: String(res.data).slice(0, 1500) }); } catch (e) { await sock.sendMessage(jid, { text: 'Deu bug, tenta de novo!' }); }
        }
        else if (cmd.startsWith('!clima')) {
          const cidade = texto.replace(/!clima/i, '').trim() || 'São Paulo';
          try { const res = await axios.get('https://wttr.in/' + encodeURIComponent(cidade) + '?format=j1'); const c = res.data.current_condition[0]; await sock.sendMessage(jid, { text: `🌦️ CLIMA - ${cidade}\n\n🌡️ ${c.weatherDesc[0].value} - ${c.temp_C}°C\n💧 Umidade: ${c.humidity}%\n💨 Vento: ${c.windspeedKmph} km/h` }); } catch (e) { await sock.sendMessage(jid, { text: 'Não achei essa cidade!' }); }
        }
        else if (cmd.startsWith('!traduzir')) {
          const txt = texto.replace(/!traduzir/i, '').trim();
          if (!txt) { await sock.sendMessage(jid, { text: 'Usa: !traduzir hello' }); continue; }
          try { const res = await axios.get('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(txt) + '&langpair=en|pt'); await sock.sendMessage(jid, { text: '🌍 Tradução: ' + res.data.responseData.translatedText }); } catch (e) { await sock.sendMessage(jid, { text: 'Erro ao traduzir!' }); }
        }
        else if (cmd === '!noticia' || cmd === '!noticias') {
          try { const res = await axios.get('https://news.google.com/rss?hl=pt-BR&gl=BR&ceid=BR:pt-419'); const items = [...res.data.matchAll(/<title>(.*?)<\/title>/g)].map(x=>x[1]).slice(2,6); await sock.sendMessage(jid, { text: '📰 NOTÍCIAS DE HOJE:\n\n' + items.map((t,i)=>`${i+1}. ${t}`).join('\n\n') }); } catch (e) { await sock.sendMessage(jid, { text: 'Erro nas notícias!' }); }
        }
        else if (cmd === '!bemvindo') { bemvindo[jid] = !bemvindo[jid]; await sock.sendMessage(jid, { text: bemvindo[jid] ? '✅ Bem-vindo LIGADO!' : '❌ Bem-vindo DESLIGADO!' }); }
        else if (cmd === '!antilink') { antilink[jid] = !antilink[jid]; await sock.sendMessage(jid, { text: antilink[jid] ? '✅ Antilink LIGADO!' : '❌ Antilink DESLIGADO!' }); }
        else if (cmd === '!piada') await sock.sendMessage(jid, { text: '😂 ' + rand(piadas) });
        else if (cmd === '!dado') await sock.sendMessage(jid, { text: '🎲 ' + nome + ' tirou: ' + (Math.floor(Math.random()*6)+1) });
        else if (cmd === '!moeda' || cmd === '!caraoucoroa') await sock.sendMessage(jid, { text: '🪙 Caiu: ' + rand(['CARA','COROA']) });
        else if (cmd.startsWith('!ppt')) { const op = ['pedra','papel','tesoura']; const bot = rand(op); const user = texto.toLowerCase().includes('pedra') ? 'pedra' : texto.toLowerCase().includes('papel') ? 'papel' : texto.toLowerCase().includes('tesoura') ? 'tesoura' : ''; if (!user) { await sock.sendMessage(jid, { text: 'Usa: !ppt pedra / papel / tesoura' }); continue; } let res = user===bot ? 'Empatou! 😐' : (user==='pedra'&&bot==='tesoura'||user==='papel'&&bot==='pedra'||user==='tesoura'&&bot==='papel') ? 'Você ganhou! 🎉' : 'Eu ganhei! 😎'; await sock.sendMessage(jid, { text: `Você: ${user}\nEu: ${bot}\n${res}` }); }
        else if (cmd.startsWith('!ship')) { const n = texto.slice(5).trim() || 'vocês'; await sock.sendMessage(jid, { text: `💘 SHIP: ${n}\nCompatibilidade: ${Math.floor(Math.random()*101)}%` }); }
        else if (cmd.startsWith('!chance')) { const q = texto.slice(7).trim() || 'isso'; await sock.sendMessage(jid, { text: `🎯 Chance de ${q}: ${Math.floor(Math.random()*101)}%` }); }
        else if (cmd.startsWith('!8ball') || cmd.startsWith('!pergunta')) await sock.sendMessage(jid, { text: '🎱 ' + rand(r8) });
        else if (cmd === '!sorte') await sock.sendMessage(jid, { text: '🍀 Sua sorte hoje: ' + rand(['Vai dar tudo certo!','Dia de sorte!','Cuidado com fofoca hoje!','Vai ganhar uma figurinha top!']) });
        else if (cmd === '!menu' || cmd === '!help') await sock.sendMessage(jid, { text: '🤖 MENU DO VECTOR - BOT COMPLETASSO\n\n📸 !figurinha - foto vira figurinha\n✂️ !figsemfundo - figurinha recortada\n🎵 !play nome da musica\n📌 !pin palavra - foto Pinterest\n🎬 !filme nome\n🧠 !ia pergunta - conversa\n📥 !tiktok link\n📸 !insta link\n🌦️ !clima cidade\n🌍 !traduzir texto\n📰 !noticia\n👋 !bemvindo\n🚫 !antilink\n😂 !piada\n🎲 !dado\n🪙 !moeda\n✊ !ppt pedra/papel/tesoura\n💘 !ship nome + nome\n🎯 !chance algo\n🎱 !8ball pergunta\n🍀 !sorte\n\nFeito por Vector! 🔥' });
      } catch (e) { console.log('Erro msg:', e.message); }
    }
  });
}
startBot();
