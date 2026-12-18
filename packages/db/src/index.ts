import pg from 'pg';

const DATE_OID = 1082;
const INT8_OID = 20;

// date fica como 'YYYY-MM-DD' e bigint (centavos) vira number
pg.types.setTypeParser(DATE_OID, (value) => value);
pg.types.setTypeParser(INT8_OID, Number);

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
