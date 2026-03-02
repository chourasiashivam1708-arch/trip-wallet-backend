const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// --- MONGODB CONNECTION ---
const MONGO_URI = 'mongodb+srv://Shivam_Chourasia:shivamDB2005@cluster0.k2vwomx.mongodb.net/?appName=Cluster0';

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected Successfully'))
  .catch(err => console.log('❌ MongoDB Connection Error:', err));

// --- MONGOOSE MODELS ---
const tripSchema = new mongoose.Schema({
  name: String,
  managerName: String,
  managerUPI: String,
  initialCash: { type: Number, default: 0 },
  initialBank: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});
const Trip = mongoose.model('Trip', tripSchema);

const memberSchema = new mongoose.Schema({
  tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip' },
  name: String,
  upi: String,
  isManager: { type: Boolean, default: false } 
});
const Member = mongoose.model('Member', memberSchema);

const expenseSchema = new mongoose.Schema({
  tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip' },
  title: String,
  amount: Number,
  category: { type: String, default: 'Misc' },
  mode: { type: String, enum: ['CASH', 'ONLINE'], default: 'ONLINE' },
  status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
  date: { type: Date, default: Date.now },
  paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }, 
  splitAmong: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }] 
});
const Expense = mongoose.model('Expense', expenseSchema);

const contributionSchema = new mongoose.Schema({
  tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip' },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
  amount: Number,
  mode: { type: String, enum: ['CASH', 'ONLINE'], default: 'ONLINE' },
  date: { type: Date, default: Date.now }
});
const Contribution = mongoose.model('Contribution', contributionSchema);

// --- REST API ROUTES ---

// TRIP ROUTES
app.get('/api/trips', async (req, res) => {
  try {
    const trips = await Trip.find().sort({ createdAt: -1 });
    res.json(trips);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trips', async (req, res) => {
  try {
    const { name, managerName, managerUPI, initialCash, initialBank } = req.body;
    const trip = new Trip({ name, managerName, managerUPI, initialCash, initialBank });
    await trip.save();
    
    const manager = new Member({ tripId: trip._id, name: managerName, upi: managerUPI, isManager: true });
    await manager.save();
    
    res.status(201).json({ trip, manager });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trips/:id', async (req, res) => {
  try {
    const trip = await Trip.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trips/:id', async (req, res) => {
  try {
    await Trip.findByIdAndDelete(req.params.id);
    await Member.deleteMany({ tripId: req.params.id });
    await Expense.deleteMany({ tripId: req.params.id });
    await Contribution.deleteMany({ tripId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// EXPENSE ROUTES
app.post('/api/expenses', async (req, res) => {
  try {
    const newExpense = new Expense(req.body);
    await newExpense.save();
    res.status(201).json(newExpense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/expenses/:id', async (req, res) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    res.json(expense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/expenses/:id', async (req, res) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(expense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
  
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// MEMBER ROUTES
app.post('/api/members', async (req, res) => {
  try {
    const member = new Member(req.body);
    await member.save();
    res.status(201).json(member);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/members/:id', async (req, res) => {
  try {
    const member = await Member.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(member);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/members/:id', async (req, res) => {
  try {
    await Member.findByIdAndDelete(req.params.id);
    res.json({ message: 'Member deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CONTRIBUTION ROUTES
app.post('/api/contributions', async (req, res) => {
  try {
    const { tripId, memberId, amount, mode } = req.body;
    let contribution = await Contribution.findOne({ tripId, memberId, mode });
    if (contribution) {
      contribution.amount += amount;
      contribution.date = Date.now();
      await contribution.save();
      return res.status(200).json(contribution);
    } else {
      contribution = new Contribution(req.body);
      await contribution.save();
      return res.status(201).json(contribution);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contributions/bulk', async (req, res) => {
  try {
    const { tripId, contributions } = req.body;
    const updated = [];
    for (let c of contributions) {
      let existing = await Contribution.findOne({ tripId, memberId: c.memberId, mode: c.mode });
      if (existing) {
        existing.amount += c.amount;
        existing.date = Date.now();
        await existing.save();
        updated.push(existing);
      } else {
        let newC = new Contribution({ tripId, memberId: c.memberId, amount: c.amount, mode: c.mode });
        await newC.save();
        updated.push(newC);
      }
    }
    res.status(200).json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/contributions/:id', async (req, res) => {
  try {
    const contribution = await Contribution.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(contribution);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/contributions/:id', async (req, res) => {
  try {
    await Contribution.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DASHBOARD ROUTE
app.get('/api/dashboard/:tripId', async (req, res) => {
  try {
    const tripId = req.params.tripId;
    const trip = await Trip.findById(tripId);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    const members = await Member.find({ tripId });
    const expenses = await Expense.find({ tripId }).sort({ date: 1 });
    const contributions = await Contribution.find({ tripId }).sort({ date: 1 });

    res.json({ trip, members, expenses, contributions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Trip Wallet Server running on port ${PORT}`));