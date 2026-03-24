const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/doubts', require('./routes/doubts'));
app.use('/api/blogs', require('./routes/blogs'));
app.use('/api/resources', require('./routes/resources'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/clubs', require('./routes/clubs'));
app.use('/api/calendar', require('./routes/calendar'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/leaderboard', require('./routes/leaderboard'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/lectures', require('./routes/lectures'));

const PORT = process.env.PORT || 5000;

const socketManager = require('./utils/socket');
socketManager.init(io);

const { saveMessage } = require('./controllers/messageController');

io.on('connection', (socket) => {
  console.log('User connected');
  
  socket.on('join', (userId) => {
    socket.join(userId);
    console.log(`User joined room: ${userId}`);
  });

  socket.on('chat message', async (msg) => {
    if (msg.recipient) {
      await saveMessage(msg);

      const Notification = require('./models/Notification');
      const chatNotification = new Notification({
        user: msg.recipient,
        message: `New message from ${msg.senderName}: "${msg.text.substring(0, 30)}${msg.text.length > 30 ? '...' : ''}"`,
        date: new Date()
      });
      await chatNotification.save();

      io.to(msg.recipient).emit('notification', chatNotification);
      io.to(msg.recipient).emit('chat message', msg);
      io.to(msg.sender).emit('chat message', msg);
    } else {
      io.emit('chat message', msg);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

if (!process.env.MONGO_URI) {
  console.error('ERROR: MONGO_URI is not defined in .env file');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
.then(() => console.log('MongoDB connected'))
.catch(err => {
  console.error('MongoDB connection error:');
  console.error(err);
});