package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripTagsService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trip_tags")
public class TripTagsController {

    private final TripTagsService tripTagsService;

    public TripTagsController(TripTagsService tripTagsService) {
        this.tripTagsService = tripTagsService;
    }

    // POST http://localhost:8080/api/trip_tags/insert?tripId=1
    @PostMapping("/insert")
    public ResponseEntity<TripTags> addTag(
            @RequestParam Long tripId,
            @RequestBody TripTags tag) {
        TripTags saved = tripTagsService.addTag(tripId, tag);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // GET http://localhost:8080/api/trip_tags/fetch
    @GetMapping("/fetch")
    public List<TripTags> getAllTags() {
        return tripTagsService.getAllTags();
    }

    // GET http://localhost:8080/api/trip_tags/unique
    @GetMapping("/unique")
    public List<String> getAllDistinctTagNames() {
        return tripTagsService.getAllDistinctTagNames();
    }

    // GET http://localhost:8080/api/trip_tags/search?tag=mysore&exact=false
    @GetMapping("/search")
    public List<TripTags> searchByTagName(
            @RequestParam String tag,
            @RequestParam(defaultValue = "false") boolean exact) {
        return tripTagsService.searchByTagName(tag, exact);
    }

    // GET http://localhost:8080/api/trip_tags/trip/1
    @GetMapping("/trip/{tripId}")
    public List<TripTags> getTagsByTripId(@PathVariable Long tripId) {
        return tripTagsService.getTagsByTripId(tripId);
    }

    // GET http://localhost:8080/api/trip_tags/tag/1
    @GetMapping("/tag/{tagId}")
    public ResponseEntity<TripTags> getTagById(@PathVariable Long tagId) {
        TripTags tag = tripTagsService.getTagById(tagId);
        if (tag == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(tag);
    }

    // PUT http://localhost:8080/api/trip_tags/update/1
    @PutMapping("/update/{tagId}")
    public ResponseEntity<TripTags> updateTag(
            @PathVariable Long tagId,
            @RequestBody TripTags updatedDetails) {
        return ResponseEntity.ok(tripTagsService.updateTag(tagId, updatedDetails));
    }

    // DELETE http://localhost:8080/api/trip_tags/delete/1
    @DeleteMapping("/delete/{tagId}")
    public ResponseEntity<String> deleteTag(@PathVariable Long tagId) {
        return ResponseEntity.ok(tripTagsService.deleteTag(tagId));
    }
}