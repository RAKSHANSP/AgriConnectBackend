require('dotenv').config(); // ✅ LOAD ENV VARIABLES

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(cors());

// ================== UPLOADS ==================
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
app.use('/uploads', express.static(UPLOAD_DIR));

// ================== MONGODB ==================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Atlas connected'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// ================== SCHEMAS ==================
const UserSchema = new mongoose.Schema({
  name: { type: String, unique: true, required: true },
  role: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true }
});
const User = mongoose.model('User', UserSchema);

const ProductSchema = new mongoose.Schema({
  name: String,
  description: String,
  quantity: Number,
  price: Number,
  location: String,
  phone: String,
  imageUrl: String,
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  postedDate: { type: Date, default: Date.now }
});
ProductSchema.index({ name: 1, postedBy: 1 }, { unique: true });
const Product = mongoose.model('Product', ProductSchema);

const DealerSchema = new mongoose.Schema({
  name: String,
  mobile: String,
  location: String,
  address: String,
  productsOffered: [String],
  rating: { type: Number, default: 4.5 },
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  postedDate: { type: Date, default: Date.now }
});
DealerSchema.index({ name: 1, location: 1 }, { unique: true });
const Dealer = mongoose.model('Dealer', DealerSchema);

const MarketSchema = new mongoose.Schema({
  name: String,
  location: String,
  type: String,
  timings: String,
  contact: String,
  commodities: [String],
  rating: { type: Number, default: 4.0 },
  postedDate: { type: Date, default: Date.now }
});
MarketSchema.index({ name: 1, location: 1 }, { unique: true });
const Market = mongoose.model('Market', MarketSchema);

const PostSchema = new mongoose.Schema({
  text: String,
  imageUrl: String,
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  postedDate: { type: Date, default: Date.now },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Comment' }]
});
const Post = mongoose.model('Post', PostSchema);

const CommentSchema = new mongoose.Schema({
  text: String,
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
  commentedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  commentedDate: { type: Date, default: Date.now }
});
const Comment = mongoose.model('Comment', CommentSchema);

const GovtMessageSchema = new mongoose.Schema({
  text: String,
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  postedDate: { type: Date, default: Date.now }
});
const GovtMessage = mongoose.model('GovtMessage', GovtMessageSchema);

const IndividualMessageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  text: String,
  fileUrl: String,
  sentDate: { type: Date, default: Date.now }
});
const IndividualMessage = mongoose.model('IndividualMessage', IndividualMessageSchema);

const GroupMessageSchema = new mongoose.Schema({
  groupId: { type: String, default: 'global' },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  text: String,
  fileUrl: String,
  sentDate: { type: Date, default: Date.now }
});
const GroupMessage = mongoose.model('GroupMessage', GroupMessageSchema);

// ================== SECURITY ==================
const JWT_SECRET = process.env.JWT_SECRET;

// ================== MULTER ==================
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) =>
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(file.originalname))
});
const upload = multer({ storage });

// ================== MIDDLEWARE ==================
const authenticateToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
};

// ================== AUTH ==================
app.post('/signup', async (req, res) => {
  try {
    const hashed = await bcrypt.hash(req.body.password, 10);
    await new User({ ...req.body, password: hashed }).save();
    res.status(201).json({ message: 'User registered' });
  } catch {
    res.status(400).json({ message: 'User already exists' });
  }
});

app.post('/login', async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password, user.password)))
    return res.status(401).json({ message: 'Invalid credentials' });

  const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token, role: user.role });
});

// ================== BASIC TEST ==================
app.get('/', (_, res) => {
  res.send('✅ AgriConnect Backend Running');
});

// ================== SERVER ==================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
