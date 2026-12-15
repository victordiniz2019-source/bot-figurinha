const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Bot online 24h!'));
app.listen(PORT, () => console.log('Servidor web online na porta ' + PORT));

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const axios = require('axios');
const yts = require('yt-search');
const ytdl = require('@distube/ytdl-core');
const fs = require('fs');
const { exec } = require('child_process');

const DONO = '5574920029278';
const MEU_NUMERO = '5574920029278'; // << TROCA PELO NUMERO QUE VAI CONECTAR, COM DDD
const PREFIX = '.';
let antilinkAtivo = true;

const piadas = ['Por que o computador foi ao médico? Porque estava com vírus!','O que o zero disse para o oito? Que cinto legal!','Por que a galinha atravessou a rua? Para chegar do outro lado!'];
const conselhos = ['Beba água, descanse e não leve tudo tão a sério hoje.','Um passo de cada vez. Você está indo melhor do que pensa.'];
const quizzes = [{ q: 'Qual é a capital do Brasil? A) Rio B) Brasília C) SP', a: 'b' },{ q: 'Quanto é 7x8? A) 54 B) 56 C) 48', a: 'b' }];
let quizAtual = null;
function baixarComYTDLP(url, file) { return new Promise((res, rej) => { exec(`yt-dlp -x --audio-format mp3 -o "${file}" "${url}"`, (e) => e ? rej(e) : res()); }); }

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('sessao');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false, browser: ['Bot Completo', 'Chrome', '1.0'] });
  sock.ev.on('creds.update', saveCreds);

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(MEU_NUMERO);
        console.log('=====================================');
        console.log('SEU CODIGO DE PAREAR: ' + code);
        console.log('WhatsApp > Aparelhos conectados > Conectar com numero');
        console.log('=====================================');
      } catch (e) { console.log('Erro ao pedir codigo: ' + e.message); }
    }, 3000);
  }

  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'open') console.log('BOT FINAL CONECTADO 24h!');
    if (connection === 'close') {
      const rec = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (rec) start(); else console.log('Deslogado! Apague sessao e conecte de novo');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const jid = m.key.remoteJid;
    const isGroup = jid.endsWith('@g.us');
    const textoRaw = (m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || '').trim();
    const texto = textoRaw.toLowerCase();
    const sender = m.key.participant || m.key.remoteJid;
    const pushName = m.pushName || 'amigo';
    if (isGroup && antilinkAtivo && (texto.includes('https://') || texto.includes('chat.whatsapp.com'))) {
      try { await sock.sendMessage(jid, { delete: m.key }); return sock.sendMessage(jid, { text: `🚫 @${sender.split('@')[0]} mandou link e eu apaguei!`, mentions: [sender] }); } catch {}
    }
    if (['oi','ola','olá','opa','e ai','e aí','salve'].includes(texto)) {
      const r = ['Opa! Fala aí! 😎','Oi oi! Tava com saudade! 🔥','E aí, meu patrão! Digita .menu','Olá! Tudo certo por aí?'];
      return sock.sendMessage(jid, { text: r[Math.floor(Math.random()*r.length)] + ' ' + pushName + '!' });
    }
    if (texto.includes('bom dia')) return sock.sendMessage(jid, { text: 'Bom dia! ☀️ Que seu dia seja top, ' + pushName + '!' });
    if (texto.includes('boa noite')) return sock.sendMessage(jid, { text: 'Boa noite, ' + pushName + '! 🌙' });
    if (texto.includes('tudo bem')) return sock.sendMessage(jid, { text: 'Tudo ótimo! E você, ' + pushName + '? Digita .menu' });
    if (texto.includes('obrigado') || texto.includes('valeu')) return sock.sendMessage(jid, { text: 'De nada! 😎' });
    if (quizAtual && ['a','b','c'].includes(texto) && texto.length === 1) { const c = texto === quizAtual.a ? '✅ ACERTOU!' : '❌ Errou! Certa: ' + quizAtual.a.toUpperCase(); quizAtual = null; return sock.sendMessage(jid, { text: c }); }
    if (!textoRaw.startsWith(PREFIX)) return;
    const args = textoRaw.slice(1).trim().split(/ +/);
    const cmd = args.shift().toLowerCase();
    const query = args.join(' ');
    if (cmd === 'menu' || cmd === 'help') return sock.sendMessage(jid, { text: `🤖 *BOT COMPLETO FINAL* 🤖\n\nOlá ${pushName}!\n\n🎵 .play <musica>\n🖼️ .pinterest <nome>\n🏷️ .fig - figurinha\n\n🎲 .piada .conselho .dado .moeda .sorteio <a, b> .ppt <pedra/papel/tesoura> .quiz .casal .gay .roleta\n\n👥 .tagall .link .antilink on/off\n\n⚙️ .ping .hora .dono` });
    if (cmd === 'ping') return sock.sendMessage(jid, { text: '🏓 Pong! Bot online 24h! ✅' });
    if (cmd === 'hora') return sock.sendMessage(jid, { text: '🕐 ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) });
    if (cmd === 'dono') return sock.sendMessage(jid, { text: '👑 Dono: ' + DONO });
    if (cmd === 'piada') return sock.sendMessage(jid, { text: '😂 ' + piadas[Math.floor(Math.random()*piadas.length)] });
    if (cmd === 'conselho') return sock.sendMessage(jid, { text: '💡 ' + conselhos[Math.floor(Math.random()*conselhos.length)] });
    if (cmd === 'dado') return sock.sendMessage(jid, { text: '🎲 Caiu: ' + (Math.floor(Math.random()*6)+1) });
    if (cmd === 'moeda') return sock.sendMessage(jid, { text: '🪙 Caiu: ' + (Math.random()>0.5?'Cara':'Coroa') });
    if (cmd === 'sorteio') { if(!query) return sock.sendMessage(jid, {text:'Ex: .sorteio pizza, sushi'}); const ops=query.split(',').map(s=>s.trim()); return sock.sendMessage(jid, {text:'🎉 Sorteado: *'+ops[Math.floor(Math.random()*ops.length)]+'*'}); }
    if (cmd === 'ppt') { const es=['pedra','papel','tesoura']; const bot=es[Math.floor(Math.random()*3)]; const voce=query.toLowerCase(); if(!es.includes(voce)) return sock.sendMessage(jid, {text:'Ex: .ppt pedra'}); let res=voce===bot?'Empate! 😅':(voce==='pedra'&&bot==='tesoura'||voce==='papel'&&bot==='pedra'||voce==='tesoura'&&bot==='papel')?'Você ganhou! 🎉':'Eu ganhei! 😎'; return sock.sendMessage(jid, {text:`✊✋✌️ Você: ${voce} | Eu: ${bot}\n${res}`}); }
    if (cmd === 'quiz') { quizAtual=quizzes[Math.floor(Math.random()*quizzes.length)]; return sock.sendMessage(jid, {text:'🧠 *QUIZ*\n\n'+quizAtual.q+'\nResponda A, B ou C!'}); }
    if (cmd === 'casal') { const pct=Math.floor(Math.random()*101); return sock.sendMessage(jid, {text:`💕 ${pushName} + crush = ${pct}%!`}); }
    if (cmd === 'gay') return sock.sendMessage(jid, {text:`🏳️‍🌈 ${pushName} é ${Math.floor(Math.random()*101)}% gay! 😂`});
    if (cmd === 'roleta') return sock.sendMessage(jid, {text: Math.random()<0.16?'💥 BANG! Você morreu! 😵':'😅 Click... Você sobreviveu!'});
    if (cmd === 'antilink') { if(query==='on'){antilinkAtivo=true; return sock.sendMessage(jid, {text:'🚫 Antilink LIGADO!'});} if(query==='off'){antilinkAtivo=false; return sock.sendMessage(jid, {text:'✅ Antilink DESLIGADO!'});} return sock.sendMessage(jid, {text:'Use: .antilink on ou off - Atual: '+(antilinkAtivo?'LIGADO':'DESLIGADO')}); }
    if (cmd === 'tagall') { if(!isGroup) return sock.sendMessage(jid, {text:'Só em grupo!'}); const meta=await sock.groupMetadata(jid); const membros=meta.participants.map(p=>p.id); return sock.sendMessage(jid, {text:'📢 *CHAMANDO TODO MUNDO!*\n\n'+membros.map(id=>'@'+id.split('@')[0]).join('\n'), mentions:membros}); }
    if (cmd === 'link') { if(!isGroup) return sock.sendMessage(jid, {text:'Só em grupo!'}); try{const c=await sock.groupInviteCode(jid); return sock.sendMessage(jid, {text:'🔗 https://chat.whatsapp.com/'+c});}catch{return sock.sendMessage(jid, {text:'Sem permissão!'});} }
    if (cmd === 'play') {
      if(!query) return sock.sendMessage(jid, {text:'Ex: .play matue 333'});
      try {
        await sock.sendMessage(jid, {text:'🎵 Procurando: '+query+'...'});
        const r = await yts(query);
        if(!r.videos.length) return sock.sendMessage(jid, {text:'Não achei!'});
        const v = r.videos[0];
        await sock.sendMessage(jid, {text:'🎵 *'+v.title+'*\n👤 '+v.author.name+'\nBaixando via API...'});
        // TENTA API 1
        let dlUrl = null;
        try {
          const api1 = await axios.get('https://api.davidcyriltech.com/download/ytmp3?url=' + encodeURIComponent(v.url), { timeout: 30000 });
          dlUrl = api1.data?.result?.download_url || api1.data?.download_url || api1.data?.url;
        } catch {}
        // TENTA API 2 SE A 1 FALHAR
        if(!dlUrl) {
          try {
            const api2 = await axios.get('https://api.vreden.my.id/api/ytmp3?url=' + encodeURIComponent(v.url), { timeout: 30000 });
            dlUrl = api2.data?.result?.download || api2.data?.download;
          } catch {}
        }
        if(!dlUrl) {
          try {
            const api3 = await axios.get('https://api.siputzx.my.id/api/d/ytmp3?url=' + encodeURIComponent(v.url), { timeout: 30000 });
            dlUrl = api3.data?.data?.dl || api3.data?.dl || api3.data?.result?.download;
          } catch {}
        }
        if(!dlUrl) {
          try {
            const api4 = await axios.get('https://api.ryzendesu.vip/api/downloader/ytmp3?url=' + encodeURIComponent(v.url), { timeout: 30000 });
            dlUrl = api4.data?.url || api4.data?.download || api4.data?.result?.url;
          } catch {}
        }
        if(!dlUrl) {
          try {
            const api5 = await axios.get('https://api.agatz.xyz/api/ytmp3?url=' + encodeURIComponent(v.url), { timeout: 30000 });
            dlUrl = api5.data?.data?.download || api5.data?.download;
          } catch {}
        }
        if(!dlUrl) return sock.sendMessage(jid, {text:'API fora do ar, tenta de novo em 1 min!'});
        const resp = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 60000 });
        fs.writeFileSync('musica.mp3', Buffer.from(resp.data));
        await sock.sendMessage(jid, { audio: fs.readFileSync('musica.mp3'), mimetype: 'audio/mpeg', fileName: v.title + '.mp3' });
        try { fs.unlinkSync('musica.mp3'); } catch {}
        return;
      } catch { return sock.sendMessage(jid, {text:'Erro no play, tenta outra música!'}); }
    }
    if (cmd === 'play_old') {
      if(!query) return sock.sendMessage(jid, {text:'Ex: .play matue 333'});
      try { await sock.sendMessage(jid, {text:'🎵 Procurando: '+query+'...'}); const r=await yts(query); if(!r.videos.length) return sock.sendMessage(jid, {text:'Não achei!'}); const v=r.videos[0]; await sock.sendMessage(jid, {text:`🎵 *${v.title}*\n👤 ${v.author.name}\nBaixando...`}); const file='musica.mp3'; let ok=false; try { await new Promise((res, rej)=>{ const s=ytdl(v.url,{filter:'audioonly',quality:'highestaudio'}); const w=fs.createWriteStream(file); s.pipe(w); w.on('finish',()=>res()); w.on('error',rej); s.on('error',rej); }); ok=true; } catch { try { await baixarComYTDLP(v.url, file); ok=true; } catch {} } if(!ok) return sock.sendMessage(jid, {text:'Não consegui baixar, tenta outra!'}); await sock.sendMessage(jid, { audio: fs.readFileSync(file), mimetype:'audio/mpeg', fileName: v.title+'.mp3' }); try{fs.unlinkSync(file);}catch{} } catch { return sock.sendMessage(jid, {text:'Erro no play!'}); }
    }
    if (cmd === 'pinterest') { if(!query) return sock.sendMessage(jid, {text:'Ex: .pinterest gato fofo'}); try { await sock.sendMessage(jid, {text:'🖼️ Buscando: '+query+'...'}); const res=await axios.get('https://api.unsplash.com/search/photos?query='+encodeURIComponent(query)+'&per_page=3&client_id=DEMO'); const img=res.data.results[0]?.urls?.regular; if(img) await sock.sendMessage(jid, {image:{url:img},caption:'🖼️ '+query}); else await sock.sendMessage(jid, {text:'Não achei!'}); } catch { return sock.sendMessage(jid, {text:'Erro no pinterest!'}); } }
    if (cmd === 'fig' || cmd === 'sticker') { const quoted=m.message.extendedTextMessage?.contextInfo?.quotedMessage; const midia=quoted?.imageMessage||quoted?.videoMessage||m.message.imageMessage||m.message.videoMessage; if(!midia) return sock.sendMessage(jid, {text:'Responda foto/video com .fig!'}); try { await sock.sendMessage(jid, {text:'⏳ Fazendo figurinha...'}); const tipo=quoted?.imageMessage?'image':quoted?.videoMessage?'video':m.message.imageMessage?'image':'video'; const stream=await downloadContentFromMessage(midia,tipo); let buf=Buffer.from([]); for await(const c of stream) buf=Buffer.concat([buf,c]); try{await sock.sendMessage(jid, {sticker: buf}); return;}catch{} fs.writeFileSync('temp.jpg',buf); exec('ffmpeg -i temp.jpg -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white" -y temp.webp', async()=>{ try{await sock.sendMessage(jid, {sticker: fs.readFileSync('temp.webp')});}catch{await sock.sendMessage(jid, {text:'Não consegui!'});} try{fs.unlinkSync('temp.jpg'); fs.unlinkSync('temp.webp');}catch{} }); } catch { return sock.sendMessage(jid, {text:'Não consegui!'}); } }
  });
}
start();
