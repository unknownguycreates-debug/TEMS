package org.tems.controller;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.tems.dto.FileResponse;
import org.tems.service.FileStore;
import org.tems.service.Viewers;

@RestController
@RequestMapping("/api/files")
class FileController {
    private final FileStore files;
    private final Viewers viewers;

    FileController(FileStore files, Viewers viewers) {
        this.files = files;
        this.viewers = viewers;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    FileResponse upload(@AuthenticationPrincipal String userId, @RequestPart("file") MultipartFile file) throws IOException {
        return files.upload(UUID.fromString(userId), file.getOriginalFilename(), file.getBytes());
    }

    /** Pictures and PDFs open in the browser. Anything else is downloaded, so an uploaded web page can never run inside the portal. */
    @GetMapping("/{id}")
    ResponseEntity<Resource> open(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        FileResponse file = files.open(id, viewers.of(userId));
        boolean shown = file.type().startsWith("image/") || file.type().equals(FileStore.PDF);
        var disposition = (shown ? ContentDisposition.inline() : ContentDisposition.attachment()).filename(file.name(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.type()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                // A changed file gets a new address, so the browser may keep this one for a while.
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .body(new FileSystemResource(files.path(id)));
    }
}
