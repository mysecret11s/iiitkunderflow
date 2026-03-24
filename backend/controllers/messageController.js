const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const User = require('../models/User');

exports.getMessages = async (req, res) => {
  try {
    const { partnerId } = req.params;
    const userId = req.user.id;

    const messages = await Message.find({
      $or: [
        { sender: userId, receiver: partnerId },
        { sender: partnerId, receiver: userId }
      ]
    }).sort({ date: 1 });

    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.saveMessage = async (msgData) => {
  try {
    const { sender, recipient, text } = msgData;
    const newMessage = new Message({
      sender,
      receiver: recipient,
      text
    });
    await newMessage.save();

    await Conversation.findOneAndUpdate(
      { participants: { $all: [sender, recipient] } },
      { 
        participants: [sender, recipient], 
        lastMessage: text, 
        updatedAt: Date.now() 
      },
      { upsert: true, new: true }
    );

    return newMessage;
  } catch (err) {
    console.error('Error save message:', err.message);
  }
};

exports.getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    const conversations = await Conversation.find({
      participants: userId
    }).sort({ updatedAt: -1 });

    const populatedConversations = await Promise.all(conversations.map(async (conv) => {
      const partnerId = conv.participants.find(id => id.toString() !== userId);
      const partner = await User.findById(partnerId).select('name username profilePicture');
      return {
        ...conv._doc,
        partner
      };
    }));

    res.json(populatedConversations);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
