import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const read = name => readFileSync(new URL(`./sql/${name}`, import.meta.url), "utf8");
const fixture = "INSERT INTO ccr_content(content_id,inventory_id,source_key,kind) VALUES(1,'I1','S1','Resource'),(2,'I2','S2','Video');\nINSERT INTO ccr_content_versions(content_id,revision,title_en,source_revision,source_locator) VALUES(1,1,'Help','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture'),(2,1,'Video','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','fixture');\nINSERT INTO ccr_domains(code,title_en) VALUES('x','Fixture');\nINSERT INTO ccr_themes(code,title_en) VALUES('x','Fixture');\nINSERT INTO ccr_routes(code,title_en) VALUES('x','Fixture');\nINSERT INTO ccr_topics(code,title_en) VALUES('x','Fixture');\nINSERT INTO ccr_tags(code,title_en) VALUES('x','Fixture');\nINSERT INTO ccr_relationship_types(code,title_en) VALUES('x','Fixture');\n";
const cases = [
  [
    "multiple routes",
    "INSERT INTO ccr_routes(code,title_en) VALUES('y','Second'); INSERT INTO ccr_placements VALUES(1,1,'x','x','x','pending'),(1,1,'x','x','y','pending');",
    true
  ],
  [
    "unknown domain",
    "INSERT INTO ccr_placements VALUES(1,1,'bad','x','x','pending')",
    false
  ],
  [
    "unknown revision",
    "INSERT INTO ccr_tag_links VALUES(1,2,'x','pending')",
    false
  ],
  [
    "topic mapping",
    "INSERT INTO ccr_content_topics VALUES(1,1,'x','pending')",
    true
  ],
  [
    "duplicate topic",
    "INSERT INTO ccr_content_topics VALUES(1,1,'x','pending'),(1,1,'x','pending')",
    false
  ],
  [
    "bilingual aliases",
    "INSERT INTO ccr_tag_aliases VALUES('x','en','wifi','pending'),('x','de','WLAN','pending')",
    true
  ],
  [
    "invalid language",
    "INSERT INTO ccr_tag_aliases VALUES('x','fr','wifi','pending')",
    false
  ],
  [
    "unknown tag",
    "INSERT INTO ccr_tag_links VALUES(1,1,'bad','pending')",
    false
  ],
  [
    "approval blocked",
    "INSERT INTO ccr_tag_links VALUES(1,1,'x','approved')",
    false
  ],
  [
    "relationship",
    "INSERT INTO ccr_relationships VALUES(1,1,2,1,'x','pending')",
    true
  ],
  [
    "self relationship",
    "INSERT INTO ccr_relationships VALUES(1,1,1,1,'x','pending')",
    false
  ],
  [
    "unknown target",
    "INSERT INTO ccr_relationships VALUES(1,1,3,1,'x','pending')",
    false
  ],
  [
    "unknown type",
    "INSERT INTO ccr_relationships VALUES(1,1,2,1,'bad','pending')",
    false
  ],
  [
    "admission still blocked",
    "UPDATE ccr_content SET destination='ccr',permanent_ccr_id='C1' WHERE content_id=1",
    false
  ]
];
for (const [name, sql, ok] of cases) {
  test(name, () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec("PRAGMA foreign_keys=ON;");
      db.exec(read("ccr-master-v1.sql"));
      db.exec(read("ccr-classification-v1.sql"));
      db.exec(fixture);
      if (ok) assert.doesNotThrow(() => db.exec(sql));
      else assert.throws(() => db.exec(sql));
      assert.equal(db.prepare("SELECT count(*) AS n FROM ccr_approved_register").get().n, 0);
    } finally { db.close(); }
  });
}
