ALTER TABLE portfolio_photos
    ADD COLUMN dedicated_cover BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN trashed_at TIMESTAMP(6) NULL,
    ADD INDEX idx_portfolio_trash (trashed_at);

CREATE TABLE portfolio_category_order (
    id INT NOT NULL PRIMARY KEY,
    categories VARCHAR(100) NOT NULL
);

CREATE TABLE portfolio_media_cleanup (
    public_id VARCHAR(255) NOT NULL PRIMARY KEY,
    eligible_at TIMESTAMP(6) NOT NULL,
    INDEX idx_portfolio_cleanup_due (eligible_at)
);
