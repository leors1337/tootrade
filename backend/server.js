const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const express = require('express');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const jwt_token = process.env.JWT_SECRET;

const app = express();

app.use(cors({
  origin: 'http://127.0.0.1:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use(express.static('/Users/aisultan/WebstormProjects/tootrade/frontend'));

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

pool.connect()
  .then(() => console.log("✅ Connection success"))
  .catch(err => console.log("❌ Error:", err.stack));

//Ограниче по кол-ву запросов, для защиты от перебора паролей
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут в миллисекундах
  max: 10, // 10 попыток
  message: { message: "Слишком много попыток входа. Пожалуйста, попробуйте позже." }
});

//Проверка токена
const authenticateToken = (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ message: 'Connection is prohibited' });
  }
  
  try {
    const token_verify = jwt.verify(token, jwt_token);

    req.user = token_verify;

    next();
  } catch (error) {
    //Если токен поддельный, или просрочен
    return res.status(403).json({ message: 'Недействительный токен' });
  }
};

//Маршруты клиента
//Отправка всех компаний
app.get('/api/client/companies', async(req, res) => {
  try {
    const query = 'SELECT companies.*, admins.id AS admin_id, admins.name, admins.phone_number FROM companies JOIN admins ON admins.id=companies.owner_id;';

    const result = await pool.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Ошибка:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' });
  }
});

//Фильтрация для клиента
app.post('/api/client/companies/search/', async (req, res) => {
  try {
    const { finances, license, realactivity, priceMax, priceMin, region, taxMax, taxMin } = req.body;
    let query = 'SELECT companies.*, admins.id AS admin_id, admins.name, admins.phone_number FROM companies JOIN admins ON admins.id=companies.owner_id WHERE 1=1';
    const values = [];

    if (priceMin) {
      values.push(priceMin)
      query += ` AND price >= $${values.length}`;
    }

    if (priceMax) {
      values.push(priceMax)
      query += ` AND price <= $${values.length}`;
    }

    if (finances && finances.sgdMin) {
      values.push(finances.sgdMin);
      query += ` AND ((finances->>'sgd')::numeric >= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.sgdMax) {
      values.push(finances.sgdMax);
      query += ` AND ((finances->>'sgd')::numeric <= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.punMax) {
      values.push(finances.punMax);
      query += ` AND ((finances->>'pun')::numeric <= $${values.length} OR (finances->>'pun') IS NULL)`;
    }

    if (finances && finances.punMin) {
      values.push(finances.punMin);
      query += ` AND ((finances->>'pun')::numeric >= $${values.length} OR (finances->>'pun') IS NULL)`;
    }

    if (finances && finances.osMax) {
      values.push(finances.osMax);
      query += ` AND ((finances->>'os')::numeric <= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.osMin) {
      values.push(finances.osMin);
      query += ` AND ((finances->>'os')::numeric >= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.fotMax) {
      values.push(finances.fotMax);
      query += ` AND ((finances->>'fot')::numeric <= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (finances && finances.fotMin) {
      values.push(finances.fotMin);
      query += ` AND ((finances->>'fot')::numeric >= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (region) {
      values.push(region);
      query += ` AND region = $${values.length}`;
    }

    if (license === 'yes') {
      query += ` AND licenses is not NULL `
    }

    if (license === 'no') {
      query += ` AND licenses is NULL `
    }

    if (realactivity && realactivity.length > 0) {
      values.push(realactivity);
      query += ` AND realactivity = ANY($${values.length})`;
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(201).json({ message: 'Компании не найдены' });
    }

    res.status(200).json({
      message: 'Фильтр успешно применен!',
      companies: result.rows
    });
  } catch (error) {
    console.error("❌ Ошибка при фильтрации:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' });
  }
});

app.post('/api/client/request', async (req, res) => {
  try {
    const { name, phone_number, company_id, admin_id} = req.body;

    const query = `
      INSERT INTO clients (name, phone_number, company_id, admin_id)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const values = [name, phone_number, company_id, admin_id];
    const result = await pool.query(query, values);

    res.status(201).json({
      message: 'Заявка успешно отправлена!',
      company: result.rows[0]
    });
  } catch (error) {
    console.error("❌ Ошибка при отправке заявки:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

//Авторизация и выдача токена
app.post('/api/admins', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    const query = `
    SELECT * FROM admins 
    WHERE email=$1
    `;

    const values = [email];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Данные неверны' });
    }

    const isMatch = await bcrypt.compare(password, result.rows[0].password_hash);
    if (isMatch === true) {
      //Выдаем токен
      const token = jwt.sign(
        { 
	  email: result.rows[0].email,
          id: result.rows[0].id
	},
	jwt_token,
        { expiresIn: '2h' }
      );
     
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 2*60*60*1000
      });

      res.status(200).json({
        message: 'Успешно авторизован: ',
        name: result.rows[0].name
      });
    } else {
      res.status(401).json({
        message: 'Данные неверны'
      });
    }
  } catch (error) {
    console.error("❌ Ошибка при авторизации:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' });
  }
});

//Используем глобально проверку токена
app.use('/api', authenticateToken);

//Маршруты админов
// Маршрут для добавления новой компании
app.post('/api/companies', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances } = req.body;

    // SQL-запрос с косыми кавычками
    const query = `
      INSERT INTO companies (owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;
    `;
    
    const values = [owner_id, title, region, oked, realactivity, activity, licenses, price, taxes, finances];
    const result = await pool.query(query, values);

    res.status(201).json({ 
      message: 'Компания успешно добавлена!', 
      company: result.rows[0]
    });

  } catch (error) {
    console.error("❌ Ошибка при сохранении:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// Маршрут для получения всех компаний
app.get('/api/companies', async (req, res) => {
  try {
    // Делаем запрос к базе: выбрать всё из таблицы companies 
    // ORDER BY id DESC означает "сортировать по убыванию", чтобы новые были сверху
    const owner_id = req.user.id;
    const query = `
        SELECT comp.* FROM companies comp 
        LEFT JOIN clients cl ON cl.company_id = comp.id 
        WHERE comp.owner_id=$1
        GROUP BY comp.id
        ORDER BY MAX(cl.created_at) DESC NULLS LAST, comp.id DESC;
    `;
    
    const values = [owner_id];
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) { 
      return res.status(204).json({ message: 'Компании не найдены' });
    }
    // Отправляем массив с компаниями на фронтенд
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Ошибка при получении компаний:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// Маршрут для получения всех клиентов
app.get('/api/admin/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT * FROM clients WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Ошибка при получении клиентов:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

app.get('/api/admin/crm/clients', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const query = `SELECT cl.*, com.title, com.price FROM clients cl LEFT JOIN companies com ON cl.admin_id=com.owner_id AND cl.company_id=com.id WHERE admin_id=$1 ORDER BY id DESC;`;

    const values = [owner_id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(204).json({ message: 'Клиенты не найдены' });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Ошибка при получении клиентов:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

//Маршрут для добавления заметки
app.post('/api/admin/clients/note-add', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { noteBody, clientId} = req.body;
    const query = `UPDATE clients SET notes = COALESCE(notes, '[]'::jsonb) || $1::jsonb WHERE id=$2 AND admin_id=$3`;

    const values = [noteBody, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Заметка добавлена!'});
  } catch (error) {
    console.error("❌ Ошибка при добавлении заметки:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

//Маршрут для изменения статуса клиента
app.put('/api/admin/clients/status', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { statusSelect, clientId } = req.body;

    const query = `
        UPDATE clients 
        SET status=$1
        WHERE id=$2 AND admin_id=$3;
    `;

    const values = [statusSelect, clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Статус успешно изменен!' });
  } catch (error) {
    console.error("❌ Ошибка при изменении статуса:", error);
    res.status(500).json({error: 'Внутренняя ошибка сервера'});
  }
});

//Маршрут для удаления клиента
app.delete('/api/admin/clients/delete', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { clientId } = req.body;

    const query = `
        DELETE FROM clients WHERE id=$1 AND admin_id=$2; 
    `;

    const values = [clientId, owner_id];
    const result = await pool.query(query, values);
    res.status(200).json({ message: 'Заявка успешно удалена!' });
  } catch (error) {
    console.error("❌ Ошибка при изменении статуса:", error);
    res.status(500).json({error: 'Внутренняя ошибка сервера'});
  }
});

// Маршрут для удаления компании по её ID
app.delete('/api/companies/:id', async (req, res) => {
  try {
    // Достаем тот самый ID из адреса ссылки
    const companyId = req.params.id; 

    // SQL-запрос: удали из таблицы companies строку, где id равен нашему значению
    const query = 'DELETE FROM companies WHERE id = $1 RETURNING *;';
    const result = await pool.query(query, [companyId]);

    // Если база данных ничего не удалила (такого ID нет), сообщаем об ошибке
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Компания не найдена' });
    }

    // Если всё прошло успешно, отправляем ответ фронтенду
    res.status(200).json({ message: 'Компания успешно удалена' });

  } catch (error) {
    console.error("❌ Ошибка при удалении:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

//Загрузка профиля
app.get('/api/admins/', async (req, res) => {
  try {
    const owner_id = req.user.id;

    const query = 'SELECT name, surname FROM admins WHERE id = $1;';
    
    const values = [owner_id]
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка при загрузке профиля:", error);
    res.status(500).json({ error: 'Внутрення ошибка сервера' });
  }
});

//Фильтрация
app.post('/api/companies/search/', async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { finances, license, realactivity, priceMax, priceMin, region, taxMax, taxMin } = req.body;
    let query = 'SELECT * FROM companies WHERE owner_id=$1';
    const values = [owner_id];
    
    if (priceMin) {
      values.push(priceMin)
      query += ` AND price >= $${values.length}`;
    } 

    if (priceMax) {
      values.push(priceMax)
      query += ` AND price <= $${values.length}`;
    }
    
    if (finances && finances.sgdMin) {
      values.push(finances.sgdMin);
      query += ` AND ((finances->>'sgd')::numeric >= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.sgdMax) {
      values.push(finances.sgdMax);
      query += ` AND ((finances->>'sgd')::numeric <= $${values.length} OR (finances->>'sgd') IS NULL)`;
    }

    if (finances && finances.punMax) {
      values.push(finances.punMax);
      query += ` AND ((finances->>'pun')::numeric <= $${values.length} OR (finances->>'pun') IS NULL)`;
    }
 
    if (finances && finances.punMin) {
      values.push(finances.punMin);
      query += ` AND ((finances->>'pun')::numeric >= $${values.length} OR (finances->>'pun') IS NULL)`;
    }

    if (finances && finances.osMax) {
      values.push(finances.osMax);
      query += ` AND ((finances->>'os')::numeric <= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.osMin) {
      values.push(finances.osMin);
      query += ` AND ((finances->>'os')::numeric >= $${values.length} OR (finances->>'os') IS NULL)`;
    }

    if (finances && finances.fotMax) {
      values.push(finances.fotMax);
      query += ` AND ((finances->>'fot')::numeric <= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (finances && finances.fotMin) {
      values.push(finances.fotMin);
      query += ` AND ((finances->>'fot')::numeric >= $${values.length} OR (finances->>'fot') IS NULL)`;
    }

    if (region) {
      values.push(region);
      query += ` AND region = $${values.length}`;
    }
    
    if (license === 'yes') {
      query += ` AND licenses is not NULL `
    }
    
    if (license === 'no') {
      query += ` AND licenses is NULL `
    }

    if (realactivity && realactivity.length > 0) {
      values.push(realactivity);
      query += ` AND realactivity = ANY($${values.length})`;
    }

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(201).json({ message: 'Компании не найдены' });
    }

    res.status(200).json({
      message: 'Фильтр успешно применен!',
      companies: result.rows
    });
  } catch (error) {
    console.error("❌ Ошибка при фильтрации:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' });
  }
});

//Находим компанию по клику на ее карточку
app.get('/api/companies/:id', async (req, res) => {
  try {
    const companyId = req.params.id;
    
    const query = 'SELECT * FROM companies WHERE id = $1';
    const result = await pool.query(query, [companyId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Компания не найдена' });
    }
     
    // Если всё прошло успешно, отправляем ответ фронтенду
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Ошибка при изменении:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' }); 
  }
});

//Изменяем данные
app.put('/api/companies/:id', async (req, res) => {
  try {
    const companyId = req.params.id;
    const { title, oked, region, realactivity, activity, licenses, price, taxes, finances } = req.body;
  
    const query = `
    UPDATE companies    
    SET title=$1, oked=$2, region=$3, realactivity=$4, activity=$5, licenses=$6, price=$7, taxes=$8, finances=$9 
    WHERE id = $10;
    `;
    
    const values = [title, oked, region, realactivity, activity, licenses, price, taxes, finances, companyId]
    const result = await pool.query(query, values);        
    
    res.status(200).json({
      message: 'Данные были изменены',
      id: companyId
    });
  } catch (error) {
    console.error("❌ Ошибка при изменении:", error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера при поиске' });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`🚀 Server is started on PORT ${PORT}`);
});
