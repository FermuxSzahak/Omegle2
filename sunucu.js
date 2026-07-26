const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);

// Socket.io için CORS ayarları (Tüm kaynaklara izin ver)
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Statik dosyaları (index.html, css, js vb.) sunmak için klasör tanımı
app.use(express.static(__dirname));

// Ana sayfaya (/) girildiğinde doğrudan index.html dosyasını gönder
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Bekleyen kullanıcı havuzu
let waitingUser = null;

// Socket.io Bağlantı Mantığı
io.on('connection', (socket) => {
    console.log('Yeni bir kullanıcı bağlandı:', socket.id);

    // Kullanıcı eşleşme aradığında
    socket.on('find_pair', () => {
        if (waitingUser && waitingUser.id !== socket.id) {
            // Bekleyen biri varsa ikisini eşleştir
            const partner = waitingUser;
            waitingUser = null;

            // İki tarafa da eşleştiklerini bildir ve birbirlerinin socket ID'lerini gönder
            socket.emit('paired', { partnerId: partner.id, initiator: true });
            partner.emit('paired', { partnerId: socket.id, initiator: false });

            // Kullanıcıların hangi eşleşmede olduğunu takip etmek için değişken ata
            socket.partnerId = partner.id;
            partner.partnerId = socket.id;

            console.log(`Eşleşti: ${socket.id} <--> ${partner.id}`);
        } else {
            // Bekleyen yoksa sıraya al
            waitingUser = socket;
            socket.emit('waiting');
            console.log(`Sıraya alındı: ${socket.id}`);
        }
    });

    // WebRTC Sinyalleşme (Görüntü/Ses aktarımı için Angebot/Antwort/Ice Candidate)
    socket.on('signal', (data) => {
        if (data.to) {
            io.to(data.to).emit('signal', {
                from: socket.id,
                signal: data.signal
            });
        }
    });

    // Sohbet mesajı iletme
    socket.on('chat_message', (data) => {
        if (socket.partnerId) {
            io.to(socket.partnerId).emit('chat_message', {
                message: data.message,
                from: socket.id
            });
        }
    });

    // Kullanıcı bağlantısı koptuğunda veya ayrıldığında
    socket.on('disconnect', () => {
        console.log('Kullanıcı ayrıldı:', socket.id);

        if (waitingUser && waitingUser.id === socket.id) {
            waitingUser = null;
        }

        if (socket.partnerId) {
            io.to(socket.partnerId).emit('partner_disconnected');
            // Karşı tarafın eşleşmesini sıfırla
            const partnerSocket = io.sockets.sockets.get(socket.partnerId);
            if (partnerSocket) {
                partnerSocket.partnerId = null;
            }
        }
    });
});

// Render'ın veya yerelin sunduğu PORT değerini dinle (Varsayılan: 3000)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Omegle2 Sunucusu ${PORT} portunda aktif!`);
});

