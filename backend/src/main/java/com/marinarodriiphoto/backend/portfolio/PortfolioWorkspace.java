package com.marinarodriiphoto.backend.portfolio;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;

import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
class PortfolioWorkspace {
    static final Duration RETENTION = Duration.ofDays(30);
    private static final Pattern MANAGED_ID = Pattern.compile(CloudinaryPortfolioMedia.FOLDER
            + "/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}");
    private final PortfolioPhotoRepository photos;
    private final PortfolioImageValidator validator;
    private final CloudinaryPortfolioMedia media;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final Semaphore uploads = new Semaphore(2);

    PortfolioWorkspace(PortfolioPhotoRepository photos, PortfolioImageValidator validator, CloudinaryPortfolioMedia media,
            JdbcTemplate jdbc, PlatformTransactionManager transactions) {
        this.photos = photos;
        this.validator = validator;
        this.media = media;
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
    }

    void replace(long id, MultipartFile file) {
        replace(id, file, null);
    }

    void replace(long id, MultipartFile file, UUID reference) {
        upload(file, reference, (rows, uploaded) -> {
            var photo = findGalleryPhoto(rows, id, false);
            enqueue(photo.cloudinaryPublicId, Duration.ZERO);
            applyFile(photo, uploaded);
        });
    }

    void uploadCover(String category, MultipartFile file) {
        uploadCover(category, file, null);
    }

    void uploadCover(String category, MultipartFile file, UUID reference) {
        PortfolioPhotoService.requireCategory(category);
        upload(file, reference, (rows, uploaded) -> {
            removeCover(rows, category);
            var photo = new PortfolioPhoto();
            photo.category = category;
            photo.published = true;
            photo.dedicatedCover = true;
            applyFile(photo, uploaded);
            photos.save(photo);
        });
    }

    void removeCover(String category) {
        PortfolioPhotoService.requireCategory(category);
        transaction.executeWithoutResult(status -> removeCover(photos.lockAllInIdOrder(), category));
    }

    private void removeCover(List<PortfolioPhoto> rows, String category) {
        rows.stream().filter(photo -> photo.dedicatedCover && category.equals(photo.category)).forEach(photo -> {
            enqueue(photo.cloudinaryPublicId, Duration.ZERO);
            photos.delete(photo);
        });
    }

    void trash(long id) {
        transaction.executeWithoutResult(status -> {
            var rows = photos.lockAllInIdOrder();
            var photo = findGalleryPhoto(rows, id, false);
            photo.trashedAt = Instant.now();
            photo.categoryCover = false;
            PortfolioPhotoService.assignPositions(PortfolioPhotoService.inCategory(rows, photo.category));
        });
    }

    void restore(long id) {
        transaction.executeWithoutResult(status -> {
            var rows = photos.lockAllInIdOrder();
            var photo = findGalleryPhoto(rows, id, true);
            if (!photo.trashedAt.plus(RETENTION).isAfter(Instant.now())) {
                throw new ResponseStatusException(HttpStatus.GONE, "The recovery period has expired.");
            }
            var ordered = PortfolioPhotoService.inCategory(rows, photo.category);
            ordered.add(Math.min(photo.displayOrder, ordered.size()), photo);
            photo.trashedAt = null;
            PortfolioPhotoService.assignPositions(ordered);
        });
    }

    private static PortfolioPhoto findGalleryPhoto(List<PortfolioPhoto> rows, long id, boolean trashed) {
        return rows.stream().filter(photo -> photo.id == id && !photo.dedicatedCover && (photo.trashedAt != null) == trashed)
                .findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Photograph not found."));
    }

    private void upload(MultipartFile file, UUID requestedReference, java.util.function.BiConsumer<List<PortfolioPhoto>, Uploaded> change) {
        if (!uploads.tryAcquire()) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many uploads.");
        try {
            var image = validator.validate(file);
            UUID reference = requestedReference == null ? UUID.randomUUID() : requestedReference;
            String publicId = CloudinaryPortfolioMedia.publicId(reference);
            LoggerFactory.getLogger(PortfolioWorkspace.class).info("Workspace upload started. publicId={}", publicId);
            // Commit the recovery entry before contacting Cloudinary. It survives an interrupted upload.
            enqueue(publicId, Duration.ofHours(24));
            transaction.executeWithoutResult(status -> {
                if (!lockCleanupEntry(publicId)) throw new IllegalStateException("Media recovery entry is missing.");
                CloudinaryPortfolioMedia.Asset asset;
                try {
                    asset = media.upload(image.bytes(), reference);
                } catch (IOException | RuntimeException failure) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                            "Could not confirm the Cloudinary upload. Give the workspace operator this reference before retrying: " + reference);
                }
                change.accept(photos.lockAllInIdOrder(), new Uploaded(image, asset));
                jdbc.update("DELETE FROM portfolio_media_cleanup WHERE public_id = ?", publicId);
            });
        } finally {
            uploads.release();
        }
    }

    private void applyFile(PortfolioPhoto photo, Uploaded uploaded) {
        var image = uploaded.image();
        var asset = uploaded.asset();
        photo.originalFilename = image.filename();
        photo.width = image.width();
        photo.height = image.height();
        photo.cloudinaryPublicId = asset.publicId();
        photo.cloudinaryAssetId = asset.assetId();
        photo.imageUrl = media.optimizedUrl(asset.publicId(), Math.min(image.width(), 1920));
        photo.thumbnailUrl = media.optimizedUrl(asset.publicId(), Math.min(image.width(), 320));
    }

    private void enqueue(String publicId, Duration delay) {
        if (publicId == null || !MANAGED_ID.matcher(publicId).matches()) return;
        jdbc.update("""
                INSERT INTO portfolio_media_cleanup (public_id, eligible_at)
                VALUES (?, TIMESTAMPADD(SECOND, ?, CURRENT_TIMESTAMP(6)))
                ON DUPLICATE KEY UPDATE eligible_at = LEAST(eligible_at, TIMESTAMPADD(SECOND, ?, CURRENT_TIMESTAMP(6)))
                """, publicId, delay.toSeconds(), delay.toSeconds());
    }

    private boolean lockCleanupEntry(String publicId) {
        return !jdbc.queryForList("SELECT public_id FROM portfolio_media_cleanup WHERE public_id = ? FOR UPDATE",
                String.class, publicId).isEmpty();
    }

    void cleanExpiredMedia() {
        var now = Instant.now();
        transaction.executeWithoutResult(status -> {
            var cutoff = now.minus(RETENTION);
            photos.lockAllInIdOrder().stream().filter(photo -> photo.trashedAt != null && !photo.trashedAt.isAfter(cutoff))
                    .limit(100).forEach(photo -> {
                        enqueue(photo.cloudinaryPublicId, Duration.ZERO);
                        photos.delete(photo);
                    });
        });
        for (String publicId : jdbc.queryForList("""
                SELECT public_id FROM portfolio_media_cleanup WHERE eligible_at <= CURRENT_TIMESTAMP(6)
                ORDER BY eligible_at LIMIT 100
                """, String.class)) {
            try {
                transaction.executeWithoutResult(status -> {
                    var due = jdbc.queryForList("""
                            SELECT public_id FROM portfolio_media_cleanup
                            WHERE public_id = ? AND eligible_at <= CURRENT_TIMESTAMP(6) FOR UPDATE
                            """, String.class, publicId);
                    if (due.isEmpty()) return;
                    // Lock rows before checking references, including inactive covers and recoverable trash.
                    boolean referenced = photos.lockAllInIdOrder().stream().anyMatch(photo -> publicId.equals(photo.cloudinaryPublicId));
                    if (!referenced && MANAGED_ID.matcher(publicId).matches()) {
                        try {
                            media.destroy(publicId);
                        } catch (IOException failure) {
                            throw new java.io.UncheckedIOException(failure);
                        }
                    }
                    jdbc.update("DELETE FROM portfolio_media_cleanup WHERE public_id = ?", publicId);
                });
            } catch (RuntimeException failure) {
                LoggerFactory.getLogger(PortfolioWorkspace.class).warn("Portfolio cleanup will retry {}", publicId, failure);
                jdbc.update("""
                        UPDATE portfolio_media_cleanup SET eligible_at = CURRENT_TIMESTAMP(6) + INTERVAL 1 HOUR
                        WHERE public_id = ?
                        """, publicId);
            }
        }
    }

    private record Uploaded(PortfolioImageValidator.Image image, CloudinaryPortfolioMedia.Asset asset) {}
}
