package com.marinarodriiphoto.backend.portfolio;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.UUID;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DEV_DB_URL",
        matches = "jdbc:mysql://(localhost|127[.]0[.]0[.]1):[0-9]+/marina_cover_qa([?].*)?")
class PortfolioWorkspaceIntegrationTests {
    @Autowired JdbcTemplate jdbc;
    @Autowired PortfolioPhotoRepository photos;
    @Autowired PortfolioImageValidator validator;
    @Autowired PlatformTransactionManager transactions;
    @Autowired PortfolioWorkspace workspace;
    @Autowired PublicPortfolioRepository publicPhotos;
    @Autowired PublicPortfolioController publicGallery;
    @Autowired PortfolioCategories categories;
    @MockitoBean CloudinaryPortfolioMedia media;

    @BeforeEach
    void fakeMedia() throws IOException {
        when(media.upload(any(), any())).thenAnswer(call -> {
            UUID reference = call.getArgument(1);
            return new CloudinaryPortfolioMedia.Asset(CloudinaryPortfolioMedia.publicId(reference), reference.toString());
        });
        when(media.optimizedUrl(any(), anyInt())).thenReturn("https://media.example.test/image");
    }

    @Test
    void replacementKeepsMetadataAndFailedReplacementLeavesCurrentFileAvailable() throws Exception {
        long id = createPhoto(null);
        try {
            workspace.replace(id, png());
            PortfolioPhoto replacement = photo(id);
            String newId = replacement.cloudinaryPublicId;
            assertNotNull(newId);
            assertEquals("replacement.png", replacement.originalFilename);
            assertEquals("Title", replacement.title);
            assertEquals("Alt", replacement.altText);
            assertEquals("portraits", replacement.category);
            assertEquals(17, replacement.displayOrder);
            assertTrue(replacement.published);
            assertTrue(replacement.categoryCover);

            doThrow(new IOException("isolated upload failure")).when(media).upload(any(), any());
            assertThrows(ResponseStatusException.class, () -> workspace.replace(id, png()));
            assertEquals(newId, publicPhotos.findByIdAndPublishedTrue(id).orElseThrow().cloudinaryPublicId);
            assertTrue(jdbc.queryForObject("SELECT COUNT(*) FROM portfolio_media_cleanup WHERE eligible_at > NOW()",
                    Integer.class) > 0);
        } finally {
            jdbc.update("DELETE FROM portfolio_photos WHERE id = ?", id);
        }
    }

    @Test
    void dedicatedCoverIsSeparateAndRemovalQueuesItsAsset() throws Exception {
        workspace.uploadCover("events-bts", png());
        var cover = publicPhotos.findAllByPublishedTrue().stream()
                .filter(photo -> photo.dedicatedCover && "events-bts".equals(photo.category)).findFirst().orElseThrow();
        assertFalse(cover.galleryPhoto());
        assertTrue(categories.categories().getBody().covers().stream().anyMatch(publicCover -> publicCover.id() == cover.id));
        assertFalse(publicGallery.list().getBody().stream().anyMatch(galleryPhoto -> galleryPhoto.id() == cover.id));
        workspace.removeCover("events-bts");
        assertTrue(publicPhotos.findByIdAndPublishedTrue(cover.id).isEmpty());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM portfolio_media_cleanup WHERE public_id = ?",
                Integer.class, cover.cloudinaryPublicId));
    }

    @Test
    void trashRestoresAndCleanupRetriesWithoutDeletingSharedMedia() throws Exception {
        String sharedId = CloudinaryPortfolioMedia.publicId(UUID.randomUUID());
        String retryId = CloudinaryPortfolioMedia.publicId(UUID.randomUUID());
        long keep = createPhoto(sharedId);
        long trash = createPhoto(sharedId);
        long retry = createPhoto(retryId);
        try {
            workspace.trash(trash);
            assertFalse(photo(trash).galleryPhoto());
            assertFalse(photo(trash).categoryCover);
            assertFalse(publicGallery.list().getBody().stream().anyMatch(galleryPhoto -> galleryPhoto.id() == trash));
            assertEquals(404, publicGallery.image(Long.toString(trash), "320", "image/jpeg").getStatusCode().value());
            workspace.restore(trash);
            assertNull(photo(trash).trashedAt);
            assertTrue(photo(trash).published);

            workspace.trash(trash);
            workspace.trash(retry);
            jdbc.update("UPDATE portfolio_photos SET trashed_at = ? WHERE id IN (?, ?)", statement -> {
                statement.setTimestamp(1, Timestamp.from(Instant.now().minus(PortfolioWorkspace.RETENTION).minusSeconds(7200)),
                        java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC")));
                statement.setLong(2, trash);
                statement.setLong(3, retry);
            });
            assertEquals(410, assertThrows(ResponseStatusException.class, () -> workspace.restore(trash)).getStatusCode().value());
            doThrow(new IOException("isolated cleanup failure")).doNothing().when(media).destroy(retryId);
            workspace.cleanExpiredMedia();
            assertTrue(publicPhotos.findByIdAndPublishedTrue(trash).isEmpty());
            assertTrue(publicPhotos.findByIdAndPublishedTrue(keep).isPresent());
            verify(media, never()).destroy(sharedId);
            verify(media, times(1)).destroy(retryId);
            jdbc.update("UPDATE portfolio_media_cleanup SET eligible_at = NOW() - INTERVAL 1 MINUTE WHERE public_id = ?", retryId);
            workspace.cleanExpiredMedia();
            workspace.cleanExpiredMedia();
            verify(media, times(2)).destroy(retryId);
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM portfolio_media_cleanup WHERE public_id = ?", Integer.class, retryId));
        } finally {
            jdbc.update("DELETE FROM portfolio_photos WHERE id IN (?, ?, ?)", keep, trash, retry);
        }
    }

    private PortfolioPhoto photo(long id) {
        return photos.findAllByOrderByCategoryAscDisplayOrderAscIdAsc().stream()
                .filter(row -> row.id == id).findFirst().orElseThrow();
    }

    private long createPhoto(String asset) {
        String filename = UUID.randomUUID() + ".png";
        jdbc.update("""
                INSERT INTO portfolio_photos (category, display_order, published, category_cover, original_filename,
                title, alt_text, width, height, image_url, thumbnail_url, cloudinary_public_id)
                VALUES ('portraits', 17, TRUE, TRUE, ?, 'Title', 'Alt', 400, 200, 'original', 'thumbnail', ?)
                """, filename, asset);
        return jdbc.queryForObject("SELECT id FROM portfolio_photos WHERE original_filename = ?", Long.class, filename);
    }

    private static MockMultipartFile png() throws IOException {
        var buffer = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(400, 200, BufferedImage.TYPE_INT_RGB), "png", buffer);
        return new MockMultipartFile("file", "replacement.png", "image/png", buffer.toByteArray());
    }
}
