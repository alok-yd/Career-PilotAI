import initSqlJs, { type Database } from 'sql.js';

let dbInstance: Database | null = null;

export interface SqlExecutionResult {
  columns: string[];
  rows: (string | number | null)[][];
  rowCount: number;
  runtimeMs: number;
  error?: string;
}

const SCHEMA_SEED_SQL = `
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  segment TEXT NOT NULL,
  signup_date TEXT NOT NULL
);

CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL
);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  order_date TEXT NOT NULL,
  total_amount REAL NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

CREATE TABLE order_items (
  item_id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(order_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
);

INSERT INTO customers VALUES
  (1, 'Aarav Sharma', 'Delhi', 'Enterprise', '2026-08-12'),
  (2, 'Priya Verma', 'Noida', 'SMB', '2026-09-02'),
  (3, 'Rohan Mehta', 'Gurugram', 'Consumer', '2026-09-18'),
  (4, 'Sneha Kapoor', 'Delhi', 'SMB', '2026-10-05'),
  (5, 'Vikram Singh', 'Noida', 'Enterprise', '2026-10-11'),
  (6, 'Ananya Gupta', 'Gurugram', 'SMB', '2026-10-20'),
  (7, 'Karan Malhotra', 'Delhi', 'Consumer', '2026-11-03'),
  (8, 'Neha Tiwari', 'Noida', 'Consumer', '2026-11-15');

INSERT INTO products VALUES
  (101, 'Wireless Keyboard', 'Electronics', 2200),
  (102, '27-inch Monitor', 'Electronics', 14500),
  (103, 'Ergonomic Chair', 'Furniture', 11200),
  (104, 'Standing Desk Mat', 'Furniture', 1800),
  (105, 'SQL Mastery Workbook', 'Books', 950),
  (106, 'USB-C Hub', 'Electronics', 2400);

INSERT INTO orders VALUES
  (1001, 1, '2026-09-04', 16700, 'completed'),
  (1002, 2, '2026-09-12', 4400, 'completed'),
  (1003, 3, '2026-09-21', 11200, 'cancelled'),
  (1004, 1, '2026-10-03', 14500, 'completed'),
  (1005, 4, '2026-10-08', 13000, 'completed'),
  (1006, 5, '2026-10-15', 22400, 'completed'),
  (1007, 6, '2026-10-27', 3350, 'completed'),
  (1008, 2, '2026-11-02', 11200, 'completed'),
  (1009, 3, '2026-11-09', 16900, 'completed'),
  (1010, 5, '2026-11-18', 4800, 'refunded'),
  (1011, 7, '2026-11-22', 950, 'completed'),
  (1012, 4, '2026-12-03', 25700, 'completed'),
  (1013, 6, '2026-12-08', 14500, 'completed'),
  (1014, 8, '2026-12-12', 4200, 'completed'),
  (1015, 1, '2026-12-16', 18000, 'completed');

INSERT INTO order_items VALUES
  (1, 1001, 102, 1, 14500),
  (2, 1001, 101, 1, 2200),
  (3, 1002, 101, 2, 2200),
  (4, 1003, 103, 1, 11200),
  (5, 1004, 102, 1, 14500),
  (6, 1005, 103, 1, 11200),
  (7, 1005, 104, 1, 1800),
  (8, 1006, 103, 2, 11200),
  (9, 1007, 106, 1, 2400),
  (10, 1007, 105, 1, 950),
  (11, 1008, 103, 1, 11200),
  (12, 1009, 102, 1, 14500),
  (13, 1009, 106, 1, 2400),
  (14, 1010, 106, 2, 2400),
  (15, 1011, 105, 1, 950),
  (16, 1012, 102, 1, 14500),
  (17, 1012, 103, 1, 11200),
  (18, 1013, 102, 1, 14500),
  (19, 1014, 106, 1, 2400),
  (20, 1014, 104, 1, 1800),
  (21, 1015, 102, 1, 14500),
  (22, 1015, 101, 1, 2200),
  (23, 1015, 105, 1, 950);
`;

async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  const SQL = await initSqlJs({
    locateFile: () => '/sql-wasm.wasm',
  });
  dbInstance = new SQL.Database();
  dbInstance.run(SCHEMA_SEED_SQL);
  return dbInstance;
}

export async function runLocalSql(query: string): Promise<SqlExecutionResult> {
  const start = performance.now();
  const trimmed = query.trim();
  if (!trimmed) {
    return { columns: [], rows: [], rowCount: 0, runtimeMs: 0, error: 'Please enter a SQL query.' };
  }

  // Keep practice database clean and read-safe
  const forbidden = /\b(drop|alter|attach|detach|pragma\s+writable_schema)\b/i;
  if (forbidden.test(trimmed)) {
    return {
      columns: [],
      rows: [],
      rowCount: 0,
      runtimeMs: 0,
      error: 'Read-only analytics sandbox: DDL statements (DROP/ALTER/ATTACH) are disabled.',
    };
  }

  try {
    const db = await getDb();
    const results = db.exec(trimmed);
    const runtimeMs = Math.round(performance.now() - start);
    if (!results.length) {
      return { columns: ['Message'], rows: [['Query executed — 0 rows returned.']], rowCount: 0, runtimeMs };
    }
    const last = results[results.length - 1];
    return {
      columns: last.columns,
      rows: last.values as (string | number | null)[][],
      rowCount: last.values.length,
      runtimeMs,
    };
  } catch (err) {
    return {
      columns: [],
      rows: [],
      rowCount: 0,
      runtimeMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'SQL execution failed.',
    };
  }
}

export function resetLocalSqlDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
