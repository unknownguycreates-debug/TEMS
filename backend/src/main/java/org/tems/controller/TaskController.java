package org.tems.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.tems.dto.TaskDtos.Assign;
import org.tems.dto.TaskDtos.Decision;
import org.tems.dto.TaskDtos.Move;
import org.tems.dto.TaskDtos.SaveSprint;
import org.tems.dto.TaskDtos.SaveTask;
import org.tems.dto.TaskDtos.SendProof;
import org.tems.dto.TaskDtos.Sprint;
import org.tems.dto.TaskDtos.Task;
import org.tems.service.TaskService;
import org.tems.service.Viewers;

/** What is marked for managers is theirs alone. A student moves and proves only their own tasks, which TaskService checks. */
@RestController
@RequestMapping("/api")
class TaskController {
    private final TaskService tasks;
    private final Viewers viewers;

    TaskController(TaskService tasks, Viewers viewers) {
        this.tasks = tasks;
        this.viewers = viewers;
    }

    @GetMapping("/sprints")
    List<Sprint> sprints() {
        return tasks.sprints();
    }

    @PostMapping("/sprints")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MANAGER')")
    Map<String, UUID> createSprint(@AuthenticationPrincipal String userId, @Valid @RequestBody SaveSprint body) {
        return Map.of("id", tasks.createSprint(viewers.of(userId), body));
    }

    @PutMapping("/sprints/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void saveSprint(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SaveSprint body) {
        tasks.saveSprint(viewers.of(userId), id, body);
    }

    @DeleteMapping("/sprints/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void deleteSprint(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        tasks.deleteSprint(viewers.of(userId), id);
    }

    @GetMapping("/tasks")
    List<Task> all(@AuthenticationPrincipal String userId) {
        return tasks.tasks(viewers.of(userId));
    }

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void assign(@AuthenticationPrincipal String userId, @Valid @RequestBody Assign body) {
        tasks.assign(viewers.of(userId), body);
    }

    @PutMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void save(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SaveTask body) {
        tasks.save(viewers.of(userId), id, body);
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void delete(@AuthenticationPrincipal String userId, @PathVariable UUID id) {
        tasks.delete(viewers.of(userId), id);
    }

    @PutMapping("/tasks/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void move(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Move body) {
        tasks.move(viewers.of(userId), id, body.status());
    }

    @PutMapping("/tasks/{id}/proof")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void prove(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody SendProof body) {
        tasks.prove(viewers.of(userId), id, body);
    }

    @PutMapping("/tasks/{id}/decision")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    void decide(@AuthenticationPrincipal String userId, @PathVariable UUID id, @Valid @RequestBody Decision body) {
        tasks.decide(viewers.of(userId), id, body);
    }
}
