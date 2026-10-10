import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

// Por omissão o driver `pg` devolve NUMERIC como STRING (e BIGINT como string).
// Isso torna comparações como `"10.00" <= "5.00"` (== true, por ser lexicográfica)
// silenciosamente erradas — afeta min_temp/max_temp/temperature em toda a app.
// Convertemos explicitamente para number na origem.
pg.types.setTypeParser(1700, Number); // NUMERIC  (min_temp, max_temp, temperature)
pg.types.setTypeParser(20, Number);   // BIGINT   (temperature_logs.id)

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Em produção, se o teu Postgres exigir SSL:
  // ssl: { rejectUnauthorized: false }
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool de ligações à BD', err);
});
