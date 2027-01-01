-- Runs at every start, so each statement must be safe to repeat.
CREATE TABLE IF NOT EXISTS users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  name          text NOT NULL,
  role          text NOT NULL CHECK (role IN ('student', 'teacher')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Only a hash of the cookie is stored, so a leaked table cannot be used to sign in.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS classes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  name       text NOT NULL,
  code       text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS classes_teacher ON classes (teacher_id);

CREATE TABLE IF NOT EXISTS class_members (
  class_id  bigint NOT NULL REFERENCES classes ON DELETE CASCADE,
  user_id   bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, user_id)
);
CREATE INDEX IF NOT EXISTS class_members_user ON class_members (user_id);

-- item is "<kind>:<id>", for example lesson:https or mission:open-file
CREATE TABLE IF NOT EXISTS activity (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  item    text NOT NULL,
  at      timestamptz NOT NULL,
  score   smallint,
  PRIMARY KEY (user_id, item)
);

-- due is null once a question counts as learned
CREATE TABLE IF NOT EXISTS reviews (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  lesson  text NOT NULL,
  box     smallint NOT NULL,
  due     timestamptz,
  at      timestamptz NOT NULL,
  PRIMARY KEY (user_id, lesson)
);
