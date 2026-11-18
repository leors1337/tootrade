const express = require('express');
const pool = require('../../db');

const router = express.Router();

// Route to get all sellers
router.get('/get/sellers', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT * FROM sellers WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching sellers:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to delete a seller
router.delete('/sellers/delete', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { sellerId } = req.body;

    const query = `
      DELETE FROM sellers WHERE id=$1 AND admin_id=$2
      RETURNING *;
    `;

    const values = [sellerId, owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No seller found' });
    }

    res.status(200).json({ message: 'Seller successfully deleted!' });
  } catch (error) {
    console.error("❌ Error changing status:", error);
    res.status(400).json({error: 'Internal server error'});
  }
});

router.get('/crm/sellers', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `
      SELECT sl.*, com.title, com.price, com.id AS company_id, com.status
      FROM sellers sl 
      LEFT JOIN companies com ON sl.admin_id=com.owner_id 
      AND sl.id=com.seller_id 
      WHERE sl.admin_id=$1 
      ORDER BY sl.id DESC;
    `;

    const result = await pool.query(query, [owner_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching clients:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to add a note
router.post('/sellers/note-add', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { noteBody, sellerId} = req.body;
    const query = `UPDATE sellers SET notes = COALESCE(notes, '[]'::jsonb) || $1::jsonb WHERE id=$2 AND admin_id=$3 RETURNING *;`;

    const values = [noteBody, sellerId, owner_id];
    const result = await pool.query(query, values);

    res.status(200).json({ message: 'Note added!'});
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get(`/get/sellers/:id`, async (req, res) => {
  try {
    const owner_id = req.user.id;
    const company_id = req.params.id;
    const query = `
      SELECT s.* FROM sellers s LEFT JOIN companies c ON c.seller_id = s.id WHERE c.owner_id=$1 AND c.id=$2;
    `;
    const values = [owner_id, company_id];
    const result = await pool.query(query, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put(`/update/sellers/:id`, async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { newSellerData } = req.body;
    const seller_id = req.params.id;
    const { name, surname, phone_number } = newSellerData;

    const query = `
      UPDATE sellers 
      SET name=$1, surname=$2, phone_number=$3
      WHERE admin_id=$4 AND id=$5
      RETURNING *;
    `;

    const values = [name, surname, phone_number, owner_id, seller_id];
    const result = await pool.query(query, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No sellers found' });
    }

    res.status(200).json({ message: 'Seller successfully updated!', id: result.rows[0].id });
  } catch (error) {
    console.error("❌ Error adding note:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
