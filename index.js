const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const { exec } = require('child_process');
const fs = require('fs');

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    const sock = makeWASocket({ auth: state });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (u) => {
        if (u.connection === 'open') console.log('CONECTADO!');
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;
        const texto = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || '';
        const jid = msg.key.remoteJid;

        if (texto === '!ping') await sock.sendMessage(jid, { text: 'Pong! Bot funcionando!' });
        if (texto === '!menu') await sock.sendMessage(jid, { text: '🤖 MENU\n\n!ping - Testar\n!sticker - Manda foto com legenda !sticker OU responde uma foto com !sticker' });

        if (texto.toLowerCase() === '!sticker') {
            try {
                await sock.sendMessage(jid, { text: 'Fazendo sua figurinha...' });

                let msgParaBaixar = msg;
                let ehResposta = false;

                // Se for resposta a uma foto
                const quoted = msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
                const stanzaId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
                const participant = msg.message.extendedTextMessage?.contextInfo?.participant;

                if (quoted && stanzaId) {
                    ehResposta = true;
                    msgParaBaixar = {
                        key: { remoteJid: jid, id: stanzaId, fromMe: false, participant: participant },
                        message: { imageMessage: quoted }
                    };
                }

                if (!msg.message.imageMessage && !ehResposta) {
                    await sock.sendMessage(jid, { text: 'Manda uma foto com a legenda !sticker ou responde uma foto com !sticker!' });
                    return;
                }

                const buffer = await downloadMediaMessage(msgParaBaixar, 'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
                fs.writeFileSync('temp.jpg', buffer);
                exec('ffmpeg -y -i temp.jpg -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512" -c:v libwebp temp.webp', async (err) => {
                    if (err) { await sock.sendMessage(jid, { text: 'Erro ffmpeg: ' + err.message }); return; }
                    const webp = fs.readFileSync('temp.webp');
                    await sock.sendMessage(jid, { sticker: webp, mimetype: 'image/webp' });
                });
            } catch (e) {
                await sock.sendMessage(jid, { text: 'Deu erro: ' + e.message });
            }
        }
    });
}
start();
