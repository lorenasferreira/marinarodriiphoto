package com.marinarodriiphoto.backend.portfolio;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class PortfolioCategories {
    private static final int LEGACY_ORDER_ID = 1;
    private static final Map<String, Integer> PAGE_ORDER_IDS = Map.of("home", 2, "portfolio", 3);

    private final JdbcTemplate jdbc;
    private final PublicPortfolioRepository photos;

    PortfolioCategories(JdbcTemplate jdbc, PublicPortfolioRepository photos) {
        this.jdbc = jdbc;
        this.photos = photos;
    }

    @GetMapping("/api/public/portfolio/categories")
    ResponseEntity<Categories> categories() {
        Map<Integer, List<String>> orders = jdbc.query("SELECT id, categories FROM portfolio_category_order", rows -> {
            Map<Integer, List<String>> result = new HashMap<>();
            while (rows.next()) result.put(rows.getInt(1), List.of(rows.getString(2).split(",")));
            return result;
        });
        var order = orders.getOrDefault(LEGACY_ORDER_ID, List.of());
        var homeOrder = orders.getOrDefault(PAGE_ORDER_IDS.get("home"), order);
        var portfolioOrder = orders.getOrDefault(PAGE_ORDER_IDS.get("portfolio"), order);
        var covers = photos.findAllByPublishedTrue().stream()
                .filter(photo -> photo.published && photo.dedicatedCover && photo.trashedAt == null)
                .map(PublicPortfolioController::toPublicPhoto).filter(java.util.Objects::nonNull).toList();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Categories(order, homeOrder, portfolioOrder, covers));
    }

    @PutMapping("/api/admin/photo-categories/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reorder(@RequestBody CategoryOrder request) {
        saveOrder(LEGACY_ORDER_ID, request.categories());
    }

    @PutMapping("/api/admin/category-orders/{page}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reorderPage(@PathVariable String page, @RequestBody CategoryOrder request) {
        Integer id = PAGE_ORDER_IDS.get(page);
        if (id == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        saveOrder(id, request.categories());
    }

    private void saveOrder(int id, List<String> order) {
        if (order == null || order.size() != PortfolioPhotoService.CATEGORIES.size()
                || !new HashSet<>(order).equals(new HashSet<>(PortfolioPhotoService.CATEGORIES))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send every category exactly once.");
        }
        String value = String.join(",", order);
        jdbc.update("""
                INSERT INTO portfolio_category_order (id, categories) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE categories = ?
                """, id, value, value);
    }

    record CategoryOrder(List<String> categories) {}
    record Categories(List<String> order, List<String> homeOrder, List<String> portfolioOrder,
                      List<PublicPortfolioController.PublicPhoto> covers) {}
}
