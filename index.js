const {default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadContentFromMessage} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const axios = require('axios');

const {exec} = require('child_process');
const express = require('express');
const app = express();
app.get('/',(req,res)=>res.send('BOT ON'));
app.listen(process.env.PORT || 10000, ()=>console.log('PORTA ON'));

let phoneNumber = '5574920029278';
let antiLinkGroups = new Set();
let quizData = {};

async function connect(){
  const {state, saveCreds} = await useMultiFileAuthState('sessao');
  const sock = makeWASocket({logger: pino({level:'silent'}), auth: state, printQRInTerminal: false, browser: ['Bot','Chrome','1.0']});
  if(!sock.authState.creds.registered){
    setTimeout(async()=>{
      try{ let code = await sock.requestPairingCode(phoneNumber); console.log('CODIGO:', code); }catch(e){ console.log('ERRO CODIGO', e.message); }
    }, 3000);
  }
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u)=>{
    const {connection, lastDisconnect} = u;
    if(connection === 'open') console.log('BOT FINAL CONECTADO 24h!');
    if(connection === 'close' && lastDisconnect?.error?.output?.statusCode !== 401){
      console.log('RECONECTANDO...'); setTimeout(connect, 3000);
    }
  });
  sock.ev.on('messages.upsert', async ({messages})=>{
    try{
      const m = messages[0]; if(!m.message || m.key.fromMe) return;
      const jid = m.key.remoteJid;
      const isGroup = jid.endsWith('@g.us');
      const msg = m.message;
      const text = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || '';
      const sender = m.key.participant || m.key.remoteJid;

      // ANTILINK
      if(isGroup && antiLinkGroups.has(jid) && /https?:\/\/|wa\.me|chat\.whatsapp\.com/i.test(text)){
        await sock.sendMessage(jid,{delete: m.key});
        await sock.sendMessage(jid,{text:`@${sender.split('@')[0]} Link removido!`, mentions:[sender]});
        return;
      }
      if(!text.startsWith('.')) return;
      const [cmdRaw, ...rest] = text.slice(1).trim().split(' ');
      const cmd = cmdRaw.toLowerCase();
      const query = rest.join(' ');
      const quoted = msg.extendedTextMessage?.contextInfo?.quotedMessage;
      const isQuotedImage = quoted?.imageMessage;
      const isQuotedVideo = quoted?.videoMessage;
      const reply = (t)=>sock.sendMessage(jid,{text:t},{quoted:m});

      if(cmd === 'menu' || cmd === 'help'){
        return reply(`*BOT COMPLETO FINAL*\n\n.play nome da musica\n.pinterest nome\n.fig (marca foto)\n.piada\n.conselho\n.dado\n.moeda\n.sorteio numero\n.ppt pedra/papel/tesoura\n.quiz\n.casal\n.gay @pessoa\n.roleta\n.tagall\n.link\n.antilink on/off\n.ping\n.hora\n.dono`);
      }
      if(cmd === 'ping') return reply('Pong! Bot ON ✅');
      if(cmd === 'hora') return reply('Hora: '+new Date().toLocaleTimeString('pt-BR'));
      if(cmd === 'dono') return reply('Dono: Vector Alves - wa.me/5574920029278');
      if(cmd === 'piada'){
        const piadas=['Por que o computador foi ao médico? Porque pegou um vírus!','O que o zero disse pro oito? Que cinto maneiro!','Por que a vaca foi pro espaço? Pra ver a Via Láctea!'];
        return reply('😂 '+piadas[Math.floor(Math.random()*piadas.length)]);
      }
      if(cmd === 'conselho'){
        const c=['Beba água!','Não desista!','Descansa um pouco!','Foca que dá certo!'];
        return reply('💡 '+c[Math.floor(Math.random()*c.length)]);
      }
      if(cmd === 'dado') return reply('🎲 Caiu: '+(Math.floor(Math.random()*6)+1));
      if(cmd === 'moeda') return reply('🪙 Caiu: '+(Math.random()<0.5?'Cara':'Coroa'));
      if(cmd === 'sorteio'){
        let max = parseInt(query)||100;
        return reply(`🎰 Sorteado: ${Math.floor(Math.random()*max)+1} de 1 a ${max}`);
      }
      if(cmd === 'ppt'){
        const op=['pedra','papel','tesoura']; const bot=op[Math.floor(Math.random()*3)];
        let r='Empate!'; if((query==='pedra'&&bot==='tesoura')||(query==='papel'&&bot==='pedra')||(query==='tesoura'&&bot==='papel')) r='Você ganhou!'; else if(query!==bot && op.includes(query)) r='Bot ganhou!';
        return reply(`Você: ${query} | Bot: ${bot} - ${r}`);
      }
      if(cmd === 'quiz'){
        const perguntas=[{q:'Quanto é 2+2?', a:'4'},{q:'Capital do Brasil?', a:'brasilia'},{q:'Cor do céu?', a:'azul'}];
        const p=perguntas[Math.floor(Math.random()*perguntas.length)];
        quizData[jid]=p.a; return reply('❓ Quiz: '+p.q+'\nResponda com .resposta sua_resposta');
      }
      if(cmd === 'resposta'){
        if(!quizData[jid]) return reply('Nenhum quiz ativo. Use .quiz');
        let certo = query.toLowerCase()===quizData[jid];
        delete quizData[jid]; return reply(certo?'✅ Acertou!':'❌ Errou! Era: '+quizData[jid]);
      }
      if(cmd === 'casal'){
        const membros = m.key.participant ? [sender] : [sender];
        return reply('💑 Casal do dia: @'+sender.split('@')[0]+' + Bot ❤️',{mentions:[sender]});
      }
      if(cmd === 'gay'){
        return reply('🏳️‍🌈 Taxa gay: '+Math.floor(Math.random()*101)+'%');
      }
      if(cmd === 'roleta'){
        return reply('🔫 Roleta: '+(Math.random()<0.16?'💥 BANG! Você morreu!':'😅 Click... escapou!'));
      }
      if(cmd === 'link'){
        if(!isGroup) return reply('Só em grupo!');
        const code = await sock.groupInviteCode(jid);
        return reply('Link: https://chat.whatsapp.com/'+code);
      }
      if(cmd === 'tagall'){
        if(!isGroup) return reply('Só em grupo!');
        const meta = await sock.groupMetadata(jid);
        const mentions = meta.participants.map(p=>p.id);
        return sock.sendMessage(jid,{text:'📢 TAGALL:\n'+mentions.map(x=>'@'+x.split('@')[0]).join(' '), mentions});
      }
      if(cmd === 'antilink'){
        if(query==='on'){ antiLinkGroups.add(jid); return reply('Antilink ON ✅'); }
        if(query==='off'){ antiLinkGroups.delete(jid); return reply('Antilink OFF ❌'); }
        return reply('Use .antilink on/off');
      }
      if(cmd === 'pinterest'){
        try{
          const r = await axios.get(`https://api.agatz.xyz/api/pinterest?message=${encodeURIComponent(query||'gato')}`);
          const url = r.data?.data?.[0]?.url || r.data?.result?.[0];
          if(url) return sock.sendMessage(jid,{image:{url}, caption:'📌 Pinterest: '+query});
          return reply('Não achei!');
        }catch{ return reply('Erro no pinterest!'); }
      }
      // FIG CORRIGIDO COM FFMPEG
      if(cmd === 'fig' || cmd === 's' || cmd === 'sticker'){
        try{
          await reply('⏳ Fazendo figurinha...');
          let mediaMsg = null;
          if(msg.imageMessage) mediaMsg = msg.imageMessage;
          else if(msg.videoMessage) mediaMsg = msg.videoMessage;
          else if(isQuotedImage) mediaMsg = isQuotedImage;
          else if(isQuotedVideo) mediaMsg = isQuotedVideo;
          if(!mediaMsg) return reply('Marca uma foto ou manda .fig com foto!');
          const stream = await downloadContentFromMessage(mediaMsg, mediaMsg.mimetype?.includes('video')?'video':'image');
          let buf = Buffer.from([]);
          for await(const chunk of stream) buf = Buffer.concat([buf, chunk]);
          fs.writeFileSync('temp.jpg', buf);
          await new Promise((res,rej)=>{ exec('ffmpeg -y -i temp.jpg -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512" temp.webp', (e)=> e?rej(e):res()); });
          await sock.sendMessage(jid,{sticker: fs.readFileSync('temp.webp')},{quoted:m});
        }catch(e){ console.log('ERRO FIG', e.message); return reply('Erro na figurinha! Tenta outra foto!'); }
        return;
      }
      // PLAY CORRIGIDO COM YT-DLP - SEM API MORTA
      if(cmd === 'play'){
        if(!query) return reply('Use .play nome da música');
        try{
          await reply('🎵 Baixando: '+query+' ... (pode demorar 20s)');
          await new Promise((res, rej)=>{
            exec(`yt-dlp -x --audio-format mp3 --no-playlist -o "musica.mp3" "ytsearch1:${query}"`, (e)=> e ? rej(e) : res());
          });
          await sock.sendMessage(jid,{audio: fs.readFileSync('musica.mp3'), mimetype:'audio/mpeg', fileName: query+'.mp3'},{quoted:m});
          try{ fs.unlinkSync('musica.mp3'); }catch{}
        }catch(e){ console.log('ERRO PLAY', e.message); return reply('Erro no play! Tenta outra música ou de novo!'); }
        return;
      }
    }catch(e){ console.log('ERRO GERAL', e.message); }
  });
}
connect();
