package org.tems.controller;

import java.io.IOException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.tems.service.PhotoService;

@RestController
@RequestMapping("/api")
class PhotoController {
    private final PhotoService photos;

    PhotoController(PhotoService photos) {
        this.photos = photos;
    }

    @PutMapping("/me/photo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void setOwn(@AuthenticationPrincipal String userId, @RequestPart("photo") MultipartFile photo) throws IOException {
        photos.setOwn(UUID.fromString(userId), photo.getBytes());
    }

    @DeleteMapping("/me/photo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeOwn(@AuthenticationPrincipal String userId) {
        photos.setOwn(UUID.fromString(userId), null);
    }

    @PutMapping("/students/{id}/photo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void set(@AuthenticationPrincipal String userId, @PathVariable UUID id, @RequestPart("photo") MultipartFile photo) throws IOException {
        photos.setForStudent(UUID.fromString(userId), id, photo.getBytes());
    }

    @DeleteMapping("/students/{id}/photo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void remove(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        photos.setForStudent(UUID.fromString(userId), id, null);
    }
}
