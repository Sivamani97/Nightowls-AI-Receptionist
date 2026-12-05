import { randomUUID } from "node:crypto";

export function createMockSupabase() {
  const db = {
    admin_users: [],
    businesses: [],
    ai_agents: [],
    agent_configs: [],
    services: [],
    faqs: [],
    business_hours: [],
    business_holidays: [],
    audit_logs: [],
    phone_numbers: [],
    calls: [],
    leads: [],
    whatsapp_messages: [],
  };

  let authUsersByToken = new Map();

  function reset() {
    for (const key of Object.keys(db)) {
      db[key] = [];
    }
    authUsersByToken = new Map();
  }

  function setTokenUser(token, user) {
    authUsersByToken.set(token, user);
  }

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function matchesOrExpr(row, orExpr) {
    const parts = orExpr.split(",");
    return parts.some((part) => {
      const m = /^([^.]+)\.ilike\.%(.*)%$/i.exec(part.trim());
      if (!m) return false;
      const field = m[1];
      const needle = m[2].replace(/\\([%_])/g, "$1").toLowerCase();
      return String(row[field] || "").toLowerCase().includes(needle);
    });
  }

  class QueryBuilder {
    constructor(table) {
      this.table = table;
      this.mode = "select";
      this.filters = [];
      this.orders = [];
      this.rangeVal = null;
      this.headOnly = false;
      this.wantCount = false;
      this.expectSingle = null;
      this.payload = null;
      this.upsertOpts = null;
      this.returnRows = false;
    }

    select(_cols = "*", opts = {}) {
      if (this.mode === "select") {
        this.wantCount = opts.count === "exact";
        this.headOnly = Boolean(opts.head);
      } else {
        this.returnRows = true;
      }
      return this;
    }

    insert(rows) {
      this.mode = "insert";
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }

    update(patch) {
      this.mode = "update";
      this.payload = patch;
      return this;
    }

    upsert(rows, opts = {}) {
      this.mode = "upsert";
      this.payload = Array.isArray(rows) ? rows : [rows];
      this.upsertOpts = opts;
      return this;
    }

    delete() {
      this.mode = "delete";
      return this;
    }

    eq(col, val) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    neq(col, val) {
      this.filters.push((row) => row[col] !== val);
      return this;
    }

    or(expr) {
      this.filters.push((row) => matchesOrExpr(row, expr));
      return this;
    }

    order(col, { ascending = true } = {}) {
      this.orders.push({ col, ascending });
      return this;
    }

    range(from, to) {
      this.rangeVal = { from, to };
      return this;
    }

    single() {
      this.expectSingle = "single";
      return this.execute();
    }

    maybeSingle() {
      this.expectSingle = "maybeSingle";
      return this.execute();
    }

    then(resolve, reject) {
      return this.execute().then(resolve, reject);
    }

    async execute() {
      const tableRows = db[this.table];
      if (!tableRows) {
        return { data: null, error: { message: `Unknown table ${this.table}` } };
      }

      const now = new Date().toISOString();

      if (this.mode === "insert") {
        const inserted = this.payload.map((item) => {
          const row = {
            id: item.id || randomUUID(),
            created_at: item.created_at || now,
            updated_at: item.updated_at || now,
            ...clone(item),
          };
          tableRows.push(row);
          return clone(row);
        });
        if (this.expectSingle) {
          return { data: inserted[0], error: null };
        }
        return { data: inserted, error: null };
      }

      if (this.mode === "upsert") {
        const conflictCols = (this.upsertOpts?.onConflict || "id")
          .split(",")
          .map((s) => s.trim());
        const resultRows = [];
        for (const item of this.payload) {
          const existingIdx = tableRows.findIndex((r) =>
            conflictCols.every((c) => r[c] === item[c])
          );
          if (existingIdx >= 0) {
            tableRows[existingIdx] = {
              ...tableRows[existingIdx],
              ...clone(item),
              updated_at: now,
            };
            resultRows.push(clone(tableRows[existingIdx]));
          } else {
            const created = {
              id: item.id || randomUUID(),
              created_at: now,
              updated_at: now,
              ...clone(item),
            };
            tableRows.push(created);
            resultRows.push(clone(created));
          }
        }
        if (this.expectSingle) {
          return { data: resultRows[0] || null, error: null };
        }
        return { data: resultRows, error: null };
      }

      const matched = tableRows.filter((row) =>
        this.filters.every((fn) => fn(row))
      );

      if (this.mode === "update") {
        const updated = [];
        for (const row of matched) {
          Object.assign(row, clone(this.payload), { updated_at: now });
          updated.push(clone(row));
        }
        if (this.expectSingle) {
          return { data: updated[0] || null, error: null };
        }
        return { data: updated, error: null };
      }

      if (this.mode === "delete") {
        const matchedIds = new Set(matched.map((r) => r.id));
        db[this.table] = tableRows.filter((r) => !matchedIds.has(r.id));
        return { data: matched.map(clone), error: null };
      }

      // SELECT
      const sorted = [...matched];
      for (let i = this.orders.length - 1; i >= 0; i -= 1) {
        const { col, ascending } = this.orders[i];
        sorted.sort((a, b) => {
          const av = a[col];
          const bv = b[col];
          if (av === bv) return 0;
          if (av === null || av === undefined) return 1;
          if (bv === null || bv === undefined) return -1;
          if (av < bv) return ascending ? -1 : 1;
          return ascending ? 1 : -1;
        });
      }

      const totalCount = sorted.length;
      const sliced = this.rangeVal
        ? sorted.slice(this.rangeVal.from, this.rangeVal.to + 1)
        : sorted;

      if (this.headOnly) {
        return { data: null, count: totalCount, error: null };
      }

      const cloned = sliced.map(clone);
      if (this.expectSingle === "single") {
        if (cloned.length !== 1) {
          return { data: null, error: { message: "Row not found" } };
        }
        return { data: cloned[0], error: null };
      }
      if (this.expectSingle === "maybeSingle") {
        return { data: cloned[0] || null, error: null };
      }

      return {
        data: cloned,
        count: this.wantCount ? totalCount : undefined,
        error: null,
      };
    }
  }

  const supabase = {
    auth: {
      async getUser(token) {
        const user = authUsersByToken.get(token);
        if (!user) {
          return { data: { user: null }, error: { message: "Invalid JWT" } };
        }
        return { data: { user: clone(user) }, error: null };
      },
    },
    from(table) {
      return new QueryBuilder(table);
    },
    async rpc(fnName, params) {
      const now = new Date().toISOString();
      if (fnName === "save_agent_config_version") {
        const agent = db.ai_agents.find((a) => a.id === params.p_agent_id);
        if (!agent) {
          return { data: null, error: { message: "Agent not found" } };
        }
        const existingVersions = db.agent_configs.filter(
          (c) => c.agent_id === agent.id
        );
        const maxVer = existingVersions.reduce(
          (max, c) => (c.version > max ? c.version : max),
          0
        );
        for (const row of existingVersions) {
          if (row.is_active) {
            row.is_active = false;
            row.updated_at = now;
          }
        }
        const created = {
          id: randomUUID(),
          agent_id: agent.id,
          business_id: agent.business_id,
          version: maxVer + 1,
          is_active: true,
          config: clone(params.p_config),
          change_note: params.p_note,
          created_by: params.p_user || null,
          created_at: now,
          updated_at: now,
        };
        db.agent_configs.push(created);
        return { data: clone(created), error: null };
      }

      if (fnName === "restore_agent_config_version") {
        const source = db.agent_configs.find(
          (c) =>
            c.agent_id === params.p_agent_id && c.version === params.p_version
        );
        if (!source) {
          return { data: null, error: { message: "Version not found" } };
        }
        return this.rpc("save_agent_config_version", {
          p_agent_id: params.p_agent_id,
          p_config: source.config,
          p_note: `Restored from version ${params.p_version}`,
          p_user: params.p_user,
        });
      }

      return { data: null, error: { message: `Unknown RPC ${fnName}` } };
    },
  };

  return { db, supabase, reset, setTokenUser };
}
