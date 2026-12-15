const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const sharp = require('sharp');
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    const phone = (process.env.PHONE_NUMBER || '').replace(/\D/g, '');
    setTimeout(async () => {
      try { const code = await sock.requestPairingCode(phone); console.log('🔥 SEU CODIGO DE PAREAMENTO:', code); } catch (e) { console.log('Erro pareamento:', e.message); }
    }, 3000);
  }
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'close') {
      const r = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Fechou, reconectando...', r);
      if (r) startBot();
    } else if (connection === 'open') console.log('✅ BOT ONLINE NA NUVEM!');
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const jid = msg.key.remoteJid;
        let m = msg.message;
        // Desembrulha viewOnce, ephemeral, etc
        if (m.viewOnceMessage) m = m.viewOnceMessage.message;
        if (m.ephemeralMessage) m = m.ephemeralMessage.message;
        if (m.viewOnceMessageV2) m = m.viewOnceMessageV2.message;
        const imgMsg = m.imageMessage;
        const caption = imgMsg?.caption || m.conversation || m.extendedTextMessage?.text || '';
        console.log('Msg recebida:', caption, 'tem foto?', !!imgMsg);
        const cmd = caption.toLowerCase().trim();
        if (imgMsg && (cmd.includes('!figurinha') || cmd.includes('!sticker'))) {
          await sock.sendMessage(jid, { text: 'Fazendo sua figurinha... ⏳' });
          const stream = await downloadContentFromMessage(imgMsg, 'image');
          let buffer = Buffer.from([]);
          for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
          const webp = await sharp(buffer).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
          await sock.sendMessage(jid, { sticker: webp });
          console.log('✅ Figurinha enviada!');
        } else if (cmd === '!figurinha' || cmd === '!sticker') {
          await sock.sendMessage(jid, { text: 'Manda uma foto com a legenda !figurinha que eu transformo! 📸' });
        }
      } catch (e) { console.log('Erro msg:', e.message); }
    }
  });
}
startBot();
