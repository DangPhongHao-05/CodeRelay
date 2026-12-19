-- Authentication schema matching CodeRelay JPA entities

CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    provider        VARCHAR(32) NOT NULL DEFAULT 'INTERNAL',
    provider_id     VARCHAR(255) UNIQUE,
    username        VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255),
    display_name    VARCHAR(255),
    avatar_url      TEXT,
    email           VARCHAR(255),
    email_verified  BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_verifications (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    email       VARCHAR(255) NOT NULL,
    code        VARCHAR(10) NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    verified    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id           BIGSERIAL PRIMARY KEY,
    jti          VARCHAR(255) NOT NULL UNIQUE,
    expiry_date  TIMESTAMPTZ NOT NULL,
    revoked      BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS index_refresh_tokens_jti ON refresh_tokens (jti);
CREATE INDEX IF NOT EXISTS index_refresh_tokens_expiry_date ON refresh_tokens (expiry_date);

CREATE TABLE IF NOT EXISTS invalidated_access_tokens (
    id           BIGSERIAL PRIMARY KEY,
    jti          VARCHAR(255) NOT NULL UNIQUE,
    expiry_date  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS index_invalidated_access_tokens_jti ON invalidated_access_tokens (jti);
CREATE INDEX IF NOT EXISTS index_invalidated_access_tokens_expiry_date ON invalidated_access_tokens (expiry_date);

CREATE TABLE IF NOT EXISTS oauth_authorizations (
    code           VARCHAR(255) PRIMARY KEY,
    origin         TEXT NOT NULL,
    provider       VARCHAR(32) NOT NULL,
    access_token   TEXT NOT NULL,
    refresh_token  TEXT NOT NULL,
    expiry_date    TIMESTAMPTZ NOT NULL,
    used           BOOLEAN NOT NULL DEFAULT FALSE
);
