package com.marinarodriiphoto.backend.portfolio;

import java.util.HashSet;
import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class PortfolioCategories {
    private final JdbcTemplate jdbc;
    private final PublicPortfolioRepository photos;

    PortfolioCategories(JdbcTemplate jdbc, PublicPortfolioRepository photos) {
        this.jdbc = jdbc;
        this.photos = photos;
    }

    @GetMapping("/api/public/portfolio/categories")
    ResponseEntity<Categories> categories() {
        List<String> order = jdbc.query("SELECT categories FROM portfolio_category_order WHERE id = 1",
                (row, index) -> List.of(row.getString(1).split(","))).stream().findFirst().orElse(List.of());
        var covers = photos.findAllByPublishedTrue().stream()
                .filter(photo -> photo.published && photo.dedicatedCover && photo.trashedAt == null)
                .map(PublicPortfolioController::toPublicPhoto).filter(java.util.Objects::nonNull).toList();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Categories(order, covers));
    }

    @PutMapping("/api/admin/photo-categories/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reorder(@RequestBody CategoryOrder request) {
        var order = request.categories();
        if (order == null || order.size() != PortfolioPhotoService.CATEGORIES.size()
                || !new HashSet<>(order).equals(new HashSet<>(PortfolioPhotoService.CATEGORIES))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send every category exactly once.");
        }
        String value = String.join(",", order);
        jdbc.update("""
                INSERT INTO portfolio_category_order (id, categories) VALUES (1, ?)
                ON DUPLICATE KEY UPDATE categories = ?
                """, value, value);
    }

    record CategoryOrder(List<String> categories) {}
    record Categories(List<String> order, List<PublicPortfolioController.PublicPhoto> covers) {}
}
