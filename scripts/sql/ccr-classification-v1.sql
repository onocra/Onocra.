-- CCR-02B.2B: candidate classification only; no publication authority.
CREATE TABLE ccr_domains (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_themes (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_routes (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_topics (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_tags (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_relationship_types (
  code TEXT PRIMARY KEY NOT NULL CHECK(length(trim(code))>0 AND code=trim(code)),
  title_en TEXT NOT NULL CHECK(length(trim(title_en))>0),
  title_de TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending')
);
CREATE TABLE ccr_tag_aliases (
  tag_code TEXT NOT NULL REFERENCES ccr_tags(code),
  language TEXT NOT NULL CHECK(language IN ('en','de')),
  alias TEXT NOT NULL CHECK(length(trim(alias))>0 AND alias=trim(alias)),
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending'),
  PRIMARY KEY(tag_code,language,alias)
);
CREATE TABLE ccr_content_topics (
  content_id INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  topic_code TEXT NOT NULL REFERENCES ccr_topics(code),
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending'),
  FOREIGN KEY(content_id,revision) REFERENCES ccr_content_versions(content_id,revision),
  PRIMARY KEY(content_id,revision,topic_code)
);
CREATE TABLE ccr_tag_links (
  content_id INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  tag_code TEXT NOT NULL REFERENCES ccr_tags(code),
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending'),
  FOREIGN KEY(content_id,revision) REFERENCES ccr_content_versions(content_id,revision),
  PRIMARY KEY(content_id,revision,tag_code)
);
CREATE TABLE ccr_placements (
  content_id INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  domain_code TEXT NOT NULL REFERENCES ccr_domains(code),
  theme_code TEXT NOT NULL REFERENCES ccr_themes(code),
  route_code TEXT NOT NULL REFERENCES ccr_routes(code),
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending'),
  FOREIGN KEY(content_id,revision) REFERENCES ccr_content_versions(content_id,revision),
  PRIMARY KEY(content_id,revision,domain_code,theme_code,route_code)
);
CREATE TABLE ccr_relationships (
  from_content_id INTEGER NOT NULL,
  from_revision INTEGER NOT NULL,
  to_content_id INTEGER NOT NULL,
  to_revision INTEGER NOT NULL,
  type_code TEXT NOT NULL REFERENCES ccr_relationship_types(code),
  review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state='pending'),
  CHECK(from_content_id<>to_content_id),
  FOREIGN KEY(from_content_id,from_revision) REFERENCES ccr_content_versions(content_id,revision),
  FOREIGN KEY(to_content_id,to_revision) REFERENCES ccr_content_versions(content_id,revision),
  PRIMARY KEY(from_content_id,from_revision,to_content_id,to_revision,type_code)
);
