
const jwt = require('jsonwebtoken');
const db = require('../config/database');

function setupChatHandlers(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      if (!process.env.JWT_SECRET) {
        return next(new Error('Authentication is not configured'));
      }

      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch (_error) {
      next(new Error('Invalid session'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = Number(socket.user.id);
    const room = `user:${userId}`;

    socket.join(room);

    try {
      await db.query(
        "UPDATE users SET status = 'online' WHERE id = $1",
        [userId]
      );
    } catch (error) {
      console.error(error);
    }

    io.emit('userStatus', { userId, status: 'online' });

    socket.on('sendMessage', async (payload, acknowledge) => {
      try {
        const receiverId = Number(payload && payload.receiverId);
        const content = String(payload && payload.content || '').trim();

        if (
          !Number.isInteger(receiverId) ||
          receiverId < 1 ||
          receiverId === userId ||
          !content ||
          content.length > 5000
        ) {
          throw new Error(
            'Enter a message (up to 5,000 characters) and choose a recipient.'
          );
        }

        const users = await db.query(
          'SELECT id FROM users WHERE id = $1 LIMIT 1',
          [receiverId]
        );

        if (!users.rows.length) {
          throw new Error('This member is no longer available.');
        }

        const result = await db.query(
          `INSERT INTO messages (sender_id, receiver_id, content)
           VALUES ($1, $2, $3)
           RETURNING id, sender_id, receiver_id, content, timestamp, is_read`,
          [userId, receiverId, content]
        );

        const message = result.rows[0];

        io.to(`user:${receiverId}`).emit('message', message);

        if (typeof acknowledge === 'function') {
          acknowledge({ ok: true, message });
        }

      } catch (error) {
        if (typeof acknowledge === 'function') {
          acknowledge({
            ok: false,
            error: error.message || 'Message could not be sent.'
          });
        }
      }
    });

    socket.on('typing', (data) => {
      const receiverId = Number(data && data.receiverId);

      if (Number.isInteger(receiverId) && receiverId > 0) {
        io.to(`user:${receiverId}`).emit('userTyping', {
          userId,
          isTyping: Boolean(data.isTyping)
        });
      }
    });

    socket.on('markAsRead', async (data) => {
      const senderId = Number(data && data.senderId);

      if (!Number.isInteger(senderId) || senderId < 1) return;

      try {
        await db.query(
          `UPDATE messages
           SET is_read = TRUE
           WHERE sender_id = $1 AND receiver_id = $2`,
          [senderId, userId]
        );

        io.to(`user:${senderId}`).emit('messagesRead', {
          readerId: userId
        });

      } catch (error) {
        console.error('Read status error:', error);
      }
    });

    socket.on('disconnect', async () => {
      const sockets = await io.in(room).fetchSockets();

      if (sockets.length === 0) {
        try {
          await db.query(
            "UPDATE users SET status = 'offline' WHERE id = $1",
            [userId]
          );
        } catch (error) {
          console.error(error);
        }

        io.emit('userStatus', { userId, status: 'offline' });
      }
    });
  });
}

module.exports = setupChatHandlers;
