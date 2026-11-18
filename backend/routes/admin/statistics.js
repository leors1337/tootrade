const express = require('express');
const pool = require('../../db');

const router = express.Router();

// --- STATISTICS ---
router.get('/statistics/get-admins', async (req, res) => {
  try {
    const query = `SELECT id, name, surname FROM admins WHERE role = 'broker'`;

    const result = await pool.query(query);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sales volume
router.get('/statistics/sales-volume', async (req, res) => {
  try {
    const { period, region, realactivity, broker } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
          TO_CHAR(DATE_TRUNC('month', archived_at), 'YYYY-MM') AS month_label,
          SUM(final_price) AS total_volume
      FROM companies
      WHERE
        status = 'sold' 
        AND archived_at IS NOT NULL
    `;

    //FILTERS
    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity)
          ? realactivity
          : realactivity.split(',');

      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    // GROUP AND SORT
    query += `
      GROUP BY DATE_TRUNC('month', archived_at)
      ORDER BY DATE_TRUNC('month', archived_at) ASC;
    `;

    const result = await pool.query(query, values);

    const labels = [];
    const volumes = [];

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    result.rows.forEach(row => {
      const [year, month] = row.month_label.split('-');

      const formattedLabel = `${monthNames[parseInt(month) - 1]} ${year}`;

      labels.push(formattedLabel);

      volumes.push(parseFloat(row.total_volume) || 0);
    });

    res.status(200).json({ labels, volumes });

  } catch (error) {
    console.error("❌ Error fetching sales volume analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: WIN / LOSS RATIO ---
router.get('/statistics/win-loss', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        COUNT(CASE WHEN status = 'sold' THEN 1 END) AS sold_count,
        COUNT(CASE WHEN status = 'unsold' THEN 1 END) AS unsold_count
      FROM companies
      WHERE status IN ('sold', 'unsold')
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    const result = await pool.query(query, values);

    const sold = parseInt(result.rows[0].sold_count) || 0;
    const unsold = parseInt(result.rows[0].unsold_count) || 0;

    res.status(200).json({ sold, unsold });

  } catch (error) {
    console.error("❌ Error fetching win/loss analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: LEADERBOARD ---
router.get('/statistics/leaderboard', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        a.name,
        a.surname,
        SUM(c.final_price) AS total_volume
      FROM companies c
      JOIN admins a ON c.owner_id = a.id
      WHERE c.status = 'sold'
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`c.region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`c.owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`c.realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM c.archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM c.archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    query += `
      GROUP BY a.id, a.name, a.surname
      ORDER BY total_volume DESC
    `;

    const result = await pool.query(query, values);

    const labels = [];
    const volumes = [];

    result.rows.forEach(row => {
      labels.push(`${row.name} ${row.surname}`);
      volumes.push(parseFloat(row.total_volume) || 0);
    });

    res.status(200).json({ labels, volumes });

  } catch (error) {
    console.error("❌ Error fetching leaderboard analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: REGION vs. ACTIVITY ---
router.get('/statistics/regions', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const values = [];
    const conditions = [];

    let query = `
      SELECT 
        region,
        realactivity,
        SUM(final_price) AS total_volume
      FROM companies
      WHERE status = 'sold'
    `;

    if (region && region !== 'all') {
      values.push(region);
      conditions.push(`region = $${values.length}`);
    }

    if (broker && broker !== 'all') {
      values.push(broker);
      conditions.push(`owner_id = $${values.length}`);
    }

    if (realactivity && realactivity.length > 0) {
      const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
      values.push(activitiesArray);
      conditions.push(`realactivity = ANY($${values.length})`);
    }

    if (period === 'this_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    } else if (period === 'last_year') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1`);
    } else if (period === 'q1') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 1`);
    } else if (period === 'q2') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 2`);
    } else if (period === 'q3') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 3`);
    } else if (period === 'q4') {
      conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(QUARTER FROM archived_at) = 4`);
    }

    if (conditions.length > 0) {
      query += ` AND ` + conditions.join(' AND ');
    }

    query += `
      GROUP BY region, realactivity
      ORDER BY total_volume DESC
    `;

    const result = await pool.query(query, values);

    // FORMATTING
    const regionNames = {
      almaty: "Алматы", astana: "Астана", shymkent: "Шымкент", abai_region: "Абайская область",
      akmola_region: "Акмолинская область", aktobe_region: "Актюбинская область", almaty_region: "Алматинская область",
      atyrau_region: "Атырауская область", east_kazakhstan_region: "Восточно-Казахстанская область",
      zhambyl_region: "Жамбылская область", zhetysu_region: "Область Жетісу", west_kazakhstan_region: "Западно-Казахстанская область",
      karaganda_region: "Карагандинская область", kostanay_region: "Костанайская область", kyzylorda_region: "Кызылординская область",
      mangystau_region: "Мангистауская область", pavlodar_region: "Павлодарская область", north_kazakhstan_region: "Северо-Казахстанская область",
      turkistan_region: "Туркестанская область", ulytau_region: "Область Ұлытау"
    };

    const activityNames = {
      trade: "Торговля", services_and_business: "Услуги и бизнес", production: "Производство",
      professional_activity: "Профессиональная деятельность", construction: "Строительство",
      agriculture: "Сельское хозяйство", project_activity: "Проектная деятельность"
    };

    const colorPalette = ['#fdd835', '#4ab73a', '#2f3e45', '#e74c3c', '#407991', '#cfd8dc', '#fbc02d'];

    const uniqueRegionsRaw = [...new Set(result.rows.map(r => r.region))];
    const uniqueActivitiesRaw = [...new Set(result.rows.map(r => r.realactivity))];

    const labels = uniqueRegionsRaw.map(r => regionNames[r] || r);

    const datasets = uniqueActivitiesRaw.map((activityRaw, index) => {
      const data = uniqueRegionsRaw.map(regionRaw => {
        const row = result.rows.find(r => r.region === regionRaw && r.realactivity === activityRaw);
        return row ? parseFloat(row.total_volume) : 0;
      });

      return {
        label: activityNames[activityRaw] || activityRaw,
        data: data,
        backgroundColor: colorPalette[index % colorPalette.length],
        borderRadius: 4
      };
    });

    res.status(200).json({ labels, datasets });

  } catch (error) {
    console.error("❌ Error fetching region analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATISTICS: KPI ---
router.get('/statistics/kpi', async (req, res) => {
  try {
    const { period, region, broker, realactivity } = req.query;

    const fetchMetricsForPeriod = async (isPrevious = false) => {
      const values = [];
      const conditions = [];
      let yearOffset = isPrevious ? 1 : 0; // Сдвиг года

      let query = `
        SELECT 
          SUM(CASE WHEN status = 'sold' THEN final_price ELSE 0 END) AS total_volume,
          AVG(CASE WHEN status = 'sold' THEN EXTRACT(EPOCH FROM (archived_at - created_at))/86400 ELSE NULL END) AS avg_time_to_sell,
          COUNT(CASE WHEN status = 'sold' THEN 1 END) AS sold_count,
          COUNT(CASE WHEN status = 'unsold' THEN 1 END) AS unsold_count
        FROM companies
        WHERE status IN ('sold', 'unsold')
      `;

      if (region && region !== 'all') {
        values.push(region);
        conditions.push(`region = $${values.length}`);
      }
      if (broker && broker !== 'all') {
        values.push(broker);
        conditions.push(`owner_id = $${values.length}`);
      }
      if (realactivity && realactivity.length > 0) {
        const activitiesArray = Array.isArray(realactivity) ? realactivity : realactivity.split(',');
        values.push(activitiesArray);
        conditions.push(`realactivity = ANY($${values.length})`);
      }

      if (period === 'this_year') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset}`);
      } else if (period === 'last_year') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - 1 - ${yearOffset}`);
      } else if (period === 'q1') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 1`);
      } else if (period === 'q2') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 2`);
      } else if (period === 'q3') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 3`);
      } else if (period === 'q4') {
        conditions.push(`EXTRACT(YEAR FROM archived_at) = EXTRACT(YEAR FROM CURRENT_DATE) - ${yearOffset} AND EXTRACT(QUARTER FROM archived_at) = 4`);
      }

      if (conditions.length > 0) {
        query += ` AND ` + conditions.join(' AND ');
      }

      const result = await pool.query(query, values);
      const row = result.rows[0];

      const volume = parseFloat(row.total_volume) || 0;
      const time = Math.round(parseFloat(row.avg_time_to_sell)) || 0;
      const sold = parseInt(row.sold_count) || 0;
      const unsold = parseInt(row.unsold_count) || 0;
      const winRate = (sold + unsold) > 0 ? Math.round((sold / (sold + unsold)) * 100) : 0;

      return { volume, time, winRate };
    };

    const [current, previous] = await Promise.all([
      fetchMetricsForPeriod(false),
      fetchMetricsForPeriod(true)
    ]);

    let trends = null;

    if (period && period !== 'all') {
      trends = {
        volume: previous.volume > 0
            ? Math.round(((current.volume - previous.volume) / previous.volume) * 100)
            : (current.volume > 0 ? 100 : 0),

        time: current.time - previous.time,

        winRate: current.winRate - previous.winRate
      };
    }

    res.status(200).json({
      totalVolume: current.volume,
      timeToSell: current.time,
      winRate: current.winRate,
      trends: trends
    });

  } catch (error) {
    console.error("❌ Error fetching KPI analytics:", error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
