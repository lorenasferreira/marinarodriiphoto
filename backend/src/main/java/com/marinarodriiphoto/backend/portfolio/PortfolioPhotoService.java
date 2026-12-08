package com.marinarodriiphoto.backend.portfolio;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class PortfolioPhotoService {
    static final List<String> CATEGORIES = List.of("publicity", "events-bts", "editorial-artistic", "portraits");
    private static final Comparator<PortfolioPhoto> DISPLAY_ORDER =
            Comparator.comparingInt((PortfolioPhoto photo) -> photo.displayOrder).thenComparing(photo -> photo.id);

    private final PortfolioPhotoRepository repository;

    PortfolioPhotoService(PortfolioPhotoRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    List<PortfolioPhoto> list() {
        return repository.findAllByOrderByCategoryAscDisplayOrderAscIdAsc();
    }

    @Transactional
    PortfolioPhoto update(long id, String category, String altText, boolean published, int displayOrder,
                          Optional<String> titleChange) {
        requireCategory(category);

        // Every order writer takes the same locks in the same order, including cross-category edits.
        List<PortfolioPhoto> all = repository.lockAllInIdOrder();
        PortfolioPhoto photo = all.stream().filter(row -> row.id == id && row.galleryPhoto()).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portfolio photograph not found."));
        // New uploads start with both fields. Keep that invariant without requiring legacy backfills.
        if (photo.cloudinaryPublicId != null && hasText(photo.title) && hasText(photo.altText)) {
            requireMetadata(titleChange.orElse(photo.title), altText);
        }
        List<PortfolioPhoto> destination = inCategory(all, category);
        destination.remove(photo);
        if (displayOrder < 0 || displayOrder > destination.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Display order is outside the destination category.");
        }

        if (!photo.category.equals(category)) {
            List<PortfolioPhoto> previous = inCategory(all, photo.category);
            previous.remove(photo);
            assignPositions(previous);
        }

        if (!published || !photo.category.equals(category)) {
            photo.categoryCover = false;
        }
        photo.category = category;
        photo.altText = altText;
        titleChange.ifPresent(title -> photo.title = title.isEmpty() ? null : title);
        photo.published = published;
        destination.add(displayOrder, photo);
        assignPositions(destination);
        return photo;
    }

    @Transactional
    void selectCover(String category, long photoId) {
        requireCategory(category);
        List<PortfolioPhoto> all = repository.lockAllInIdOrder();
        List<PortfolioPhoto> photos = inCategory(all, category);
        PortfolioPhoto selected = photos.stream()
                .filter(photo -> photo.id == photoId && photo.published && PublicPortfolioController.toPublicPhoto(photo) != null)
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Select a published photograph in this category."));
        photos.forEach(photo -> photo.categoryCover = photo == selected);
        all.stream().filter(photo -> photo.dedicatedCover && category.equals(photo.category))
                .forEach(photo -> photo.published = false);
    }

    @Transactional
    List<PortfolioPhoto> reorder(String category, List<Long> photoIds, List<Long> previousPhotoIds) {
        requireCategory(category);
        Set<Long> requested = new HashSet<>(photoIds);
        if (requested.size() != photoIds.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The order contains duplicate photo IDs.");
        }

        List<PortfolioPhoto> saved = inCategory(repository.lockAllInIdOrder(), category);
        Map<Long, PortfolioPhoto> current = saved.stream().collect(Collectors.toMap(photo -> photo.id, Function.identity()));
        if (!current.keySet().equals(requested)
                || (previousPhotoIds != null && !saved.stream().map(photo -> photo.id).toList().equals(previousPhotoIds))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Send every photo in this category exactly once. Refresh the list and try again.");
        }

        List<PortfolioPhoto> ordered = photoIds.stream().map(current::get).toList();
        assignPositions(ordered);
        return ordered;
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    PortfolioPhoto appendDraft(PortfolioPhoto photo) {
        int last = repository.lockAllInIdOrder().stream()
                .filter(row -> row.galleryPhoto() && row.category.equals(photo.category))
                .mapToInt(row -> row.displayOrder).max().orElse(-1);
        photo.displayOrder = Math.addExact(last, 1);
        return repository.save(photo);
    }

    static void requireCategory(String category) {
        if (category == null || !CATEGORIES.contains(category)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown Portfolio category.");
        }
    }

    static void requireMetadata(String title, String altText) {
        if (!hasText(title)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photo title is required.");
        }
        if (!hasText(altText)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Alt text is required.");
        }
    }

    private static boolean hasText(String text) {
        return text != null && text.codePoints().anyMatch(c ->
                !Character.isWhitespace(c) && !Character.isSpaceChar(c) && c != 0xFEFF);
    }

    static String normalizeTitle(String title) {
        if (title == null) return null;
        String trimmed = title.strip();
        if (trimmed.length() > 160) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photo title must have at most 160 characters.");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }

    static List<PortfolioPhoto> inCategory(List<PortfolioPhoto> photos, String category) {
        return photos.stream().filter(photo -> photo.galleryPhoto() && category.equals(photo.category)).sorted(DISPLAY_ORDER)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    static void assignPositions(List<PortfolioPhoto> photos) {
        for (int position = 0; position < photos.size(); position++) {
            photos.get(position).displayOrder = position;
        }
    }
}
