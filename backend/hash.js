const bcrypt = require('bcrypt');

async function generateHash() {
  const plainPassword = '1234';

  // salting
  const saltRounds = 10;
  
  // generating
  const hash = await bcrypt.hash(plainPassword, saltRounds);

  console.log('Here is your hash password');
  console.log(hash);
}

generateHash();
