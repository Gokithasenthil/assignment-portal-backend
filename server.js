// backend-alternative/server.js
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = 5454;

// Initialize Supabase
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

app.use(cors());
app.use(express.json());

// Middleware to verify user token
const authenticateUser = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization header' });
  }

  const token = authHeader.replace('Bearer ', '');
  
  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error) throw error;
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// GET /api/submissions - List submissions
app.get('/api/submissions', authenticateUser, async (req, res) => {
  try {
    const { mode = 'my' } = req.query;
    
    let query = supabase
      .from('submissions')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (mode === 'my') {
      query = query.eq('student_id', req.user.id);
    }

    const { data, error } = await query;
    
    if (error) throw error;

    res.json({ submissions: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/mark-graded - Mark submission as graded
app.post('/api/mark-graded', authenticateUser, async (req, res) => {
  try {
    const { submissionId } = req.body;

    if (!submissionId) {
      return res.status(400).json({ error: 'Submission ID is required' });
    }

    const { data, error } = await supabase
      .from('submissions')
      .update({
        is_graded: true,
        graded_at: new Date().toISOString(),
        graded_by: req.user.id
      })
      .eq('id', submissionId)
      .select()
      .single();

    if (error) throw error;

    res.json({ submission: data, message: 'Marked as graded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', port: PORT, timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
});