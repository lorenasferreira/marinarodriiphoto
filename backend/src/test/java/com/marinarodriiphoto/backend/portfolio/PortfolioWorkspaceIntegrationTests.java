package com.marinarodriiphoto.backend.portfolio;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.CRC32;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.UUID;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "portfolio.upload.max-file-size=10MB", "spring.servlet.multipart.max-request-size=21MB",
        "server.servlet.session.cookie.secure=false", "portfolio.cleanup.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "DEV_DB_URL",
        matches = "jdbc:mysql://(localhost|127[.]0[.]0[.]1):[0-9]+/marina_cover_qa([?].*)?")
class PortfolioWorkspaceIntegrationTests {
    @LocalServerPort int port;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired PortfolioPhotoRepository photos;
    @Autowired PortfolioImageValidator validator;
    @Autowired PlatformTransactionManager transactions;
    @Autowired PortfolioWorkspace workspace;
    @Autowired PublicPortfolioRepository publicPhotos;
    @Autowired PublicPortfolioController publicGallery;
    @Autowired PortfolioCategories categories;
    @Autowired ScheduledAnnotationBeanPostProcessor scheduled;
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
    void pageOrdersPersistSeparatelyAndPreserveTheLegacyOrder() {
        var legacy = List.of("portraits", "publicity", "events-bts", "editorial-artistic");
        var home = List.of("editorial-artistic", "portraits", "publicity", "events-bts");
        var portfolio = List.of("publicity", "events-bts", "editorial-artistic", "portraits");
        try {
            assertTrue(categories.categories().getBody().homeOrder().isEmpty());
            categories.reorder(new PortfolioCategories.CategoryOrder(legacy));
            assertEquals(legacy, categories.categories().getBody().homeOrder());
            assertEquals(legacy, categories.categories().getBody().portfolioOrder());

            categories.reorderPage("home", new PortfolioCategories.CategoryOrder(home));
            assertEquals(legacy, categories.categories().getBody().portfolioOrder());
            categories.reorderPage("portfolio", new PortfolioCategories.CategoryOrder(portfolio));
            assertEquals(400, assertThrows(ResponseStatusException.class,
                    () -> categories.reorderPage("home", new PortfolioCategories.CategoryOrder(List.of("publicity"))))
                    .getStatusCode().value());

            var saved = categories.categories().getBody();
            assertEquals(legacy, saved.order());
            assertEquals(home, saved.homeOrder());
            assertEquals(portfolio, saved.portfolioOrder());
        } finally {
            jdbc.update("DELETE FROM portfolio_category_order WHERE id IN (1, 2, 3)");
        }
    }

    @Test
    void registeredCleanupTaskRemovesExpiredStaticRowsButKeepsRecentTrash() throws Exception {
        long expired = createPhoto(null);
        String recentAsset = CloudinaryPortfolioMedia.publicId(UUID.randomUUID());
        long recent = createPhoto(recentAsset);
        try {
            jdbc.update("UPDATE portfolio_photos SET image_url = ?, thumbnail_url = ? WHERE id = ?",
                    "/assets/images/portfolio/portraits/portrait-01.jpg",
                    "/assets/images/portfolio-thumbnails/portraits/portrait-01.jpg.jpg", expired);
            workspace.trash(expired);
            workspace.trash(recent);
            jdbc.update("UPDATE portfolio_photos SET trashed_at = NOW(6) - INTERVAL 31 DAY WHERE id = ?", expired);
            var task = scheduled.getScheduledTasks().stream()
                    .filter(item -> item.getTask().getRunnable().toString().endsWith("PortfolioCleanupSchedule.cleanExpiredMedia"))
                    .findFirst().orElseThrow();
            task.getTask().getRunnable().run();

            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM portfolio_photos WHERE id = ?", Integer.class, expired));
            assertNotNull(photo(recent).trashedAt);
            verify(media, never()).destroy(recentAsset);
            verify(media, never()).destroy(isNull());
            verify(media, never()).destroy(startsWith("/assets/"));
        } finally {
            jdbc.update("DELETE FROM portfolio_photos WHERE id IN (?, ?)", expired, recent);
        }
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
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM portfolio_photos WHERE id IN (?, ?)",
                    Integer.class, trash, retry));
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

    @Test
    void servesTenMebibyteFilesAndRejectsOversizedMultipartInAllThreeFlows() throws Exception {
        int maxBytes = 10 * 1024 * 1024;
        byte[] atLimit = pngOfSize(maxBytes);
        byte[] oversized = pngOfSize(maxBytes + 1);
        String email = "upload-limit@example.test";
        String password = "isolated-upload-fixture";
        jdbc.update("INSERT INTO admin_accounts (email, password_hash) VALUES (?, ?)", email, encoder.encode(password));
        long replacement = createPhoto(null);
        var client = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
        try {
            var csrf = csrf(client);
            var login = HttpRequest.newBuilder(adminUri("login"))
                    .header(csrf[0], csrf[1])
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString("email=upload-limit%40example.test&password=" + password)).build();
            assertEquals(204, client.send(login, HttpResponse.BodyHandlers.discarding()).statusCode());
            csrf = csrf(client);

            var paths = List.of("photos", "photos/" + replacement + "/replacement", "photo-categories/editorial-artistic/cover");
            for (String path : paths) {
                var response = multipart(client, path, csrf, oversized);
                assertEquals(413, response.statusCode(), path);
                assertTrue(response.body().contains("upload exceeds"), path);
            }
            verify(media, never()).upload(any(), any());

            for (String path : paths) {
                var response = multipart(client, path, csrf, atLimit);
                assertEquals(path.equals("photos") ? 201 : 204, response.statusCode(), path + ": " + response.body());
            }
            verify(media, times(paths.size())).upload(eq(atLimit), any());
        } finally {
            jdbc.update("DELETE FROM portfolio_photos WHERE id = ? OR original_filename = 'upload-boundary.png'", replacement);
            jdbc.update("DELETE FROM admin_accounts WHERE email = ?", email);
        }
    }

    private URI adminUri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/admin/" + path);
    }

    private String[] csrf(HttpClient client) throws Exception {
        var response = client.send(HttpRequest.newBuilder(adminUri("csrf")).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        var token = new JsonMapper().readTree(response.body());
        return new String[]{token.get("headerName").asString(), token.get("token").asString()};
    }

    private HttpResponse<String> multipart(HttpClient client, String path, String[] csrf, byte[] image) throws Exception {
        var boundary = "upload-fixture-" + UUID.randomUUID();
        var body = new ByteArrayOutputStream();
        for (String field : List.of("category", "title", "altText")) {
            String value = field.equals("category") ? "publicity" : "Boundary test";
            body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + field + "\"\r\n\r\n"
                    + value + "\r\n").getBytes(StandardCharsets.US_ASCII));
        }
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"upload-boundary.png\"\r\n"
                + "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        body.write(image);
        body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII));
        var request = HttpRequest.newBuilder(adminUri(path)).header(csrf[0], csrf[1])
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private static byte[] pngOfSize(int size) throws IOException {
        byte[] original = png().getBytes();
        int endChunk = original.length - 12;
        byte[] chunkType = "npAD".getBytes(StandardCharsets.US_ASCII);
        byte[] padding = new byte[size - original.length - 12];
        var checksum = new CRC32();
        checksum.update(chunkType);
        checksum.update(padding);
        return ByteBuffer.allocate(size).put(original, 0, endChunk)
                .putInt(padding.length).put(chunkType).put(padding).putInt((int) checksum.getValue())
                .put(original, endChunk, 12).array();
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
