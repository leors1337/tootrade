const express = require('express');
const pool = require('../../db');

const router = express.Router();

// Route to get all clients
router.get('/get/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const company_id = req.query.company_id;

    let query = `SELECT * FROM clients WHERE admin_id=$1`;
    const values = [owner_id];

    if (company_id) {
      if (!/^\d+$/.test(company_id)) {
        return res.status(400).json({ error: 'Invalid company' });
      }
      values.push(company_id);
      query += ` AND company_id=$2`;
    }

    query += ` ORDER BY id DESC;`;

    const result = await pool.query(query, values);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/crm/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT cl.*, com.title, com.price, com.status AS company_status FROM clients cl LEFT JOIN companies com ON cl.admin_id=com.owner_id AND cl.company_id=com.id WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: 'No clients found' });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to add a note
router.post('/clients/note-add', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { noteBody, clientId} = req.body;
    const query = `UPDATE clients SET notes = COALESCE(notes, '[]'::jsonb) || $1::jsonb WHERE id=$2 AND admin_id=$3 RETURNING *;`;

    const values = [noteBody, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Note added!', result });
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to change client status
router.put('/clients/status', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { statusSelect, clientId } = req.body;

    const query = `
      UPDATE clients
      SET status=$1
      WHERE id=$2 AND admin_id=$3
      RETURNING *;
    `;

    const values = [statusSelect, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Status successfully changed!', result });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(500).json({error: 'Internal server error'});
  }
});

// Route to delete a client
router.delete('/clients/delete', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { clientId } = req.body;

    const query = `
      DELETE FROM clients WHERE id=$1 AND admin_id=$2
      RETURNING *;
    `;

    const values = [clientId, owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No client found' });
    }

    res.status(200).json({ message: 'Request successfully deleted!' });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(500).json({error: 'Internal server error'});
  }
});

module.exports = router;
