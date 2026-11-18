const express = require('express');
const pool = require('../../db');

const router = express.Router();

// Route to add a new company
router.post('/add/companies', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances, seller_id, new_seller } = req.body;

    let finalSellerId = seller_id;

    if (!finalSellerId && new_seller) {
      const insertSellerQuery = `
        INSERT INTO sellers (admin_id, name, surname, phone_number)
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `;
      const values = [owner_id, new_seller.name, new_seller.surname, new_seller.phone_number];
      const sellerResult = await client.query(insertSellerQuery, values);
      finalSellerId = sellerResult.rows[0].id;
    }

    // A company can be linked only to the broker's own seller
    const sellerCheck = await client.query('SELECT 1 FROM sellers WHERE id=$1 AND admin_id=$2', [finalSellerId, owner_id]);
    if (sellerCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Seller not found' });
    }

    const query = `
      INSERT INTO companies (owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances, seller_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *;
    `;

    const companyValues = [owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances, finalSellerId];
    const result = await client.query(query, companyValues);

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Company successfully added!',
      company: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error saving company:", error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Route to get all companies
router.get('/get/companies', async (req, res) => {
  try {
    // Query the database: select everything from the companies table
    // ORDER BY id DESC means "sort descending", so new ones are on top
    const owner_id = req.user.id;

    const isArchived = req.query.status === 'archived';
    const statusCondition = isArchived ? "comp.status != 'active'" : "comp.status = 'active'";

    const query = `
      SELECT comp.* FROM companies comp
      LEFT JOIN clients cl ON cl.company_id = comp.id
      WHERE comp.owner_id=$1 AND ${statusCondition}
      GROUP BY comp.id
      ORDER BY MAX(cl.created_at) DESC NULLS LAST, comp.id DESC;
    `;

    const values = [owner_id];
    const result = await pool.query(query, values);

    // Send array with companies to frontend
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching companies:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to delete a company by its ID
router.delete('/delete/companies/:id', async (req, res) => {
  try {
    const owner_id = req.user.id;
    // Extract the ID from the URL path
    const companyId = req.params.id;

    // SQL query: delete row from companies table where id equals our value
    const query = 'DELETE FROM companies WHERE id = $1 AND owner_id=$2 RETURNING *;';
    const result = await pool.query(query, [companyId, owner_id]);

    // If the database didn't delete anything (ID doesn't exist), return error
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // If everything is successful, send response to frontend
    res.status(200).json({ message: 'Company successfully deleted' });

  } catch (error) {
    console.error("❌ Error deleting company:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Filtering
router.post('/companies/search/', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { is_archived, status, seller, finances, license, realactivity, priceMax, priceMin, region } = req.body;

    let query = `
      SELECT c.*
      FROM companies c
      LEFT JOIN sellers s ON c.seller_id = s.id
      WHERE c.owner_id = $1
    `;

    const values = [owner_id];
    const conditions = [];

    if (is_archived) {
      conditions.push(`c.status != 'active'`);
    } else {
      conditions.push(`c.status = 'active'`);
    }

    if (status && status === 'sold') {
      conditions.push(`c.status = 'sold'`);
    } else if (status && status === 'unsold') {
      conditions.push(`c.status = 'unsold'`);
    }

    if (seller && seller !== "all") {
      values.push(seller);
      conditions.push(`s.id = $${values.length}`);
    }

    if (priceMin) {
      values.push(priceMin);
      conditions.push(`c.price >= $${values.length}`);
    }

    if (priceMax) {
      values.push(priceMax);
      conditions.push(`c.price <= $${values.length}`);
    }

    if (finances) {
      if (finances.sgdMin) {
        values.push(finances.sgdMin);
        conditions.push(`((c.finances->>'sgd')::numeric >= $${values.length} OR (c.finances->>'sgd') IS NULL)`);
      }
      if (finances.sgdMax) {
        values.push(finances.sgdMax);
        conditions.push(`((c.finances->>'sgd')::numeric <= $${values.length} OR (c.finances->>'sgd') IS NULL)`);
      }
      if (finances.punMin) {
        values.push(finances.punMin);
        conditions.push(`((c.finances->>'pun')::numeric >= $${values.length} OR (c.finances->>'pun') IS NULL)`);
      }
      if (finances.punMax) {
        values.push(finances.punMax);
        conditions.push(`((c.finances->>'pun')::numeric <= $${values.length} OR (c.finances->>'pun') IS NULL)`);
      }
      if (finances.osMin) {
        values.push(finances.osMin);
        conditions.push(`((c.finances->>'os')::numeric >= $${values.length} OR (c.finances->>'os') IS NULL)`);
      }
      if (finances.osMax) {
        values.push(finances.osMax);
        conditions.push(`((c.finances->>'os')::numeric <= $${values.length} OR (c.finances->>'os') IS NULL)`);
      }
      if (finances.fotMin) {
        values.push(finances.fotMin);
        conditions.push(`((c.finances->>'fot')::numeric >= $${values.length} OR (c.finances->>'fot') IS NULL)`);
      }
      if (finances.fotMax) {
        values.push(finances.fotMax);
        conditions.push(`((c.finances->>'fot')::numeric <= $${values.length} OR (c.finances->>'fot') IS NULL)`);
      }
    }

    if (region !== 'all') {
      values.push(region);
      conditions.push(`c.region = $${values.length}`);
    }

    if (license === 'yes') {
      conditions.push(`c.licenses IS NOT NULL`);
    } else if (license === 'no') {
      conditions.push(`c.licenses IS NULL`);
    }

    if (realactivity && realactivity.length > 0) {
      values.push(realactivity);
      conditions.push(`c.realactivity = ANY($${values.length})`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ') + `;`;
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(200).json({
        message: 'No companies found',
        companies: []
      });
    }

    res.status(200).json({
      message: 'Filter successfully applied!',
      companies: result.rows
    });
  } catch (error) {
    console.error("❌ Error during filtering:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Find company on card click
router.get('/get/companies/:id', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const companyId = req.params.id;

    const query = 'SELECT * FROM companies WHERE id = $1 AND owner_id=$2';
    const result = await pool.query(query, [companyId, owner_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // If everything is successful, send response to frontend
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error during modification:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  }
});

// Modify data
router.put('/update/companies/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;

    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances, seller_id, new_seller } = req.body;

    let finalSellerId = seller_id;

    if (!finalSellerId && new_seller) {
      const insertSellerQuery = `
        INSERT INTO sellers (admin_id, name, surname, phone_number)
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `;
      const sellerValues = [owner_id, new_seller.name, new_seller.surname, new_seller.phone_number];
      const sellerResult = await client.query(insertSellerQuery, sellerValues);

      finalSellerId = sellerResult.rows[0].id;
    }

    // A company can be linked only to the broker's own seller
    const sellerCheck = await client.query('SELECT 1 FROM sellers WHERE id=$1 AND admin_id=$2', [finalSellerId, owner_id]);
    if (sellerCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Seller not found' });
    }

    const updateCompanyQuery = `
      UPDATE companies
      SET title=$1, oked=$2, region=$3, realactivity=$4, activity=$5, licenses=$6, price=$7, taxes=$8, finances=$9, seller_id=$10
      WHERE id=$11 AND owner_id=$12
      RETURNING *;
    `;
    const companyValues = [title, oked, region, realactivity, activity, licenses, price, taxes, finances, finalSellerId, companyId, owner_id];
    const result = await client.query(updateCompanyQuery, companyValues);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found' });
    }

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Data has been modified',
      company: result.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during modification:", error);
    res.status(500).json({ error: 'Internal server error during search' });
  } finally {
    client.release();
  }
});

router.put('/companies/archive/:id', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;
    const { status, final_price, archive_reason } = req.body;
    let client_id = null;

    if (status !== 'sold' && status !== 'unsold') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid status' });
    }

    // A sold company is linked only to a request made for it to this broker
    if (status === 'sold' && req.body.client_id) {
      client_id = Number(req.body.client_id);
      const clientCheck = Number.isInteger(client_id) && /^\d+$/.test(companyId)
          ? await client.query(
              'SELECT 1 FROM clients WHERE id=$1 AND admin_id=$2 AND company_id=$3',
              [client_id, owner_id, companyId]
          )
          : { rows: [] };
      if (clientCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Client not found' });
      }
    }

    const companyQuery = `
        UPDATE companies 
        SET status=$1, client_id=$2, final_price=$3, archive_reason=$4, archived_at=CURRENT_TIMESTAMP
        WHERE owner_id=$5 AND id=$6
        RETURNING *;
    `;
    const companyValues = [status, client_id, final_price, archive_reason, owner_id, companyId];
    const companyResult = await client.query(companyQuery, companyValues);

    if (companyResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found' });
    }

    if (status === "sold") {
      if (client_id) {
        await client.query(
            `UPDATE clients SET status='success' WHERE admin_id=$1 AND id=$2`,
            [owner_id, client_id]
        );
        await client.query(
            `UPDATE clients SET status='denial' WHERE admin_id=$1 AND company_id=$2 AND id != $3`,
            [owner_id, companyId, client_id]
        );
      }
    } else {
      await client.query(
          `UPDATE clients SET status='denial' WHERE admin_id=$1 AND company_id=$2`,
          [owner_id, companyId]
      );
    }

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Company successfully archived and statuses updated!',
      company: companyResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during archivation:", error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Unarchive route
router.put('/companies/unarchive/:id', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const owner_id = req.user.id;
    const companyId = req.params.id;

    const unarchiveCompanyQuery = `
      UPDATE companies 
      SET 
        status = 'active', 
        client_id = NULL, 
        final_price = NULL, 
        archive_reason = NULL, 
        archived_at = NULL 
      WHERE owner_id = $1 AND id = $2
      RETURNING *;
    `;
    const companyResult = await client.query(unarchiveCompanyQuery, [owner_id, companyId]);

    if (companyResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found' });
    }

    await client.query(
        `UPDATE clients SET status = 'work' WHERE admin_id = $1 AND company_id = $2`,
        [owner_id, companyId]
    );

    await client.query('COMMIT');

    res.status(200).json({
      message: 'Company successfully returned to catalog, statuses reset to work!',
      company: companyResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error during unarchivation:", error);
    res.status(500).json({ error: 'Internal server error during unarchivation' });
  } finally {
    client.release();
  }
});

module.exports = router;
