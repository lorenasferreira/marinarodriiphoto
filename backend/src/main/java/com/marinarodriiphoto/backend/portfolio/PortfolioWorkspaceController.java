package com.marinarodriiphoto.backend.portfolio;

import java.util.UUID;

import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin")
@ResponseStatus(HttpStatus.NO_CONTENT)
class PortfolioWorkspaceController {
    private final PortfolioWorkspace workspace;

    PortfolioWorkspaceController(PortfolioWorkspace workspace) {
        this.workspace = workspace;
    }

    @PostMapping(path = "/photos/{id}/replacement", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    void replace(@PathVariable @Positive long id, @RequestParam MultipartFile file,
                 @RequestParam(required = false) UUID reference) {
        workspace.replace(id, file, reference);
    }

    @PostMapping(path = "/photo-categories/{category}/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    void uploadCover(@PathVariable String category, @RequestParam MultipartFile file,
                     @RequestParam(required = false) UUID reference) {
        workspace.uploadCover(category, file, reference);
    }

    @DeleteMapping("/photo-categories/{category}/cover")
    void removeCover(@PathVariable String category) {
        workspace.removeCover(category);
    }

    @PostMapping("/photos/{id}/trash")
    void trash(@PathVariable @Positive long id) {
        workspace.trash(id);
    }

    @PostMapping("/photos/{id}/restore")
    void restore(@PathVariable @Positive long id) {
        workspace.restore(id);
    }
}
