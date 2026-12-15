const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    const phone = (process.env.PHONE_NUMBER || '').replace(/\D/g, '');
    console.log('Tentando parear com:', phone);
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(phone);
        console.log('🔥 SEU CODIGO DE PAREAMENTO:', code);
      } catch (e) { console.log('Erro pareamento:', e.message); }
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
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const texto = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    console.log('Msg:', texto);
    if (texto.toLowerCase().trim() === '!figurinha') {
      await sock.sendMessage(msg.key.remoteJid, { text: 'Manda foto com legenda !figurinha! 📸' });
    }
  });
}
startBot();
