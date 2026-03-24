let io;

module.exports = {
  init: (ioInstance) => { io = ioInstance; },
  getIO: () => io,
};
